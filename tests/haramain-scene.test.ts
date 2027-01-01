import { describe, expect, it } from 'vitest'
import { FPS, bytesFor, fft, measure, measureGently, tagLength } from '../src/v2/listen'
import { localTime, secondsTo, skyOf } from '../src/v2/haramain'
import { createListenMeter } from '../src/v2/finished'

describe('listening to the recitation', () => {
  const tone = (hz: number, from: number, to: number, seconds: number) => Float32Array.from({ length: 16000 * seconds }, (_, i) => (i / 16000 >= from && i / 16000 < to ? 0.4 * Math.sin((2 * Math.PI * hz * i) / 16000) : 0))

  it('finds a tone where it is', () => {
    const re = Float32Array.from({ length: 1024 }, (_, i) => Math.cos((2 * Math.PI * 32 * i) / 1024))
    const im = new Float32Array(1024)
    fft(re, im)
    const mag = Array.from(re, (r, i) => Math.hypot(r, im[i])).slice(0, 512)
    expect(mag.indexOf(Math.max(...mag))).toBe(32)
  })

  it('is dark in silence, bright on the voice, and puts a low and a high note in different bands', () => {
    const m = measure(tone(200, 1, 3, 4))
    const at = (t: number) => m.subarray(Math.floor(t * FPS) * 17, Math.floor(t * FPS) * 17 + 17)
    expect(at(0.5)[0]).toBe(0)
    expect(at(2)[0]).toBeGreaterThan(0.9)
    const loudest = (hz: number) => {
      const f = measure(tone(hz, 0, 2, 2)).subarray(FPS * 17 + 1, FPS * 17 + 17)
      return f.indexOf(Math.max(...f))
    }
    expect(loudest(200)).toBeLessThan(loudest(1800))
    expect(measure(new Float32Array(16000)).every((v) => v === 0)).toBe(true)
  })

  it('reads the right stretch of the file, past its tag', () => {
    expect(bytesFor(0, 20, 100, 1_001_000, 1000)).toEqual([1000, 201000])
    expect(bytesFor(80, 100, 100, 1_001_000, 1000)).toEqual([801000, 1000999])
    expect(tagLength(new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 2, 1]))).toBe(267)
    expect(tagLength(new Uint8Array([0xff, 0xfb, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(0)
  })
})

describe('the sky over the scene', () => {
  it('follows the prayer times of the day', () => {
    expect([60, 400, 720, 1060, 1300].map((m) => skyOf('2026-12-21', m, 'mk'))).toEqual(['night', 'dawn', 'day', 'dusk', 'night'])
  })
  it('counts seconds in Saudi time, and names the time here', () => {
    // 15:00:30 UTC is 18:00:30 in Saudi Arabia.
    expect(secondsTo(18 * 60 + 5, Date.UTC(2026, 11, 21, 15, 0, 30))).toBe(270)
    expect(localTime(17 * 60 + 40, 300)).toBe('09:40')
    expect(localTime(60, 300)).toBe('17:00')
    expect(localTime(60, -180)).toBeNull()
  })
})

describe('a surah heard', () => {
  it('counts a surah only when it was really listened to', () => {
    const done: number[] = []
    const m = createListenMeter((n) => done.push(n))
    for (let t = 0; t <= 10; t += 0.25) m.tick(112, t)
    m.end(112, 10)
    m.tick(113, 0)
    m.tick(113, 9.8)
    m.end(113, 10)
    expect(done).toEqual([112])
  })
})

describe('listening without holding the page', () => {
  const sound = Float32Array.from({ length: 16000 * 6 }, (_, i) => 0.4 * Math.sin(i / 9) * Math.sin(i / 4000))
  it('gives the very same numbers a little at a time, and lets the page draw in between', async () => {
    let turns = 0
    const id = setInterval(() => turns++, 0)
    const gentle = await measureGently(sound)
    clearInterval(id)
    expect(gentle).toEqual(measure(sound))
    expect(turns).toBeGreaterThan(0)
  })
  it('stops when another recording is chosen', async () => {
    const stop = new AbortController()
    const work = measureGently(sound, stop.signal)
    stop.abort()
    expect(await work).toBeNull()
  })
})
