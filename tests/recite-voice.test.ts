import { describe, expect, it } from 'vitest'
import { createVoice, wavOf } from '../src/recite/voice'

/** Seconds of sound whose value says which second it is. */
const seconds = (from: number, to: number) => Float32Array.from({ length: (to - from) * 16000 }, (_, i) => (from + Math.floor(i / 16000)) / 100)
const secondOf = (x: number) => Math.round((x / 32767) * 100)

describe('the voice round a slip', () => {
  it('is what was said then, with a little room', () => {
    const v = createVoice()
    v.push(seconds(0, 10))
    const c = v.cut(4, 5)!
    expect(c.length / 16000).toBeCloseTo(1.8, 1)
    expect(secondOf(c[Math.round(c.length / 2)])).toBe(4)
  })
  it('is still right once older sound has been written over', () => {
    const v = createVoice()
    for (let s = 0; s < 70; s++) v.push(seconds(s, s + 1))
    const c = v.cut(60, 61)!
    expect(secondOf(c[Math.round(c.length / 2)])).toBe(60)
  })
  it('is never another moment when that one is gone, or after a new start', () => {
    const v = createVoice()
    for (let s = 0; s < 70; s++) v.push(seconds(s, s + 1))
    expect(v.cut(10, 11)).toBeUndefined()
    v.clear()
    expect(v.cut(60, 61)).toBeUndefined()
  })
  it('is a sound file the browser plays', () => {
    const w = wavOf(new Int16Array(1600))
    expect(w.type).toBe('audio/wav')
    expect(w.size).toBe(44 + 3200)
  })
})
