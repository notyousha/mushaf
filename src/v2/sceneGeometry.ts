/**
 * The points of the Haramain hero scene. Every point has two homes: A in the Makkah scene (the Kaaba, its
 * gold band and door, Hijr Ismail, the mataf) and B in the Madinah scene (the Green Dome on its drum, the
 * roof, four minarets, the rows in the courtyard). Switching mosque moves each point from one home to the
 * other (scene.ts). Units: the Kaaba is 2 wide; y is up; the camera looks at about (0, 1, -1.5).
 *
 * Groups: 0 dust that drifts in both scenes; 1 the buildings; 2 the ground that ripples (the mataf rings in
 * Makkah, the rows of worshippers in Madinah).
 */

export const STRIDE = 16 // aA xyz, aB xyz, colour A rgb, colour B rgb, delay, size, group, phase
export type Vec3 = [number, number, number]
type Pt = { p: Vec3; c: Vec3; s: number }

// Colours, 0-1: the app's cream and the Haramain gold and green.
const CREAM: Vec3 = [0.95, 0.93, 0.86]
const GOLD: Vec3 = [0.89, 0.71, 0.29]
const CLOTH: Vec3 = [0.34, 0.37, 0.46] // the kiswa, dark blue-grey so it glows only faintly
const GREEN: Vec3 = [0.56, 0.8, 0.35]
const GREEN_DEEP: Vec3 = [0.36, 0.66, 0.24]
const WALL: Vec3 = [0.86, 0.93, 0.88]

/** A small seeded random generator (mulberry32), so the scene is the same on every load and in the tests. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const KAABA = { w: 1, d: 0.9, h: 2.15 }

/** The Kaaba: the cloth on four faces and the roof, the gold band two thirds up, the door, and Hijr Ismail's low wall. */
export function kaaba(n: number, r: () => number): Pt[] {
  const { w, d, h } = KAABA
  const face = (side: number, u: number): [number, number] =>
    side === 0 ? [u * w, d] : side === 1 ? [u * w, -d] : side === 2 ? [w, u * d] : [-w, u * d]
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const k = r()
    if (k < 0.5) {
      const [x, z] = face(Math.floor(r() * 4), r() * 2 - 1)
      out.push({ p: [x, r() * h, z], c: CLOTH, s: 0.2 })
    } else if (k < 0.6) {
      out.push({ p: [(r() * 2 - 1) * w, h, (r() * 2 - 1) * d], c: CLOTH, s: 0.18 })
    } else if (k < 0.78) {
      const [x, z] = face(Math.floor(r() * 4), r() * 2 - 1)
      out.push({ p: [x * 1.004, 1.43 + r() * 0.17, z * 1.004], c: GOLD, s: 0.6 })
    } else if (k < 0.86) {
      // The door, on the north-east face, raised off the ground.
      out.push({ p: [-0.62 + r() * 0.38, 0.34 + r() * 0.72, d + 0.01], c: GOLD, s: 0.55 })
    } else {
      // Hijr Ismail: a half-ring wall beside the Kaaba.
      const a = (r() - 0.5) * Math.PI * 0.96
      out.push({ p: [1.28 + 0.58 * Math.cos(a), r() * 0.26, 0.7 * Math.sin(a)], c: CREAM, s: 0.35 })
    }
  }
  return out
}

/** The mataf: rings around the Kaaba, closest first, cream turning gold further out. */
export function mataf(n: number, r: () => number, rings = 22): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const ring = Math.floor(r() * rings)
    const radius = 2.05 + ring * 0.33 + (r() - 0.5) * 0.06
    const a = r() * Math.PI * 2
    const t = ring / (rings - 1)
    out.push({ p: [Math.cos(a) * radius, 0.02 + r() * 0.03, Math.sin(a) * radius], c: mix(CREAM, GOLD, t), s: 0.5 - 0.25 * t })
  }
  return out
}

export const DOME = { x: 0, y: 1.4, z: -3.6, r: 1.1 }

/** The Prophet's Mosque: the Green Dome on its drum with its finial, the roof around it, and four minarets. */
export function madinah(n: number, r: () => number): Pt[] {
  const out: Pt[] = []
  const minarets: [number, number][] = [
    [-4.6, -5.6],
    [4.6, -5.6],
    [-6.2, 0.2],
    [6.2, 0.2],
  ]
  for (let i = 0; i < n; i++) {
    const k = r()
    if (k < 0.34) {
      // The dome: a little more than a half sphere, denser towards its ribs.
      const a = r() * Math.PI * 2
      const up = Math.acos(1 - r()) // 0 at the top, pi/2 at the rim
      const rr = DOME.r * Math.sin(up)
      out.push({ p: [DOME.x + Math.cos(a) * rr, DOME.y + DOME.r * Math.cos(up), DOME.z + Math.sin(a) * rr], c: r() < 0.25 ? GREEN_DEEP : GREEN, s: 0.45 })
    } else if (k < 0.44) {
      // Its drum, down to the roof.
      const a = r() * Math.PI * 2
      out.push({ p: [DOME.x + Math.cos(a) * DOME.r, 0.5 + r() * (DOME.y - 0.5), DOME.z + Math.sin(a) * DOME.r], c: GREEN_DEEP, s: 0.32 })
    } else if (k < 0.47) {
      // The finial and crescent.
      out.push({ p: [DOME.x, DOME.y + DOME.r + r() * 0.45, DOME.z], c: GOLD, s: 0.7 })
    } else if (k < 0.62) {
      // The roof: a square around the dome.
      out.push({ p: [DOME.x + (r() * 2 - 1) * 2.6, 0.5, DOME.z + (r() * 2 - 1) * 2], c: WALL, s: 0.16 })
    } else {
      // A minaret: shaft, two balconies, the cap and its gold tip.
      const [mx, mz] = minarets[Math.floor(r() * 4)]
      const y = r() * 5.6
      const a = r() * Math.PI * 2
      const balcony = Math.abs(y - 2.4) < 0.06 || Math.abs(y - 3.8) < 0.06
      const top = y > 5.1
      const radius = top ? 0.16 * (1 - (y - 5.1) / 0.5) : balcony ? 0.32 : 0.17
      out.push({ p: [mx + Math.cos(a) * radius, y, mz + Math.sin(a) * radius], c: top ? GOLD : WALL, s: balcony || top ? 0.5 : 0.25 })
    }
  }
  return out
}

/** The courtyard in front of the mosque: rows of worshippers, which ripple as the mataf does in Makkah. */
export function rows(n: number, r: () => number, count = 22): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const row = Math.floor(r() * count)
    const t = row / (count - 1)
    out.push({ p: [(r() * 2 - 1) * 6.6, 0.02 + r() * 0.03, -1.6 + row * 0.3 + (r() - 0.5) * 0.04], c: mix(WALL, GREEN, t * 0.6), s: 0.46 - 0.2 * t })
  }
  return out
}

/** Dust in the air over both scenes. */
export function dust(n: number, r: () => number): Pt[] {
  return Array.from({ length: n }, () => ({ p: [(r() * 2 - 1) * 13, 0.4 + r() * 8, -10 + r() * 17] as Vec3, c: CREAM, s: 0.14 }))
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/**
 * The whole cloud, `budget` points (a phone gets fewer), packed for the GPU. Each group's Makkah and Madinah
 * points are paired by index, so every point has somewhere to go.
 */
export function buildScene(budget: number, seed = 1448): { data: Float32Array; count: number; groups: [number, number, number] } {
  const r = rng(seed)
  const nDust = Math.round(budget * 0.06)
  const nGround = Math.round(budget * 0.44)
  const nBuild = budget - nDust - nGround
  const sets: [number, Pt[], Pt[]][] = [
    [0, dust(nDust, r), []],
    [1, kaaba(nBuild, r), madinah(nBuild, r)],
    [2, mataf(nGround, r), rows(nGround, r)],
  ]
  const data = new Float32Array(budget * STRIDE)
  let i = 0
  for (const [group, a, b] of sets)
    a.forEach((pa, k) => {
      const pb = b[k] ?? pa // dust stays where it is
      data.set([...pa.p, ...pb.p, ...pa.c, ...pb.c, r(), (pa.s + pb.s) / 2, group, r()], i * STRIDE)
      i++
    })
  return { data, count: i, groups: [nDust, nBuild, nGround] }
}

/**
 * How strongly the scene breathes for the prayers: a slow swell from ten minutes before the next one, growing
 * as it nears, and full light for the first minute after a prayer's time. Minutes `wait` (to the next) and
 * `since` (the last began); `t` in seconds.
 */
export function prayerPulse(wait: number, since: number, t: number): number {
  if (since >= 0 && since < 1) return 1
  if (wait > 10 || wait <= 0) return 0
  return (1 - wait / 10) * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 4))
}
