/// <reference lib="webworker" />
/** The reciter detector's model, off the main thread. Its files come from our own origin; the sound never leaves the phone. */
import * as ort from 'onnxruntime-web/wasm'
import known from './ears.json'
import { MELS, features } from './features'
import { DIM, PEOPLE, whose, type Heard } from './voices'

declare const self: DedicatedWorkerGlobalScope
export type EarCommand = { type: 'load'; base: string; cache: string } | { type: 'hear'; id: number; pcm: Float32Array }
export type EarEvent = { type: 'progress'; share: number } | { type: 'ready' } | ({ type: 'heard'; id: number } & Heard) | { type: 'error'; message: string }
const post = (e: EarEvent) => self.postMessage(e)

const MODEL = { path: 'recite/v3/ear/campplus-lm.onnx', sha256: '0be5daa2973ccf935ff75016ac908e78a2b8bba6b0d92a4d51474a6f4e767704' }
const VOICES = { path: 'ear/ears.bin', sha256: known.sha256 }

/** From this phone if it is here, else from our site; its hash is checked before it is kept or used. */
async function file(base: string, cache: string, { path, sha256 }: typeof MODEL, onShare: (n: number) => void): Promise<ArrayBuffer> {
  const box = await caches.open(cache)
  const key = `https://ear.invalid/${sha256}`
  const kept = await box.match(key)
  if (kept) return kept.arrayBuffer()
  const r = await fetch(base + path)
  if (!r.ok || !r.body) throw new Error(`${path}: HTTP ${r.status}`)
  const total = Number(r.headers.get('content-length')) || 0
  let n = 0
  const counted = r.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(b, c) {
        n += b.length
        if (total) onShare(Math.min(1, n / total))
        c.enqueue(b)
      },
    }),
  )
  const bytes = await new Response(counted).arrayBuffer()
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (hash !== sha256) throw new Error(`${path} did not match its hash`)
  await box.put(key, new Response(bytes)).catch(() => {}) // A full phone still gets its answer.
  return bytes
}

let model: Promise<{ run: ort.InferenceSession; voices: Float32Array }> | null = null
async function load(base: string, cache: string) {
  const voices = new Float32Array(await file(base, cache, VOICES, () => {}))
  if (voices.length !== DIM + DIM * DIM + PEOPLE.length * DIM) throw new Error('The voices do not fit their list')
  const bytes = await file(base, cache, MODEL, (share) => post({ type: 'progress', share }))
  ort.env.wasm.wasmPaths = `${base}recite/v3/runtime/`
  ort.env.wasm.numThreads = 1
  return { run: await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] }), voices }
}

self.onmessage = async (m: MessageEvent<EarCommand>) => {
  const c = m.data
  try {
    if (c.type === 'load') {
      await (model = load(c.base, c.cache))
      return post({ type: 'ready' })
    }
    const { run, voices } = await model!
    const x = features(c.pcm)
    const out = await run.run({ [run.inputNames[0]]: new ort.Tensor('float32', x, [1, x.length / MELS, MELS]) })
    post({ type: 'heard', id: c.id, ...whose(out[run.outputNames[0]].data as Float32Array, voices) })
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
