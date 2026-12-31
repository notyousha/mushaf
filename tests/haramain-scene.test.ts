import { describe, expect, it } from 'vitest'
import { FPS, bytesFor, fft, measure, measureGently, tagLength } from '../src/v2/listen'
import { localTime, secondsTo, skyOf } from '../src/v2/haramain'
import { DOMEP, G, STRIDE, body, buildWorld, prayerPulse, type World } from '../src/v2/sceneGeometry'
import { MID, SIZE, buildMark, markBody } from '../src/v2/mark'
import { createListenMeter } from '../src/v2/finished'

const WORLDS: World[] = ['mk', 'md', 'st', 'hi', 'sk']
const pointsOf = (w: World, k = 1) => {
  const { data, count } = buildWorld(w, k)
  return Array.from({ length: count }, (_, i) => Array.from(data.subarray(i * STRIDE, (i + 1) * STRIDE)))
}

describe('the scene geometry', () => {
  it('gives every world the same number of points, floor first, the same on every load, at any density', () => {
    for (const k of [1, 0.72, 0.5]) {
      const n = WORLDS.map((w) => buildWorld(w, k).count)
      expect(new Set(n).size).toBe(1)
    }
    expect(buildWorld('md').data).toEqual(buildWorld('md').data)
    // Ramadan's lanterns take the place of dust: every world must keep one count, or the points cannot fly between them.
    expect(buildWorld('mk', 1, undefined, true).count).toBe(buildWorld('st').count)
    const floor = WORLDS.map((w) => pointsOf(w).findIndex((p) => p[7] !== G.floor && p[7] !== G.road))
    expect(floor[0]).toBeGreaterThan(13000)
    expect(new Set(floor).size).toBe(1)
  })

  it('keeps every number finite, every colour in range and every point near the scene', () => {
    for (const w of WORLDS) {
      const bad = pointsOf(w).filter((p) => !p.every(Number.isFinite) || p.slice(3, 7).some((c) => c < 0 || c > 1.0001) || p[1] < -0.2 || p[1] > 10 || Math.hypot(p[0], p[2]) > 22)
      expect(bad).toEqual([])
      expect(body[w]().every(Number.isFinite)).toBe(true)
      expect(body[w]().length % 12).toBe(0)
    }
  })

  it('builds the mark point for point with the Kaaba, its sides never past the arches', () => {
    const { data, count } = buildMark(0.72)
    expect(count).toBe(buildWorld('mk', 0.72).count)
    let lit = 0
    for (let i = 0; i < count; i++) {
      const p = data.subarray(i * STRIDE, (i + 1) * STRIDE)
      if (!p.every(Number.isFinite) || Math.max(p[3], p[4], p[5], p[6]) > 1) throw new Error(`${i} ${p}`)
      if (p[7] !== G.solid || !p[6]) continue
      lit++
      if (Math.abs(p[0]) > 2.7 || p[1] < 0 || p[1] > 4.3) throw new Error(`${i} ${p}`)
    }
    expect(lit).toBeGreaterThan(5000)
    const gold = markBody()
    expect(gold.length % 12).toBe(0)
    for (let i = 0; i < gold.length; i += 4) {
      expect(Math.floor(gold[i + 3] / 10)).toBe(5)
      // Above the shoulder the outline leans in.
      if (gold[i + 1] > MID + 0.3 * SIZE) expect(Math.abs(gold[i])).toBeLessThan(1.01 * SIZE)
    }
  })

  it('has no loose lights in the air over Makkah or Madinah', () => {
    for (const w of ['mk', 'md'] as const) expect(pointsOf(w).filter((p) => p[7] === G.dust && p[6] > 0)).toEqual([])
  })

  it('stands the Kaaba as it is: the door left of centre, the Black Stone at the left corner, the Hijr to the right of the door', () => {
    const P = pointsOf('mk').filter((p) => p[7] === G.solid)
    // Gold low on the door face: the door and its curtain, never right of centre.
    const low = P.filter((p) => Math.abs(p[0]) < 1.1 && p[2] > 0.87 && p[2] < 0.9 && p[1] > 0.2 && p[1] < 1.1 && p[3] === 1)
    expect(low.length).toBeGreaterThan(500)
    expect(low.every((p) => p[0] < 0)).toBe(true)
    // The curved wall of the Hijr stands off the face to the right (+x), on no other side.
    const wall = P.filter((p) => Math.abs(p[1] - 0.25) < 0.001 && p[0] > 1.25 && Math.hypot(p[0], p[2]) < 4)
    expect(wall.length).toBeGreaterThan(200)
    // The rings of worshippers go round it, not through it.
    const inner = Math.min(...pointsOf('mk').filter((p) => p[7] === G.floor).map((p) => Math.hypot(p[0], p[2])))
    expect(inner).toBeGreaterThan(Math.max(...wall.map((p) => Math.hypot(p[0], p[2]))))
  })

  it('stands the Makkah Gate over its road, high enough for the traffic, with a page to each side', () => {
    const P = pointsOf('st')
    const road = P.filter((p) => p[7] === G.road)
    expect(road.length).toBeGreaterThan(1500)
    expect(road.every((p) => Math.abs(p[0]) < 1.72 && p[1] < 0.1)).toBe(true)
    // Traffic keeps to the right: towards the viewer on the left of the picture, away on the right.
    expect(road.filter((p) => p[9]).every((p) => Math.sign(p[9]) === -Math.sign(p[0]))).toBe(true)
    const gate = P.filter((p) => p[7] === G.solid && Math.abs(p[0]) < 1.6 && Math.abs(p[2]) < 1.2)
    expect(Math.min(...gate.map((p) => p[1]))).toBeGreaterThan(0.6)
    const book = gate.filter((p) => p[1] > 1.75)
    expect(book.filter((p) => p[0] < 0).length / book.length).toBeCloseTo(0.5, 1)
  })

  it('draws the Green Dome green over a white base, narrowing all the way to its point', () => {
    for (let i = 1; i < DOMEP.length; i++) expect(DOMEP[i]).toBeLessThan(DOMEP[i - 1])
    const near = pointsOf('md').filter((p) => p[7] === G.solid && Math.hypot(p[0], p[2] + 3.7) < 1.6)
    const green = (p: number[]) => p[4] > p[3] * 1.4 && p[4] > p[5] * 1.4
    const dome = near.filter((p) => p[1] > 2.4 && p[1] < 3.5)
    expect(dome.length).toBeGreaterThan(4000)
    expect(dome.every(green)).toBe(true)
    const base = near.filter((p) => p[1] > 1.02 && p[1] < 1.36 && Math.hypot(p[0], p[2] + 3.7) > 1.4 && !green(p))
    expect(base.length).toBeGreaterThan(400)
    expect(base.every((p) => Math.min(p[3], p[4], p[5]) > 0.8)).toBe(true)
  })
})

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

describe('the prayer pulse', () => {
  it('is still most of the day, swells in the ten minutes before a prayer, and is full in its first minute', () => {
    expect(prayerPulse(120, 40, 0)).toBe(0)
    expect(prayerPulse(30, 99, 1)).toBe(0)
    const near = Math.max(...[0, 1, 2, 3].map((t) => prayerPulse(2, 99, t)))
    const far = Math.max(...[0, 1, 2, 3].map((t) => prayerPulse(9, 99, t)))
    expect(near).toBeGreaterThan(far)
    expect(prayerPulse(200, 0.5, 0)).toBe(1)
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

describe('the sky of 114 stars', () => {
  it('lights only the surahs heard to their end', () => {
    const lit = (done: Set<number>) => {
      const { data } = buildWorld('sk', 0.5, done)
      let n = 0
      for (let i = 0; i < data.length; i += STRIDE) if (data[i + 7] === G.lamp) n++
      return n
    }
    expect(lit(new Set())).toBe(0)
    expect(lit(new Set([1, 112]))).toBeGreaterThan(50)
  })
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
