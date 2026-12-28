/**
 * What the voice model hears: 80 log-mel energies for every 10 ms at 16 kHz, as Kaldi makes them (25 ms Hamming window,
 * each frame's mean taken off, pre-emphasis 0.97, 20 Hz to 8 kHz), with each band's mean over the whole piece taken off.
 * Held against Kaldi's own numbers in tests/ear-features.test.ts.
 */
export const RATE = 16000
export const MELS = 80
const WIN = 400
const HOP = 160
const N = 512
const EPS = 1.1920929e-7

const hamming = Float64Array.from({ length: WIN }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (WIN - 1)))
const mel = (hz: number) => 1127 * Math.log(1 + hz / 700)
const bank = (() => {
  const lo = mel(20)
  const step = (mel(RATE / 2) - lo) / (MELS + 1)
  return Array.from({ length: MELS }, (_, m) => {
    const w: [number, number][] = []
    for (let k = 0; k < N / 2; k++) {
      const x = (mel((k * RATE) / N) - lo) / step - m
      const v = Math.min(x, 2 - x)
      if (v > 0) w.push([k, v])
    }
    return w
  })
})()

/** In place, radix 2. */
function fft(re: Float64Array, im: Float64Array) {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) [re[i], re[j]] = [re[j], re[i]]
  }
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1
    for (let k = 0; k < half; k++) {
      const c = Math.cos((-2 * Math.PI * k) / len)
      const s = Math.sin((-2 * Math.PI * k) / len)
      for (let a = k; a < N; a += len) {
        const b = a + half
        const xr = re[b] * c - im[b] * s
        const xi = re[b] * s + im[b] * c
        re[b] = re[a] - xr
        im[b] = im[a] - xi
        re[a] += xr
        im[a] += xi
      }
    }
  }
}

/** Frames end to end, MELS numbers each. */
export function features(x: Float32Array): Float32Array {
  const n = x.length < WIN ? 0 : 1 + Math.floor((x.length - WIN) / HOP)
  const out = new Float32Array(n * MELS)
  const re = new Float64Array(N)
  const im = new Float64Array(N)
  for (let f = 0; f < n; f++) {
    re.fill(0)
    im.fill(0)
    let mean = 0
    for (let i = 0; i < WIN; i++) mean += x[f * HOP + i] / WIN
    for (let i = WIN - 1; i >= 0; i--) {
      const at = x[f * HOP + i] - mean
      const before = x[f * HOP + Math.max(0, i - 1)] - mean
      re[i] = (at - 0.97 * before) * hamming[i]
    }
    fft(re, im)
    for (let m = 0; m < MELS; m++) {
      let e = 0
      for (const [k, w] of bank[m]) e += w * (re[k] * re[k] + im[k] * im[k])
      out[f * MELS + m] = Math.log(Math.max(e, EPS))
    }
  }
  for (let m = 0; m < MELS; m++) {
    let mean = 0
    for (let f = 0; f < n; f++) mean += out[f * MELS + m] / n
    for (let f = 0; f < n; f++) out[f * MELS + m] -= mean
  }
  return out
}
