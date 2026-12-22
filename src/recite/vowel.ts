import { WEIGHTS } from './vowel-weights'

/**
 * Which short vowel was said, heard low in the model. Its last layers have learnt the text and hear the vowel they
 * expect; its fourth has not, much. Three small networks (one hidden layer each) read that layer in the eight frames
 * about the vowel, and their log chances are averaged. Measured in docs/rebuild/RECITE_JUDGE.md.
 */
const NETS = 3
const WIDTH = 256
const HIDDEN = 48
const FRAMES = 8
const OUT = 3

/** The fourth layer's output inside the model's graph. */
export const LAYER = '/norm_3/Mul_1_output_0'

/**
 * The model gives out only its last results. An ONNX file is a protobuf message, and a second `graph` field appended to
 * one is merged into the first: these bytes name one more output, so the model already on the phone serves unchanged.
 */
export function withLayer(model: Uint8Array): Uint8Array {
  const field = (n: number, body: ArrayLike<number>) => [(n << 3) | 2, body.length, ...Array.from(body)]
  const float = field(1, [8, 1])
  const tail = field(7, field(12, [...field(1, new TextEncoder().encode(LAYER)), ...field(2, float)]))
  const out = new Uint8Array(model.length + tail.length)
  out.set(model)
  out.set(tail, model.length)
  return out
}

export function createVowel(): (around: Float32Array[]) => number[] {
  const bytes = Uint8Array.from(atob(WEIGHTS), (c) => c.charCodeAt(0))
  const floats = new Float32Array(bytes.buffer, 0, NETS * 2 * (HIDDEN + OUT))
  const whole = new Int8Array(bytes.buffer, floats.byteLength)
  const nets = Array.from({ length: NETS }, (_, n) => {
    const f = n * 2 * (HIDDEN + OUT)
    const w = n * (HIDDEN * WIDTH + OUT * HIDDEN * FRAMES)
    return {
      inScale: floats.subarray(f, f + HIDDEN),
      outScale: floats.subarray(f + HIDDEN, f + HIDDEN + OUT),
      inBias: floats.subarray(f + HIDDEN + OUT, f + 2 * HIDDEN + OUT),
      outBias: floats.subarray(f + 2 * HIDDEN + OUT, f + 2 * (HIDDEN + OUT)),
      inside: whole.subarray(w, w + HIDDEN * WIDTH),
      outside: whole.subarray(w + HIDDEN * WIDTH, w + HIDDEN * WIDTH + OUT * HIDDEN * FRAMES),
    }
  })
  return (around) => {
    const mean = [0, 0, 0]
    for (const net of nets) {
      const y = Array.from(net.outBias)
      for (let h = 0; h < HIDDEN; h++)
        for (let t = 0; t < FRAMES; t++) {
          let v = 0
          for (let k = 0; k < WIDTH; k++) v += net.inside[h * WIDTH + k] * around[t][k]
          v = v * net.inScale[h] + net.inBias[h]
          if (v > 0) for (let o = 0; o < OUT; o++) y[o] += v * net.outside[o * HIDDEN * FRAMES + t * HIDDEN + h] * net.outScale[o]
        }
      const all = Math.log(y.reduce((n, v) => n + Math.exp(v), 0))
      for (let o = 0; o < OUT; o++) mean[o] += (y[o] - all) / NETS
    }
    return mean
  }
}
