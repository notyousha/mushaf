/// <reference lib="webworker" />
/**
 * On-device recitation recognition (Tilawa v3, lite). Runs off the main
 * thread so page turns never wait on the model. Every file comes from our own
 * origin; nothing is sent anywhere. The engine's telemetry lives only in its
 * createTilawa wrapper, which this file never imports.
 */
import * as ort from 'onnxruntime-web/wasm'
import { MODEL_REGISTRY, REFERENCE, createEngine, fetchModel, loadReferenceIndex, ortBackend, withBase, type Engine, type EngineEvent, type ModelStorage, type TilawaSession } from '@tilawa/core'
import phrases from '@tilawa/core/assets/phrases-v1.json'
import { toKey } from './keys'
import type { ReciteCommand, ReciteEvent } from './events'

declare const self: DedicatedWorkerGlobalScope
const post = (e: ReciteEvent) => self.postMessage(e)

let engine: Engine | null = null
let session: TilawaSession | null = null
let port: MessagePort | null = null
/** Counts sessions, so a mistake's id stays unique when one listening run follows several surahs. */
let gen = 0

/** Model and reference bytes in the Cache API, so the second visit loads offline. */
function cacheStorage(name: string): ModelStorage {
  const url = (k: string) => `https://recite.invalid/${encodeURIComponent(k)}`
  return {
    async get(k) {
      const r = await (await caches.open(name)).match(url(k))
      return r ? new Uint8Array(await r.arrayBuffer()) : null
    },
    async put(k, bytes) {
      await (await caches.open(name)).put(url(k), new Response(bytes as Uint8Array<ArrayBuffer>))
    },
    async delete(k) {
      await (await caches.open(name)).delete(url(k))
    },
    async keys() {
      return (await (await caches.open(name)).keys()).map((r) => decodeURIComponent(r.url.split('/').pop()!))
    },
  }
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>)
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function download(url: string, total: number, onProgress: (n: number) => void): Promise<Uint8Array> {
  const r = await fetch(url)
  if (!r.ok || !r.body) throw new Error(`${url}: HTTP ${r.status}`)
  const out = new Uint8Array(total)
  let n = 0
  const reader = r.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (n + value.length > total) throw new Error(`${url}: larger than expected`)
    out.set(value, n)
    n += value.length
    onProgress(n)
  }
  if (n !== total) throw new Error(`${url}: ${n} of ${total} bytes`)
  return out
}

async function load(base: string, cache: string) {
  const t0 = performance.now()
  const storage = cacheStorage(cache)
  const registry = withBase(MODEL_REGISTRY, base)

  // Reference: the Quran text the engine matches against, checked against its published hash before use.
  const refKey = `reference-${REFERENCE.version}`
  let refBytes = await storage.get(refKey)
  const refCached = !!refBytes
  if (!refBytes) {
    refBytes = await download(base + REFERENCE.path, REFERENCE.bytes, (n) => post({ type: 'progress', stage: 'reference', loaded: n, total: REFERENCE.bytes, fromCache: false }))
    if ((await sha256(refBytes)) !== REFERENCE.sha256) throw new Error('The reference file did not match its published hash')
    await storage.put(refKey, refBytes)
  }
  post({ type: 'progress', stage: 'reference', loaded: REFERENCE.bytes, total: REFERENCE.bytes, fromCache: refCached })

  // Model: fetchModel checks its sha256 and keeps it in storage.
  const fetched = await fetchModel({
    tier: 'lite',
    registry,
    storage,
    onProgress: (n, total) => post({ type: 'progress', stage: 'model', loaded: n, total, fromCache: false }),
  })
  post({ type: 'progress', stage: 'model', loaded: fetched.bytes.length, total: fetched.bytes.length, fromCache: fetched.fromCache })

  // Plain WASM, one thread: the WebGPU build has Safari crash reports and mishandles these models.
  post({ type: 'progress', stage: 'warmup', loaded: 0, total: 1, fromCache: fetched.fromCache })
  ort.env.wasm.wasmPaths = `${base}runtime/`
  ort.env.wasm.numThreads = 1
  const backend = await ortBackend(ort as never, fetched.bytes, 'onnxruntime-web/wasm', { executionProviders: ['wasm'] })
  const m = fetched.tier.manifest
  const feeds: Record<string, { type: string; data: Float32Array | BigInt64Array; dims: number[] }> = {
    x: { type: 'float32', data: new Float32Array(m.window * m.fbank.mels).fill(m.fbank.padValue), dims: [1, m.window, m.fbank.mels] },
  }
  for (const s of m.states) {
    const n = s.shape.reduce((a: number, b: number) => a * b, 1)
    feeds[s.name] = { type: s.dtype, data: s.dtype === 'int64' ? new BigInt64Array(n) : new Float32Array(n), dims: s.shape }
  }
  await backend.run(feeds as never)
  post({ type: 'progress', stage: 'warmup', loaded: 1, total: 1, fromCache: fetched.fromCache })

  const reference = JSON.parse(new TextDecoder().decode(refBytes))
  engine = createEngine({
    reference: loadReferenceIndex(reference),
    phrases: phrases as never,
    model: { manifest: m, backend, supported: fetched.tier.supported },
    info: { tier: 'lite', backend: backend.name, modelSha256: fetched.tier.sha256, modelRelease: fetched.tier.version },
  })
  post({ type: 'ready', loadMs: Math.round(performance.now() - t0), backend: backend.name })
}

const KIND = { wrong_word: 'wrong', omitted_word: 'omitted', added_word: 'added', skipped_passage: 'skipped', short_vowel: 'harakat', missing_shadda: 'harakat' } as const
/*
 * Tashkeel: the engine's Pronunciation Mode, limited to a changed short vowel and a dropped shadda. Off by
 * default in the engine; on a clean Al-Husary Al-Mulk 1-5 it raised nothing (checked 10 Dec 2026), and a
 * judgment on unclear audio ends `uncertain`, which is never shown.
 */
const POLICY = { pronunciation: { classes: ['short_vowel', 'missing_shadda'] } } as const

function relay(e: EngineEvent, g: number) {
  if (e.type === 'position') {
    const top = e.observed[e.observed.length - 1]
    post({
      type: 'position',
      key: toKey(top?.word),
      expectedKey: toKey(e.expected),
      state: e.state,
      confidence: top?.confidence ?? 0,
      timeMs: e.timeMs,
      withdrawn: (e.withdrawn ?? []).map((w) => toKey(w)!),
    })
  } else if (e.type === 'checker') {
    const kind = KIND[e.errorClass as keyof typeof KIND]
    // "suspected" is the engine's working state, not for display; it becomes "due" when a word is still owed.
    if (!kind || (e.state === 'suspected' && !e.due)) return
    post({ type: 'mistake', id: `${g}-${e.id}`, status: e.state === 'suspected' ? 'due' : (e.state as 'confirmed' | 'resolved' | 'uncertain'), kind, key: toKey(e.location)!, confidence: e.confidence, timeMs: e.timeMs, expected: e.expected, observed: e.observed })
  }
}

function begin(p: { surah: number; fromAyah: number; toAyah: number }) {
  const s = engine!.startMemorization({ surah: p.surah, fromAyah: p.fromAyah, toAyah: p.toAyah }, POLICY)
  const g = ++gen
  // A session being closed may still settle mistakes, which are worth keeping; its positions would pull the bubble back.
  s.subscribe((e) => (e.type !== 'position' || session === s) && relay(e, g))
  session = s
}

function start(cmd: Extract<ReciteCommand, { type: 'start' }>) {
  if (!engine) throw new Error('The model is not loaded')
  begin(cmd)
  port = cmd.port
  let audioMs = 0
  let computeMs = 0
  let lastStats = 0
  let lastLevel = 0
  port.onmessage = (m: MessageEvent<{ pcm: Float32Array; rate: number }>) => {
    const s = session
    if (!s) return
    const { pcm, rate } = m.data
    const now = performance.now()
    if (now - lastLevel > 90) {
      lastLevel = now
      let sum = 0
      for (let i = 0; i < pcm.length; i++) sum += pcm[i] * pcm[i]
      post({ type: 'level', db: 10 * Math.log10(sum / pcm.length || 1e-10) })
    }
    audioMs += (pcm.length / rate) * 1000
    s.pushAudio(pcm, rate).then(
      () => {
        computeMs += performance.now() - now
        if (performance.now() - lastStats > 1000) {
          lastStats = performance.now()
          post({ type: 'stats', audioMs, computeMs })
        }
      },
      (err: unknown) => {
        if (session === s) post({ type: 'error', stage: 'inference', message: String(err) })
      },
    )
  }
}

/** Switches run one after another, so a quick second tap is not lost while the first session closes. */
let switching = Promise.resolve()

/** The same microphone, another surah: the old session ends first, and audio in that moment is dropped. */
async function retarget(cmd: Extract<ReciteCommand, { type: 'retarget' }>) {
  const old = session
  if (!engine || !old) return
  session = null
  await old.end().catch(() => {})
  old.dispose()
  if (port) begin(cmd)
}

async function stop() {
  const s = session
  session = null
  port?.close()
  port = null
  if (!s) return
  await s.end().catch(() => {})
  s.dispose()
  post({ type: 'ended' })
}

self.onmessage = async (m: MessageEvent<ReciteCommand>) => {
  const cmd = m.data
  try {
    if (cmd.type === 'load') await load(cmd.base, cmd.cache)
    else if (cmd.type === 'start') start(cmd)
    else if (cmd.type === 'stop') await stop()
    else if (cmd.type === 'retarget') await (switching = switching.then(() => retarget(cmd)))
  } catch (err) {
    post({ type: 'error', stage: cmd.type === 'load' ? 'load' : 'inference', message: err instanceof Error ? err.message : String(err) })
  }
}
