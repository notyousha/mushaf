import { expect, it } from 'vitest'
import { MELS, features } from '../src/ear/features'

/** frame,band: kaldi_native_fbank 1.24 on the same sound (Hamming, no dither, 80 bands, 20 Hz to 8 kHz, means taken off). */
const KALDI: Record<string, number> = {
  '0,0': 0.9358,
  '0,5': -0.005,
  '0,17': 7.7408,
  '0,40': -0.2868,
  '0,63': 0.3609,
  '0,79': 0.4458,
  '7,0': 0.8354,
  '7,5': 0.0086,
  '7,17': 3.2471,
  '7,40': -2.254,
  '7,63': -2.061,
  '7,79': -2.0087,
  '23,0': 0.2815,
  '23,5': -0.0152,
  '23,17': -1.5543,
  '23,40': -1.5602,
  '23,63': -1.2998,
  '23,79': -1.2661,
  '47,0': 0.4832,
  '47,5': 0.0068,
  '47,17': -0.7442,
  '47,40': 1.4225,
  '47,63': 0.632,
  '47,79': 0.5629
}

it("hears what Kaldi hears", () => {
  const x = Float32Array.from({ length: 8000 }, (_, n) => 0.3 * Math.sin((2 * Math.PI * 220 * n) / 16000) + 0.2 * Math.sin((2 * Math.PI * (500 + 0.05 * n) * n) / 16000) + 0.05 * Math.sin(n * 12.9898))
  const f = features(x)
  expect(f.length / MELS).toBe(48)
  for (const [k, v] of Object.entries(KALDI)) {
    const [i, m] = k.split(',').map(Number)
    expect(Math.abs(f[i * MELS + m] - v), k).toBeLessThan(0.02)
  }
  expect(features(new Float32Array(100)).length).toBe(0)
})
