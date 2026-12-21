import { describe, expect, it } from 'vitest'
import { DOME, KAABA, STRIDE, buildScene, kaaba, madinah, mataf, prayerPulse, rng, rows } from '../src/v2/sceneGeometry'

describe('the Haramain scene geometry', () => {
  it('packs exactly the budget, in three groups, the same on every load', () => {
    for (const budget of [4000, 7000, 14000]) {
      const s = buildScene(budget)
      expect(s.count).toBe(budget)
      expect(s.data.length).toBe(budget * STRIDE)
      expect(s.groups.reduce((a, b) => a + b, 0)).toBe(budget)
    }
    expect(buildScene(500).data).toEqual(buildScene(500).data)
  })

  it('keeps every point, in both scenes, inside the frame the camera sees', () => {
    const { data, count } = buildScene(7000)
    // Collected and checked once: 7,000 points times a dozen expects is seconds of test time.
    const bad: number[] = []
    for (let i = 0; i < count; i++) {
      const o = i * STRIDE
      const ok =
        [0, 3].every((k) => Math.abs(data[o + k]) <= 13.01 && data[o + k + 1] >= 0 && data[o + k + 1] <= 8.41 && data[o + k + 2] >= -10.01 && data[o + k + 2] <= 9.6) &&
        [6, 7, 8, 9, 10, 11].every((c) => data[o + c] >= 0 && data[o + c] <= 1) &&
        [0, 1, 2].includes(data[o + 14])
      if (!ok) bad.push(i)
    }
    expect(bad).toEqual([])
  })

  it('draws the Kaaba within its walls, the dome on its centre, the mataf around the Kaaba and the rows before the mosque', () => {
    const r = rng(7)
    for (const { p } of kaaba(2000, r)) {
      const inHijr = p[0] > KAABA.w + 0.01
      if (!inHijr) {
        expect(Math.abs(p[0])).toBeLessThanOrEqual(KAABA.w * 1.005)
        expect(Math.abs(p[2])).toBeLessThanOrEqual(KAABA.d * 1.02)
        expect(p[1]).toBeLessThanOrEqual(KAABA.h)
      } else expect(p[1]).toBeLessThanOrEqual(0.26)
    }
    const dome = madinah(3000, r).filter(({ p }) => p[1] > DOME.y && Math.hypot(p[0] - DOME.x, p[2] - DOME.z) < DOME.r + 0.01)
    expect(dome.length).toBeGreaterThan(900)
    for (const { p } of dome) expect(Math.hypot(p[0] - DOME.x, p[1] - DOME.y, p[2] - DOME.z)).toBeLessThanOrEqual(DOME.r + 0.46)
    for (const { p } of mataf(1000, r)) expect(Math.hypot(p[0], p[2])).toBeGreaterThan(2)
    for (const { p } of rows(1000, r)) expect(p[2]).toBeGreaterThan(-1.7)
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
