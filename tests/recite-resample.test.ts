import { describe, expect, it } from 'vitest'
// @ts-expect-error the engine's own, reached by its file, to be held against
import { Resampler } from '../node_modules/@tilawa/core/dist/runtime/audio.js'
import { createResampler } from '../src/recite/resample'

describe('the microphone to 16 kHz', () => {
  it.each([48000, 44100, 96000, 32000, 24000, 8000])('from %i Hz it is what the engine itself would have made', (rate) => {
    const theirs = new Resampler(rate, 16000) as { push(x: Float32Array): Float32Array }
    const ours = createResampler(rate)
    const a: number[] = []
    const b: number[] = []
    let t = 0
    for (let c = 0; c < 25; c++) {
      const x = Float32Array.from({ length: Math.round(rate / 25) }, () => (t++, 0.4 * Math.sin(t * 0.05) + 0.3 * Math.sin(t * 0.31 + 1) + 0.1 * Math.sin(t * 1.7)))
      a.push(...theirs.push(x))
      b.push(...ours(x))
    }
    // At a rate that does not divide evenly theirs drifts by a rounding error, a sample at the very end.
    expect(Math.abs(a.length - b.length)).toBeLessThanOrEqual(1)
    expect(b.length).toBeGreaterThan(15000 * 0.98)
    const n = Math.min(a.length, b.length)
    let worst = 0
    for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]))
    expect(worst).toBeLessThan(1e-5)
  })
  it('is many times cheaper from 48 kHz', () => {
    const x = Float32Array.from({ length: 1920 }, (_, i) => Math.sin(i))
    const time = (f: (x: Float32Array) => unknown) => {
      const s = performance.now()
      for (let i = 0; i < 100; i++) f(x)
      return performance.now() - s
    }
    const theirs = new Resampler(48000, 16000) as { push(x: Float32Array): Float32Array }
    const ours = createResampler(48000)
    const [slow, fast] = [time((v) => theirs.push(v)), time(ours)]
    console.log(`RESAMPLE four seconds of sound: ${slow.toFixed(0)} ms before, ${fast.toFixed(0)} ms now`)
    expect(fast).toBeLessThan(slow / 2)
  })
})
