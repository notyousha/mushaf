/**
 * Microphone audio to the 16 kHz the model hears. The engine's own resampler (@tilawa/core runtime/audio.js) works its
 * filter out again for every sample, millions of sines a second; the filter only ever takes a few shapes (one from
 * 48 kHz, 160 from 44.1 kHz), so here each is worked out once. Same filter, same output (tests/recite-resample.test.ts).
 */
const TO = 16000
const TAPS = 16
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

export function createResampler(from: number): (input: Float32Array) => Float32Array {
  if (from === TO || !Number.isInteger(from)) return (x) => x
  const g = gcd(from, TO)
  /** Each output sample is `step / phases` input samples after the last. */
  const step = from / g
  const phases = TO / g
  const cutoff = Math.min(1, TO / from) * 0.95
  const taps = Math.ceil(TAPS / cutoff)
  const kernels: Float64Array[] = []
  const kernel = (p: number) => {
    const at = p / phases
    const k = Float64Array.from({ length: 2 * taps }, (_, i) => {
      const d = i - taps + 1 - at
      const x = d * cutoff
      return (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos((Math.PI * d) / (taps + 1)))
    })
    const sum = k.reduce((a, b) => a + b, 0)
    return k.map((x) => x / sum)
  }
  let history = new Float32Array(0)
  /** The next output sample: a whole input sample from history[0], and a share of the next in `phases`ths. */
  let whole = 0
  let phase = 0
  return (input) => {
    const buf = new Float32Array(history.length + input.length)
    buf.set(history)
    buf.set(input, history.length)
    const out: number[] = []
    while (whole + phase / phases + taps < buf.length) {
      const k = (kernels[phase] ??= kernel(phase))
      let s = 0
      for (let i = 0, j = whole - taps + 1; i < k.length; i++, j++) if (j >= 0) s += buf[j] * k[i]
      out.push(s)
      phase += step
      whole += Math.floor(phase / phases)
      phase %= phases
    }
    const keep = Math.max(0, whole - taps)
    history = buf.slice(keep)
    whole -= keep
    return Float32Array.from(out)
  }
}
