import { Tensor, loadAndCompile, loadLiteRt, supportsFeature, type CompiledModel } from '@litertjs/core'
import { FINE, SIZE } from './strict'

/*
 * Muaalem (obadx/muaalem-fastconformer-base-v1, int8), run a little over half a second at a time as its makers' own page
 * runs it: sound to 80 bands, bands to the chances of each sound. The numbers below are the shapes the files were made with.
 */
const FRONT = 120
const CHUNK = 8560
const OVERLAP = 240
const BANDS = 80
const BAND_FRAMES = 55
const FIRST = 49
const STEP = 52
const WIDE = 57
const LAP = 5
const WARMUP = 8
/** Frames of 40 ms given back at each step. */
const OUT = 13
/** Heads of the model before its caches, in the order of their names; `phonemes` is the fifth. */
const HEADS = 11
const PHONEMES = 4

type Loaded = { bands: CompiledModel; ear: CompiledModel }

/** `runtime`: the folder of the WASM build, on our own origin. */
export async function loadStrict(runtime: string, bandsFile: Uint8Array, earFile: Uint8Array): Promise<Loaded> {
  const scope = self as unknown as { importScripts?: unknown; Module?: unknown; ModuleFactory?: unknown }
  // The runtime comes as a classic script, which a module worker may not load: ours is the same file with an export added
  // (vite.config.ts), handed over under the name it would have set.
  const url = `${runtime}${(await supportsFeature('relaxedSimd')) ? 'litert_wasm_internal' : 'litert_wasm_compat_internal'}.js`
  scope.ModuleFactory = ((await import(/* @vite-ignore */ url)) as { default: unknown }).default
  scope.Module = { locateFile: (f: string) => runtime + f }
  scope.importScripts = () => {}
  await loadLiteRt(url)
  const one = { accelerator: 'wasm', cpuOptions: { numThreads: 1 } } as const
  return { bands: await loadAndCompile(bandsFile, one), ear: await loadAndCompile(earFile, one) }
}

/** One stretch of listening. `push` sound at 16 kHz, then `run` until it says false; `frames` grows as it goes. */
export function createStrictStream({ bands, ear }: Loaded) {
  let pcm = new Float32Array(16000 * 30)
  /** Samples let go of, and samples in hand. */
  let gone = 0
  let have = 0
  let chunk = 0
  let band: Float32Array[] = []
  let bandsGone = 0
  let step = 0
  let caches = ear.getInputDetails().slice(1).map((d) => {
    const n = d.shape.reduce((a: number, b: number) => a * b, 1)
    return new Tensor(d.dtype === 'int32' ? new Int32Array(n) : new Float32Array(n), Array.from(d.shape) as never)
  })
  const scores: Uint8Array[] = []

  const toBands = async () => {
    const at = chunk * (CHUNK - OVERLAP) - gone
    const x = new Float32Array(FRONT + CHUNK)
    x.set(pcm.subarray(at, Math.min(at + CHUNK, have)), FRONT)
    const sound = new Tensor(x, [1, x.length] as never)
    const length = new Tensor(new Int32Array([x.length]), [1] as never)
    const out = await bands.run([sound, length])
    sound.delete()
    length.delete()
    const d = (await out[0].data()) as Float32Array
    for (let t = chunk ? 2 : 0; t < BAND_FRAMES - 1; t++) band.push(Float32Array.from({ length: BANDS }, (_, b) => d[b * BAND_FRAMES + t]))
    out.forEach((t) => t.delete())
    chunk++
    // What no later chunk needs is let go.
    const keep = chunk * (CHUNK - OVERLAP) - gone
    pcm.copyWithin(0, keep, have)
    gone += keep
    have -= keep
  }
  const offsetOf = (s: number) => (s ? FIRST - LAP + STEP * (s - 1) : 0)
  const toScores = async () => {
    const at = offsetOf(step) - bandsGone
    const warm = step ? 0 : WARMUP
    const x = new Float32Array(BANDS * WIDE)
    for (let t = warm; t < WIDE; t++) {
      const f = band[at + t - warm]
      if (f) for (let b = 0; b < BANDS; b++) x[b * WIDE + t] = f[b]
    }
    const input = new Tensor(x, [1, BANDS, WIDE] as never)
    const out = await ear.run([input, ...caches])
    input.delete()
    caches.forEach((c) => c.delete())
    const d = (await out[PHONEMES].data()) as Float32Array
    const n = d.length / OUT
    const q = new Uint8Array(OUT * SIZE)
    for (let t = 0; t < OUT; t++) {
      let z = 0
      for (let v = 0; v < SIZE; v++) z += Math.exp(d[t * n + v])
      z = Math.log(z)
      for (let v = 0; v < SIZE; v++) q[t * SIZE + v] = Math.min(255, Math.round((z - d[t * n + v]) * FINE))
    }
    scores.push(q)
    out.slice(0, HEADS + 1).forEach((t) => t.delete())
    caches = out.slice(HEADS + 1, HEADS + 4)
    step++
    const keep = offsetOf(step) - bandsGone
    band = band.slice(keep)
    bandsGone += keep
  }

  return {
    push(x: Float32Array) {
      if (have + x.length > pcm.length) {
        const more = new Float32Array(Math.max(pcm.length * 2, have + x.length))
        more.set(pcm.subarray(0, have))
        pcm = more
      }
      pcm.set(x, have)
      have += x.length
    },
    /** One step's work, when there is sound enough for it. */
    async run(): Promise<boolean> {
      if (have > chunk * (CHUNK - OVERLAP) - gone + CHUNK) return await toBands(), true
      if (offsetOf(step) - bandsGone + (step ? WIDE : FIRST) <= band.length) return await toScores(), true
      return false
    },
    /** Frames heard so far. */
    frames: () => scores.length * OUT,
    /** Seconds of sound not listened to yet. */
    behind: () => (gone + have) / 16000 - scores.length * OUT * 0.04,
    /** The scores of a run of frames. */
    between(from: number, to: number): Uint8Array {
      const a = Math.max(0, from)
      const b = Math.min(to, scores.length * OUT)
      const out = new Uint8Array(Math.max(0, b - a) * SIZE)
      for (let f = a; f < b; f++) out.set(scores[Math.floor(f / OUT)].subarray((f % OUT) * SIZE, ((f % OUT) + 1) * SIZE), (f - a) * SIZE)
      return out
    },
    delete: () => caches.forEach((c) => c.delete()),
  }
}
