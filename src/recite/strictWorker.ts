/// <reference lib="webworker" />
/**
 * Strict mode's ear: a second model (Muaalem) that listens for single letters, beside the one that follows the reader.
 * It is given the same sound and the words that one has heard (worker.ts), and compares each ayah once it is over. All on
 * the device: the files come from our own origin, and nothing is sent.
 */
import { FRAME_MS, compare, type Doubt } from './strict'
import { createStrictStream, loadStrict } from './strictModel'
import { createSpans, type Span } from './strictSpans'
import { createVoice } from './voice'
import type { Clip } from './events'

declare const self: DedicatedWorkerGlobalScope
export type StrictFile = { path: string; bytes: number; sha256: string }
export type StrictCommand = { type: 'load'; base: string; cache: string; files: { model: StrictFile[]; bands: StrictFile; sounds: StrictFile } } | { type: 'port'; port: MessagePort }
export type StrictEvent =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'maybe'; ref: string; words: { w: number; due: string; heard: string; clip?: Clip }[] }
  | { type: 'error'; message: string }
/** From the first listener's worker. */
export type StrictFeed = { pcm: Float32Array } | { said: string } | { fresh: true } | { ended: true }

/** How far from likely the due letter must be, in nats (measured: docs/rebuild/PROGRESS.md, 28 Dec 2026). */
export const SURE = 2
/** Merged and hidden nasals have signs of their own in the model's list: told as the letter they are. */
const plain = (c: string) => c.replace('\u06ba', 'ن').replace('\u06fe', 'م')
/** Too far behind the reader to be of use: this phone cannot keep up. */
const LATE_S = 25
/** Sound kept for a model still waking; one still on its way after that leaves this reading alone. */
const WAIT_S = 15

const post = (e: StrictEvent) => self.postMessage(e)
let models: Awaited<ReturnType<typeof loadStrict>> | null = null
let sounds: Record<string, string> = {}
let woke = () => {}

async function get(c: Cache, base: string, f: StrictFile, came: (n: number) => void): Promise<Uint8Array> {
  const at = `https://recite.invalid/strict/${f.sha256}`
  const had = await c.match(at)
  if (had) {
    came(f.bytes)
    return new Uint8Array(await had.arrayBuffer())
  }
  const r = await fetch(base + f.path)
  if (!r.ok || !r.body) throw new Error(`${f.path}: HTTP ${r.status}`)
  const out = new Uint8Array(f.bytes)
  const reader = r.body.getReader()
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (n + value.length > f.bytes) throw new Error(`${f.path}: larger than expected`)
    out.set(value, n)
    n += value.length
    came(value.length)
  }
  const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', out))].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (n !== f.bytes || sum !== f.sha256) throw new Error(`${f.path} did not match its published hash`)
  await c.put(at, new Response(out))
  return out
}

async function load(cmd: Extract<StrictCommand, { type: 'load' }>) {
  const { model, bands, sounds: table } = cmd.files
  const total = [...model, bands, table].reduce((a, f) => a + f.bytes, 0)
  let loaded = 0
  const came = (n: number) => post({ type: 'progress', loaded: (loaded += n), total })
  const c = await caches.open(cmd.cache)
  sounds = JSON.parse(new TextDecoder().decode(await get(c, cmd.base, table, came)))
  const bandsFile = await get(c, cmd.base, bands, came)
  const whole = new Uint8Array(model.reduce((a, f) => a + f.bytes, 0))
  let at = 0
  for (const f of model) {
    whole.set(await get(c, cmd.base, f, came), at)
    at += f.bytes
  }
  models = await loadStrict(`${cmd.base}runtime/`, bandsFile, whole)
  post({ type: 'ready' })
  woke()
}

function listen(port: MessagePort) {
  let stream: ReturnType<typeof createStrictStream> | null = null
  let voice = createVoice(120)
  let waiting: Float32Array[] | null = null
  woke = () => {
    if (!waiting || !models) return
    stream = createStrictStream(models)
    waiting.forEach((x) => stream?.push(x))
    waiting = null
    void work()
  }
  /** Ayahs over, waiting for the model to reach their end. */
  const due: Span[] = []
  const spans = createSpans((s) => due.push(s))
  let over = false
  let busy = false

  const judge = (s: Span) => {
    const words = sounds[s.ref]?.split(' ')
    if (!words || !stream) return
    const from = Math.max(0, Math.floor((s.from * 1000) / FRAME_MS))
    const found = compare(words.slice(s.first - 1, s.last), s.first, stream.between(from, Math.ceil((s.to * 1000) / FRAME_MS)), SURE)
    const by = new Map<number, Doubt>()
    for (const d of found) if ((by.get(d.word)?.sure ?? 0) < d.sure) by.set(d.word, d)
    const sec = (f: number) => ((from + f) * FRAME_MS) / 1000
    if (by.size) post({ type: 'maybe', ref: s.ref, words: [...by.values()].map((d) => ({ w: d.word, due: plain(d.due), heard: plain(d.heard), clip: voice.cut(sec(d.from) - 0.8, sec(d.to) + 0.8) })) })
  }
  const work = async () => {
    if (busy || !stream) return
    busy = true
    try {
      const mine = stream
      while (stream === mine && (await mine.run())) {
        while (due[0] && due[0].to <= mine.frames() * (FRAME_MS / 1000)) judge(due.shift()!)
        if (mine.behind() > LATE_S) throw new Error('This device is too slow for Strict mode')
      }
      // Nothing more is coming: what is left is judged on what there is.
      if (over && stream === mine) due.splice(0).forEach(judge)
    } catch (err) {
      stream = null
      post({ type: 'error', message: String(err) })
    } finally {
      busy = false
    }
  }
  port.onmessage = (m: MessageEvent<StrictFeed>) => {
    const e = m.data
    if ('fresh' in e) {
      stream = models && createStrictStream(models)
      waiting = models ? null : []
      voice = createVoice(120)
      due.length = 0
      spans.clear()
      over = false
    } else if ('pcm' in e) {
      voice.push(e.pcm)
      stream?.push(e.pcm)
      waiting?.push(e.pcm)
      if (waiting && voice.now() > WAIT_S) waiting = null
    } else if ('said' in e) spans.said(e.said, voice.now())
    else {
      // A moment of silence brings the last words out of the model.
      const rest = new Float32Array(16000 * 1.6)
      stream?.push(rest)
      waiting?.push(rest)
      spans.end(voice.now() + 0.4)
      over = true
    }
    void work()
  }
}

self.onmessage = async (m: MessageEvent<StrictCommand>) => {
  try {
    if (m.data.type === 'load') await load(m.data)
    else listen(m.data.port)
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
