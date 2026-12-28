/// <reference lib="webworker" />
/**
 * On-device recitation recognition (Tilawa v3, lite). Runs off the main
 * thread so page turns never wait on the model. Every file comes from our own
 * origin; nothing is sent anywhere. The engine's telemetry lives only in its
 * createTilawa wrapper, which this file never imports.
 */
import * as ort from 'onnxruntime-web/wasm'
import { MODEL_REGISTRY, REFERENCE, createEngine, fetchModel, loadReferenceIndex, ortBackend, withBase, type Engine, type ModelStorage } from '@tilawa/core'
import phrases from '@tilawa/core/assets/phrases-v1.json'
import { createEars, type Ears } from './ears'
import { withLayer } from './vowel'
import { createFollower, type Follower } from './follow'
import type { ReciteCommand, ReciteEvent } from './events'
import { createResampler } from './resample'
import type { StrictFeed } from './strictWorker'

declare const self: DedicatedWorkerGlobalScope
/** Strict mode's line, when it is on: the same sound, and the words heard in it (strictWorker.ts). */
let strict: MessagePort | null = null
const pass = (e: StrictFeed) => strict?.postMessage(e, 'pcm' in e ? [e.pcm.buffer] : [])
const post = (e: ReciteEvent) => {
  if (e.type === 'said') pass({ said: e.key })
  else if (e.type === 'ended') {
    pass({ ended: true })
    strict = null
  }
  self.postMessage(e)
}

let engine: Engine | null = null
let follower: Follower | null = null
let ears: Ears | undefined
let port: MessagePort | null = null
/** The model on its way: a start asked for meanwhile waits for it, and the port keeps the voice until then. */
let loading: Promise<void> | null = null
/** Goes up on every start and stop, so a start overtaken while it waited does nothing. */
let turn = 0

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
  const backend = await ortBackend(ort as never, withLayer(fetched.bytes), 'onnxruntime-web/wasm', { executionProviders: ['wasm'] })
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
  ears = createEars(backend, reference)
  engine = createEngine({
    reference: loadReferenceIndex(reference),
    phrases: phrases as never,
    model: { manifest: m, backend: ears.backend, supported: fetched.tier.supported },
    info: { tier: 'lite', backend: backend.name, modelSha256: fetched.tier.sha256, modelRelease: fetched.tier.version },
  })
  post({ type: 'ready', loadMs: Math.round(performance.now() - t0), backend: backend.name })
}

async function start(cmd: Extract<ReciteCommand, { type: 'start' }>) {
  const mine = ++turn
  port?.close()
  port = cmd.port
  await loading?.catch(() => {})
  if (mine !== turn) return
  // A load that failed has already said so.
  if (!engine) {
    if (loading) return
    throw new Error('The model is not loaded')
  }
  follower ??= createFollower(engine, post, undefined, ears)
  strict = cmd.strict ?? null
  pass({ fresh: true })
  let to16k = createResampler(16000)
  let ratedAt = 0
  follower.start(cmd).catch((err: unknown) => post({ type: 'error', stage: 'inference', message: String(err) }))
  let lastLevel = 0
  port.onmessage = (m: MessageEvent<{ pcm: Float32Array; rate: number }>) => {
    const { pcm, rate } = m.data
    const now = performance.now()
    if (now - lastLevel > 90) {
      lastLevel = now
      let sum = 0
      for (let i = 0; i < pcm.length; i++) sum += pcm[i] * pcm[i]
      post({ type: 'level', db: 10 * Math.log10(sum / pcm.length || 1e-10) })
    }
    if (strict) {
      if (rate !== ratedAt) to16k = createResampler((ratedAt = rate))
      // A copy: the sound itself belongs to the follower.
      const own = Float32Array.from(to16k(pcm))
      if (own.length) pass({ pcm: own })
    }
    follower?.push(pcm, rate)
  }
}

async function stop() {
  turn++
  port?.close()
  port = null
  await follower?.stop()
}

self.onmessage = async (m: MessageEvent<ReciteCommand>) => {
  const cmd = m.data
  try {
    if (cmd.type === 'load') await (loading = load(cmd.base, cmd.cache))
    else if (cmd.type === 'start') await start(cmd)
    else if (cmd.type === 'stop') await stop()
    else if (cmd.type === 'retarget') await follower?.retarget(cmd)
  } catch (err) {
    post({ type: 'error', stage: cmd.type === 'load' ? 'load' : 'inference', message: err instanceof Error ? err.message : String(err) })
  }
}
