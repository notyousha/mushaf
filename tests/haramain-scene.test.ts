import { describe, expect, it } from 'vitest'
import { D0, DH, DOOR, DR, G, KD, KH, KW, MAQAM, RHO, STRIDE, buildScene, choose, domeProfile, pairs, prayerPulse } from '../src/v2/sceneGeometry'

const { A, B } = pairs()
const count = (P: typeof A, g: number) => P.filter((p) => p[7] === g).length

describe('the Haramain scene geometry', () => {
  it('pairs every Makkah point with a Madinah point, about 31,000 in all, the same on every load', () => {
    expect(A.length).toBe(B.length)
    expect(A.length).toBeGreaterThan(29000)
    expect(A.length).toBeLessThan(33000)
    expect(pairs()).toEqual({ A, B })
    // Each mosque has its own groups; dust fills the shorter scene.
    expect(count(A, G.tawaf)).toBeGreaterThan(5000)
    expect(count(A, G.noor)).toBe(800)
    expect(count(B, G.noor)).toBe(800)
    expect(count(B, G.umbrella)).toBe(15 * 230)
    expect(count(A, G.umbrella) + count(A, G.rows) + count(A, G.floorMadinah)).toBe(0)
    expect(count(B, G.tawaf) + count(B, G.floorMakkah)).toBe(0)
  })

  it('keeps every point inside the frame: the Haram out to its minarets and clock tower, the courtyard in front of the Nabawi', () => {
    const out = [...A, ...B].filter(([x, y, z]) => Math.abs(x) > 111 || y < -0.5 || y > 197 || z < -170 || z > 111)
    expect(out).toEqual([])
    const colours = [...A, ...B].filter((p) => p.slice(3, 7).some((c) => c < 0 || c > 1.25))
    expect(colours).toEqual([])
  })

  it('draws the Kaaba to its measure, with the door and the Black Stone left of centre on the door face', () => {
    const kaaba = A.filter((p) => p[7] === G.structure && Math.abs(p[0]) <= KW + 0.6 && Math.abs(p[2]) <= KD + 0.6 && p[1] > 0.3)
    expect(Math.max(...kaaba.map((p) => p[1]))).toBeCloseTo(KH, 1)
    // Gold low on the door face (the door, y 2.2 to 5.55) sits only left of centre.
    const door = A.filter((p) => p[2] > KD && p[2] < KD + 0.1 && p[1] > 2.3 && p[1] < 5.4 && p[3] > 0.9 && p[5] < 0.4)
    expect(door.length).toBeGreaterThan(100)
    expect(door.every((p) => Math.abs(p[0] - DOOR) < 1.75)).toBe(true)
    expect(DOOR).toBeLessThan(0)
    // The Black Stone's silver frame, at the corner left of the door.
    const stone = A.filter((p) => p[1] > 1 && p[1] < 2 && Math.hypot(p[0] + KW, p[2] - KD) < 0.6 && p[3] === 0.82)
    expect(stone.length).toBeGreaterThan(40)
    expect(MAQAM.x).toBe(DOOR)
  })

  it('gives the Green Dome its pointed two-centred profile', () => {
    expect(RHO).toBeCloseTo(DR * 1.8)
    const prof = domeProfile(24)
    expect(prof[0]).toEqual([DR, D0])
    expect(prof[24][0]).toBeCloseTo(0, 6)
    expect(prof[24][1]).toBeCloseTo(D0 + DH, 6)
    // Narrowing all the way up, rising upright from the drum (its first step mostly up) to a point.
    for (let i = 1; i < prof.length; i++) {
      expect(prof[i][0]).toBeLessThan(prof[i - 1][0])
      expect(prof[i][1]).toBeGreaterThan(prof[i - 1][1])
    }
    expect(prof[1][1] - prof[0][1]).toBeGreaterThan(5 * (prof[0][0] - prof[1][0]))
    // Taller than a half sphere on the same drum.
    expect(DH).toBeGreaterThan(DR)
    // And the dome's points lie on that profile (radius for their height, within 10 cm).
    const dome = B.filter((p) => p[7] === G.structure && p[1] > D0 + 0.01 && p[1] < D0 + DH && Math.hypot(p[0], p[2]) < DR + 0.2)
    expect(dome.length).toBeGreaterThan(3000)
    for (const [x, y, z] of dome) {
      const th = Math.asin((y - D0) / RHO)
      expect(Math.abs(Math.hypot(x, z) - (DR - RHO + RHO * Math.cos(th)) - 0.04)).toBeLessThan(0.1)
    }
  })

  it('packs a phone budget by thinning the dust and the floors first, keeping the buildings and people', () => {
    const full = buildScene()
    expect(full.count).toBe(A.length)
    expect(full.data.length).toBe(A.length * STRIDE)
    for (const budget of [8000, 16000]) {
      const s = buildScene(budget)
      expect(s.count).toBe(budget)
      expect(s.data.length).toBe(budget * STRIDE)
    }
    const gA = A.map((p) => p[7])
    const gB = B.map((p) => p[7])
    const keep = choose(gA, gB, 16000)
    expect(new Set(keep).size).toBe(16000)
    const thin = [G.dust, G.floorMakkah, G.floorMadinah] as number[]
    const kept = keep.filter((i) => !(thin.includes(gA[i]) && thin.includes(gB[i]))).length
    const solid = gA.filter((g, i) => !(thin.includes(g) && thin.includes(gB[i]))).length
    // Thin pairs are down to their floor of a fifth before a single building point goes.
    const thinAll = gA.length - solid
    expect(keep.length - kept).toBe(Math.ceil(thinAll * 0.2))
    expect(kept).toBe(16000 - Math.ceil(thinAll * 0.2))
    // Packed values: colours in range, groups as stored.
    const { data, count: n } = buildScene(8000)
    const bad: number[] = []
    for (let i = 0; i < n; i++) {
      const o = i * STRIDE
      if (![6, 7, 8, 9, 10, 11, 12, 13].every((c) => data[o + c] >= 0 && data[o + c] <= 1.25) || data[o + 16] < 0 || data[o + 16] > 7 || data[o + 17] < 0 || data[o + 17] > 7) bad.push(i)
    }
    expect(bad).toEqual([])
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
