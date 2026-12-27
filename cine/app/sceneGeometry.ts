/*
 * The Haramain scene in points of light: the Kaaba in its mataf, the Green Dome over the courtyard, and
 * the Makkah Gate, the open Quran on its stand over the Jeddah road, for the studio recordings. One unit is half the Kaaba's door face, about 5.8 m. The
 * proportions were read off photographs (docs/rebuild/LICENCES.md names them); none of a photograph is shipped.
 *
 * Every world gives the same number of points in the same order: the floor first, then the subject, then what
 * surrounds it. So the mataf's rings straighten into rows of prayer and open again into rings of sound.
 */
export const TAU = Math.PI * 2
const FLOOR = 13200, BODY = 17000, AROUND = 12500, DUST = 500
type RGB = readonly number[]
const GOLD: RGB = [1, 0.81, 0.47], CREAM = [0.97, 0.91, 0.79], CLOTH = [0.5, 0.5, 0.62], MARBLE = [0.97, 0.95, 0.9], SILVER = [0.86, 0.9, 0.96]
const LAMP = [1, 0.83, 0.52], GREEN = [0.24, 0.88, 0.5], GREENHI = [0.55, 0.97, 0.63], PALE = [0.74, 0.92, 0.8], WHITE = [0.95, 0.98, 1], STONE = [0.93, 0.8, 0.68], ROSE = [0.92, 0.6, 0.45], LAPIS = [0.45, 0.66, 1], ICE = [0.8, 0.88, 1]
/** What a point belongs to; the shader moves and lights each kind its own way. */
export const G = { dust: 0, solid: 1, floor: 2, umbrella: 3, bar: 4, tower: 5, lamp: 6, road: 7, leaf: 8 }
/** One point: x y z, r g b a, group, spin, and two values the group reads (see scene.ts). */
export const STRIDE = 11

export function rng(seed: number) {
  let b = seed
  return () => { let a = (b = (b + 0x6d2b79f5) >>> 0); a = Math.imul(a ^ (a >>> 15), 1 | a); a ^= a + Math.imul(a ^ (a >>> 7), 61 | a); return ((a ^ (a >>> 14)) >>> 0) / 4294967296 }
}

// half-width of the Green Dome from its foot (1) to its point, read off the photograph at even heights
export const DOMEP = [1, 0.994, 0.978, 0.945, 0.89, 0.805, 0.69, 0.555, 0.41, 0.255, 0.1]

/** The Kaaba, the Green Dome, and the three studio scenes: the Makkah Gate, the Cave of Hira, a star for each surah. */
export type World = 'mk' | 'md' | 'st' | 'hi' | 'sk'

/*
 * The Makkah Gate, off photographs: two legs climb from either side of the road, narrow to where they cross, and
 * open again under the pages they hold. Its height is drawn half as much again as it is, to read on a phone.
 */
/** A leg's middle line and half-width: side (-1 left, 1 right), then from its foot (0) to the crossing (1). */
const leg = (s: number, t: number): [number, number, number] => [s * 3.7 * (1 - t), 0.3 + 1.2 * t, 0.36 + 0.84 * (1 - t) ** 1.3]
/** A place on the open book: which page, out from the spine (0-1) and along it (-1 to 1). */
const page = (side: number, u: number, v: number): [number, number, number] => [side * (0.03 + 1.5 * u), 1.58 + 0.66 * u + 0.2 * Math.sin(u * 2.9), v * (0.74 + 0.36 * u)]

/** Jabal an-Nur: how high the rock stands at a place, a steep cone with ribs and a bare broken summit. */
export function rock(x: number, z: number): number {
  const r = Math.hypot(x * 0.92, z * 1.08), a = Math.atan2(z, x)
  const cone = 2.9 * Math.max(0, 1 - r / 3.9) ** 1.35 + 0.5 * Math.exp(-((r / 0.62) ** 2))
  const rib = 0.16 * Math.sin(a * 7 + r * 1.7) + 0.09 * Math.sin(a * 13 - r * 3.1) + 0.05 * Math.sin(x * 9.1 + z * 7.3) + 0.035 * Math.sin(x * 17 - z * 13)
  return Math.max(0, cone + rib * Math.min(1, cone))
}
/** The cave's mouth, a little under the summit on the viewer's side. */
export const CAVE: [number, number] = [-0.34, 0.62]
/** Where surah n's star hangs: a spiral that opens outward from al-Fatihah. */
export function starAt(n: number): [number, number, number] {
  const a = (n - 1) * 2.39996, r = 2.75 * Math.sqrt((n - 0.4) / 114)
  return [r * Math.cos(a) * 1.12, 2.45 + r * Math.sin(a) * 0.86, -0.12 * r * r]
}

/** Every point of a world, thinned to `k` of the full count. The same on every load. `finished` lights those surahs' stars. */
export function buildWorld(name: World, k = 1, finished: ReadonlySet<number> = new Set(), lanterns = false): { data: Float32Array; count: number } {
  const c = rng({ mk: 8287, md: 9264, st: 7310, hi: 6105, sk: 1140 }[name])
  const out: number[][] = []
  const put = (x: number, y: number, z: number, col: RGB, a: number, g: number = G.solid, spin = 0, px = 0, pz = 0) => void out.push([x, y, z, col[0], col[1], col[2], a, g, spin, px, pz])
  const sect = (n: number, fn: () => void) => { const end = out.length + Math.round(n * k); let guard = 0; while (out.length < end && guard++ < n * 6) fn(); out.length = Math.min(out.length, end) }
  const pick = (list: [number, () => void][]) => { let u = c() * list.reduce((t, l) => t + l[0], 0); for (const [p, fn] of list) { if (u < p) return fn(); u -= p } return list[0][1]() }
  const rnd = (a: number, b: number) => a + (b - a) * c()
  // light from the upper right, and the far side of anything round falls back
  const lit = (nx: number, ny: number, nz: number) => (0.42 + 0.58 * Math.max(0, 0.42 * nx + 0.58 * ny + 0.7 * nz)) * (nz < -0.25 ? 0.3 : 1)
  const crescent = (x: number, y: number, z: number, s: number) => { let u: number, v: number; do { u = rnd(-s, s); v = rnd(-s, s) } while (u * u + v * v > s * s || u * u + (v - 0.42 * s) ** 2 < s * s * 0.7); put(x + u, y + v, z, GOLD, 1) }
  // a point on the outline of a pointed arch: width w, springing height h, tip at top
  const arch = (w: number, foot: number, h: number, top: number): [number, number] => {
    const e = (top - h) * 1.25, t = c() * (2 * (h - foot) + 2 * e)
    if (t < h - foot) return [-w / 2, foot + t]
    if (t < h - foot + e) { const q = (t - h + foot) / e; return [-(w / 2) * (1 - q * q * 0.9 - q * 0.1), h + (top - h) * (1 - (1 - q) ** 1.6)] }
    if (t < h - foot + 2 * e) { const q = (t - h + foot - e) / e; return [(w / 2) * (1 - (1 - q) ** 2 * 0.9 - (1 - q) * 0.1), h + (top - h) * (1 - q ** 1.6)] }
    return [w / 2, foot + (t - (h - foot) - 2 * e)]
  }
  const RINGS = 24, PER = Math.round((FLOOR * k) / RINGS)

  if (name === 'mk') {
    // The mataf: 24 even rings, turning counter-clockwise, the inner ones faster.
    for (let r = 0; r < RINGS; r++) {
      const R = 2.72 + 0.285 * r, d = r / (RINGS - 1), spin = r < 11 ? 0.16 * (1 - r / 15) : 0.03
      for (let i = 0; i < PER; i++) {
        const t = ((i + 0.6 * c()) / PER) * TAU, q = R + (c() - 0.5) * 0.06
        put(Math.cos(t) * q, 0.02 + 0.03 * c(), Math.sin(t) * q, [1, 0.94 - 0.08 * d, 0.82 - 0.15 * d], 0.56 - 0.26 * d, G.floor, spin)
      }
    }
    // The door face is the wide one (11.7 m by 9.9), measured from photographs: x runs -1 to 1, one unit 5.8 m.
    const w = 1, D = 0.87, H = 2.25, S = 0.6
    const face = (f: number, s: number, o = 0): [number, number] => (f === 0 ? [s * w, D + o] : f === 1 ? [-s * w, -D - o] : f === 2 ? [w + o, -s * D] : [-w - o, s * D])
    const on = (f: number, s: number, y: number, col: RGB, a: number, o = 0.008) => { const [x, z] = face(f, s, o); put(x, y, z, col, a, G.solid, 0, S) }
    // embroidery is a woven texture of strokes, never letters
    const weave = (a: number, b: number) => Math.sin(a * 61 + Math.sin(b * 90) * 1.6) * Math.sin(b * 150 + Math.sin(a * 37) * 2) + Math.sin(a * 23 + b * 61) * 0.7
    const box = (f: number, x0: number, x1: number, y0: number, y1: number, col: RGB, a: number) => { const h = c() < (x1 - x0) / (x1 - x0 + y1 - y0); on(f, h ? rnd(x0, x1) : c() < 0.5 ? x0 : x1, h ? (c() < 0.5 ? y0 : y1) : rnd(y0, y1), col, a) }
    const fill = (f: number, x0: number, x1: number, y0: number, y1: number, col: RGB, a: number) => { const x = rnd(x0, x1), y = rnd(y0, y1); if (weave(x, y) > 0) on(f, x, y, col, a) }
    const lampion = (f: number, x: number, y: number) => { const t = c() * TAU, q = c() < 0.6 ? 1 : c(); on(f, x + Math.sin(t) * 0.042 * q * (1 - 0.35 * Math.cos(t)), y + Math.cos(t) * 0.075 * q, GOLD, 0.85) }
    const DX = -0.475, gap = (y: number) => (y < 0.7 ? 0.15 * (1 - (y - 0.13) / 0.57) : 0)
    const curtain = (): void => {
      const L = DX - 0.285, Rr = DX + 0.285, B = 0.15, T = 1.37, l = L + 0.075, r = Rr - 0.075, u = c()
      const clear = (x: number, y: number, col: RGB, a: number) => { if (Math.abs(x - DX) > gap(y) + 0.012) on(0, x, y, col, a, 0.014) }
      const edge = (x0: number, x1: number, y0: number, y1: number, a = 0.85) => { const h = c() < (x1 - x0) / (x1 - x0 + y1 - y0); clear(h ? rnd(x0, x1) : c() < 0.5 ? x0 : x1, h ? (c() < 0.5 ? y0 : y1) : rnd(y0, y1), GOLD, a) }
      if (u < 0.17) return c() < 0.55 ? edge(L, Rr, B, T) : edge(l, r, B, T - 0.07, 0.7)
      if (u < 0.25) { const n = (13 * c()) | 0, t = c() * TAU; return clear((c() < 0.5 ? L : Rr - 0.075) + 0.0375 + Math.cos(t) * 0.024, B + 0.05 + n * 0.096 + Math.sin(t) * 0.032, GOLD, 0.75) } // medallions down both borders
      if (u < 0.32) return clear(rnd(l, r), [1.26, 1.19, 1.02, 0.95, 0.74, 0.69, 0.52, 0.43, 0.34, 0.25][(10 * c()) | 0], GOLD, 0.7)
      if (u < 0.43) { const n = (4 * c()) | 0, [a, y] = arch(0.085, 0, 0.07, 0.13), q = c() < 0.55 ? 1 : c(); return clear(DX - 0.153 + n * 0.102 + a * q, 1.04 + y * q, SILVER, 0.9) } // four silver arches
      if (u < 0.57) { const x = rnd(-0.185, 0.185), y = rnd(0.775, 0.925); if (c() < 0.4) { const t = c() * TAU, k = 0.11 * Math.sign(Math.cos(t)); return clear(DX + k + Math.cos(t) * 0.085, 0.85 + Math.sin(t) * 0.078, SILVER, 0.8) } if (weave(x * 1.3, y) > 0.1) clear(DX + x * 0.93, y, SILVER, 0.95); return }
      if (u < 0.69) { const t = c() * TAU, q = [1, 0.68, 0.3][(3 * c()) | 0]; return clear(DX + (c() < 0.5 ? -0.132 : 0.132) + Math.cos(t) * 0.066 * q, 0.605 + Math.sin(t) * 0.07 * q, q < 0.7 ? SILVER : GOLD, 0.9) } // the two roundels
      if (u < 0.77) { const y = rnd(B, 0.7), k = c() < 0.5 ? -1 : 1; return on(0, DX + k * (gap(y) + 0.006), y, GOLD, 0.95, 0.014) } // the curtain parts
      const [y0, y1] = [[1.27, 1.33], [1.2, 1.25], [0.955, 1.01], [0.7, 0.735], [0.44, 0.51], [0.35, 0.42], [0.26, 0.33], [0.165, 0.24]][(8 * c()) | 0], x = rnd(l, r), y = rnd(y0, y1)
      if (weave(x, y) > -0.1) clear(x, y, y0 < 0.2 ? SILVER : GOLD, 0.7)
    }
    sect(BODY, () => pick([
      // the kiswa: black cloth with its woven chevrons only just showing
      [0.12, () => { const f = (4 * c()) | 0, s = rnd(-1, 1), row = Math.floor(c() * 22), y = (row + 0.5 + 0.32 * (Math.abs(((s * 16) % 1 + 1) % 1 - 0.5) * 2)) * (H / 22.6); on(f, s, y, CLOTH, 0.2, 0) }],
      [0.13, () => { const e = (12 * c()) | 0, t = c()
        if (e < 4) put(e & 1 ? w : -w, t * H, e & 2 ? D : -D, CREAM, 0.5, G.solid, 0, 0.8)
        else if (e < 6) put(rnd(-w, w), H, e === 4 ? D : -D, CREAM, 0.5, G.solid, 0, 0.8)
        else if (e < 8) put(e === 6 ? w : -w, H, rnd(-D, D), CREAM, 0.5, G.solid, 0, 0.8)
        else { const f = e - 8, [x, z] = face(f, rnd(-1.02, 1.02), c() < 0.5 ? 0.09 : 0.03); put(x, z ? 0.03 + 0.06 * Number(c() < 0.5) : 0, z, MARBLE, 0.45, G.solid, 0, 0.8) } }],
      // the hizam: ruled borders, four long panels to a face, strokes of gold between
      [0.24, () => { const f = (4 * c()) | 0, s = rnd(-1, 1), u = c()
        if (u < 0.3) return on(f, s, [1.42, 1.44, 1.6, 1.62][(4 * c()) | 0], GOLD, 0.85)
        if (u < 0.36) { const t = c() * TAU; return on(f, -1 + 0.5 * ((5 * c()) | 0) + Math.cos(t) * 0.022, 1.52 + Math.sin(t) * 0.07, GOLD, 0.9) }
        fill(f, -1, 1, 1.452, 1.588, GOLD, 0.8) }],
      [0.25, curtain],
      // under the band: lamps, a long panel, and squares that turn the corners
      [0.1, () => { const f = (4 * c()) | 0, u = c()
        if (f === 0) { if (u < 0.22) return lampion(0, [-0.86, -0.1, 0.875][(3 * c()) | 0], 1.27); if (u < 0.45) return box(0, 0, 0.8, 1.19, 1.345, GOLD, 0.8); if (u < 0.86) return fill(0, 0.015, 0.785, 1.205, 1.33, GOLD, 0.75) }
        else { if (u < 0.22) return lampion(f, [-0.33, 0.33][(2 * c()) | 0], 1.27); const k = [-0.62, 0, 0.62][(3 * c()) | 0]; if (u < 0.45) return box(f, k - 0.2, k + 0.2, 1.19, 1.345, GOLD, 0.7); if (u < 0.86) return fill(f, k - 0.19, k + 0.19, 1.205, 1.33, GOLD, 0.65) }
        const k = c() < 0.5 ? -1 : 0.93; c() < 0.5 ? box(f, k, k + 0.07, 1.18, 1.34, GOLD, 0.85) : fill(f, k, k + 0.07, 1.18, 1.34, GOLD, 0.8) }],
      // the pendants that run down the corner of the Black Stone
      [0.02, () => { const n = (5 * c()) | 0, t = rnd(-Math.PI / 2, Math.PI / 2), q = c() < 0.7 ? 1 : c(); const f = c() < 0.7 ? 0 : 3; on(f, (f ? -1 : 1) * (-1 + Math.cos(t) * 0.04 * q), 1.02 - n * 0.195 + Math.sin(t) * 0.062 * q, GOLD, 0.85) }],
      // the golden door, two leaves with their panels and ring
      [0.05, () => { const y = rnd(0.13, 0.69), g = gap(y); if (c() < 0.3) return on(0, DX + (c() < 0.4 ? 0 : (c() < 0.5 ? -1 : 1) * g * 0.55), y, GOLD, 1, 0.01); if (c() < 0.25) return on(0, DX + rnd(-1, 1) * 0.19, c() < 0.5 ? 0.1 : 0.13, GOLD, 0.9, 0.02); on(0, DX + rnd(-1, 1) * g, y, GOLD, 0.55 + 0.35 * Number(Math.sin(y * 70) > 0), 0.01) }],
      [0.012, () => { const t = c() * TAU, r = 0.05 + 0.022 * c(), k = Math.cos(t) * r; put(-w - 0.012 + Math.max(0, k), 0.27 + Math.sin(t) * r * 1.15, D + 0.012 + Math.min(0, k), SILVER, 1, G.solid, 0, S) }],
      // Hijr Ismail curves out from the wall to the right of the door; the Mizab, the gold spout, is above it
      [0.05, () => { const t = rnd(-1.45, 1.45), u = c(), q = u < 0.45 ? 1 : u < 0.8 ? 0.9 : 1; put(w + 0.3 + 1.16 * q * Math.cos(t), u < 0.8 ? 0.25 : 0.25 * c(), 0.9 * q * Math.sin(t), MARBLE, u < 0.8 ? 0.6 : 0.3, G.solid, 0, 0.8) }],
      [0.01, () => { const t = c(); put(w + 0.24 * t, H - 0.07 - 0.04 * t + (c() < 0.5 ? 0.04 : 0), rnd(-0.035, 0.035), GOLD, 1, G.solid, 0, S) }],
      // Maqam Ibrahim: eight gilded sides, a sloping roof, a drum, a dome, a crescent
      [0.05, () => { const x0 = 0.92, z0 = D + 1.02, u = c(), k = 0.92; let y: number, r: number, t = c() * TAU, col = GOLD, a = 0.85
        const side = (q: number) => { const f = Math.floor(t / (TAU / 8)) * (TAU / 8) + TAU / 16; return (q * Math.cos(TAU / 16)) / Math.cos(t - f) }
        if (u < 0.2) { t = (Math.floor(c() * 8) / 8) * TAU; y = 0.05 + 0.3 * c(); r = 0.17 } else if (u < 0.42) { y = rnd(0.09, 0.32); r = side(0.168); if (weave(t * 0.3, y) < 0.1) return; a = 0.6 } else if (u < 0.56) { y = [0.05, 0.35, 0.36][(3 * c()) | 0]; r = side(0.178) }
        else if (u < 0.72) { const h = c(); y = 0.36 + 0.09 * h; t = c() < 0.5 ? t : (Math.floor(t / (TAU / 8)) / 8) * TAU; r = side(0.178 - 0.105 * h); col = CREAM; a = 0.7 } else if (u < 0.82) { y = 0.45 + 0.07 * c(); r = 0.062 } else if (u < 0.94) { const h = c(); y = 0.52 + 0.075 * h; r = 0.062 * Math.sqrt(1 - h * h) } else if (u < 0.97) { y = 0.595 + 0.07 * c(); r = 0.004 } else { r = 0.022; const q = rnd(0.5, 5.8) + Math.PI / 2; return put(x0 + Math.cos(q) * r, (0.69 + Math.sin(q) * r) * k, z0, GOLD, 1, G.solid, 0, S) }
        put(x0 + Math.cos(t) * r, y * k, z0 + Math.sin(t) * r, col, a * (Math.sin(t) < -0.2 ? 0.3 : 1), G.solid, 0, S) }],
      [0.02, () => put(rnd(-w, w), H, rnd(-D, D), CLOTH, 0.14, G.solid, 0, S)],
    ]))
    sect(AROUND, () => pick([
      // the galleries: three storeys of 64 arches, fainter as they rise
      [0.6, () => { const R = 10.6, n = 64, i = (n * c()) | 0, st = Math.min(2, (3.4 * c() * c()) | 0), y0 = st * 1.32
        if (c() < 0.1) { const t = ((i + 0.5) / n) * TAU; return put(Math.cos(t) * R, y0 + 0.72, Math.sin(t) * R, LAMP, 0.9 - st * 0.2, G.lamp, 0, i % 16) }
        if (c() < 0.16) { const t = c() * TAU; return put(Math.cos(t) * R, y0 + 1.22, Math.sin(t) * R, MARBLE, 0.24) }
        const [s, y] = arch(0.8, 0, 0.62, 1.04), t = ((i + 0.5 + s / 1.02) / n) * TAU; put(Math.cos(t) * R, y0 + y, Math.sin(t) * R, st ? MARBLE : GOLD, 0.26 - st * 0.06) }],
      // the minarets of the Haram, in pairs
      [0.33, () => { const m = (6 * c()) | 0, t = [-0.42, -0.62, -1.24, -1.5, -2.1, -2.62][m], R = 14, x = Math.cos(t) * R, z = Math.sin(t) * R, a = c() * TAU, u = c()
        if (u < 0.6) { const h = c(); put(x + Math.cos(a) * 0.22, 7.2 * h, z + Math.sin(a) * 0.22, MARBLE, 0.2, G.tower, 0, h * 0.8) }
        else if (u < 0.86) { const b = [4.1, 5.6, 7.2][(3 * c()) | 0]; put(x + Math.cos(a) * 0.36, b + 0.1 * c(), z + Math.sin(a) * 0.36, GOLD, 0.5, G.tower, 0, b / 9) }
        else if (u < 0.96) { const h = c(); put(x + Math.cos(a) * 0.18 * (1 - h), 7.2 + 1.1 * h, z + Math.sin(a) * 0.18 * (1 - h), GOLD, 0.6) } else crescent(x, 8.5, z, 0.12) }],
      [0.07, () => { const t = c() * TAU, r = Math.sqrt(rnd(100, 210)); put(Math.cos(t) * r, 0.02, Math.sin(t) * r, MARBLE, 0.1) }],
    ]))
  }

  if (name === 'md') {
    // The rings straighten into rows of worshippers facing the dome.
    for (let r = 0; r < RINGS; r++) {
      const z = -1.5 + 0.29 * r, d = r / (RINGS - 1)
      for (let i = 0; i < PER; i++) put(((i + 0.5) / PER - 0.5) * 15 + (c() - 0.5) * 0.02, 0.02 + 0.03 * c(), z + (c() - 0.5) * 0.045, [0.86, 1, 0.92], 0.5 - 0.18 * d, G.floor)
    }
    // The dome as it stands, measured from a photograph taken level with it: a white base, a green
    // sixteen-sided drum with a blind arch on each side, a band of paired arches, a scalloped band, then the
    // ribbed lead dome coming to a cone, and the gilded finial.
    const Z = -3.7, S = 0.62, R = 1.14, YB = 0.93, Y1 = YB + 0.52, Y2 = Y1 + 0.42, Y3 = Y2 + 0.28, Y4 = Y3 + 0.22
    const PROF = DOMEP, prof = (h: number) => { const q = Math.min(0.9999, h) * (PROF.length - 1), i = q | 0; return PROF[i] + (PROF[i + 1] - PROF[i]) * (q - i) }, HD = 1.145 * R
    const lay = (r: number, y: number, a: number, ny: number, col: RGB, al: number, size = S) => put(r * Math.cos(a), y, Z + r * Math.sin(a), col, al * lit(Math.cos(a), ny, Math.sin(a)), G.solid, 0, size)
    const N16 = TAU / 16, flat = (r: number, a: number) => (r * Math.cos(N16 / 2)) / Math.cos(a - Math.floor(a / N16) * N16 - N16 / 2)
    // round-headed arch outline, centred at 0: width w, straight sides to h, then a half circle
    const round = (wd: number, h: number): [number, number] => { const e = (Math.PI * wd) / 2, t = c() * (2 * h + e); if (t < h) return [-wd / 2, t]; if (t < h + e) { const q = Math.PI - ((t - h) / e) * Math.PI; return [(wd / 2) * Math.cos(q), h + (wd / 2) * Math.sin(q)] } return [wd / 2, t - h - e] }
    const a16 = () => N16 / 2 + Math.floor(16 * c()) * N16
    sect(BODY, () => pick([
      [0.17, () => { let h: number; do h = c(); while (c() > prof(h)); lay(R * prof(h), Y4 + HD * h, c() * TAU, 0.2 + 0.7 * h, GREEN, 0.4) }],
      // the seams of the lead sheets, thinning out towards the point
      [0.24, () => { const h = c() ** 1.15 * 0.985, n = h > 0.8 ? 24 : 48; lay(R * prof(h) + 0.006, Y4 + HD * h, (Math.floor(n * c()) / n) * TAU, 0.2 + 0.7 * h, GREENHI, 0.72) }],
      // scalloped band
      [0.075, () => { const a0 = Math.floor(56 * c()) / 56 * TAU, t = c() * Math.PI, q = 0.5 * (TAU / 56); c() < 0.7 ? lay(R * 1.045, Y3 + 0.09 + 0.075 * Math.sin(t), a0 + q * Math.cos(t), 0, GREENHI, 0.85) : lay(R * 1.045, Y3 + 0.09 * c(), a0 + q, 0, GREENHI, 0.55) }],
      // paired arches
      [0.085, () => { const [s, y] = round(0.085, 0.1); lay(R * 1.07 + 0.006, Y2 + 0.07 + y, a16() + ((c() < 0.5 ? -0.078 : 0.078) + s) / R, 0, GREENHI, 0.95) }],
      // the drum's sixteen blind arches, a warm light inside each
      [0.085, () => { const [s, y] = round(0.17, 0.13), a = a16() + s / 1.33; lay(flat(1.345, a), Y1 + 0.09 + y, a, 0, GREENHI, 1) }],
      [0.03, () => { const a0 = a16(), a = a0 + (rnd(-1, 1) * 0.065) / 1.33; put(flat(1.34, a) * Math.cos(a), Y1 + 0.1 + 0.17 * c(), Z + flat(1.34, a) * Math.sin(a), LAMP, 0.75 * lit(Math.cos(a), 0, Math.sin(a)), G.lamp, 0, ((a0 / N16) | 0) % 16) }],
      [0.035, () => { const a = c() < 0.45 ? Math.floor(16 * c()) * N16 : c() * TAU; lay(flat(1.335, a), rnd(Y1, Y2), a, 0, GREEN, 0.5) }],
      // green walls of the two bands
      [0.05, () => lay(R * 1.05, rnd(Y2, Y4), c() * TAU, 0, GREEN, 0.38)],
      // the mouldings between them
      [0.085, () => { const a = c() * TAU, [r, y] = [[R * 1.01, Y4 + 0.012], [R * 1.055, Y3 + 0.2], [R * 1.08, Y3], [1.345, Y2]][(4 * c()) | 0]; lay(r === 1.345 ? flat(r, a) : r, y, a, 0.4, GREENHI, 0.9) }],
      // the green ledge, then white
      [0.035, () => { const a = c() * TAU; lay(flat(1.52 - 0.05 * c(), a), Y1 - 0.015 - (c() < 0.4 ? 0.035 : 0), a, 0.3, GREENHI, 0.85) }],
      [0.1, () => { const a = c() < 0.3 ? Math.floor(16 * c()) * N16 : c() * TAU; lay(flat(1.47, a), c() < 0.35 ? Y1 - 0.075 : rnd(YB, Y1 - 0.07), a, 0.3, WHITE, 0.85) }],
      // the small white pyramids that stand round the base
      [0.09, () => { const n = (10 * c()) | 0, a0 = (n + 0.5) * (TAU / 10), h = c(), edge = c() < 0.6, e = (Math.floor(c() * 5) / 5) * TAU, q = 0.23 * (h < 0.45 ? 1 : 1 - (h - 0.45) / 0.55), t = edge ? e : c() * TAU; put(1.53 * Math.cos(a0) + q * Math.cos(t), YB + 0.42 * h, Z + 1.53 * Math.sin(a0) + q * Math.sin(t), WHITE, (edge ? 1 : 0.6) * lit(Math.cos(a0), 0.3, Math.sin(a0)), G.solid, 0, S) }],
      // the round green grille, facing us
      [0.012, () => { const t = c() * TAU, q = c() < 0.6 ? 1 : c(), sp = q === 1 ? t : (Math.floor((t / TAU) * 12) / 12) * TAU; put(0.115 * q * Math.cos(sp), YB + 0.2 + 0.115 * q * Math.sin(sp), Z + 1.5, GREENHI, 1, G.solid, 0, S) }],
      // the finial: a fluted gold cap, five orbs growing smaller, the crescent
      [0.045, () => { const u = c(), T = Y4 + HD, a = c() * TAU; if (u < 0.35) { const h = c(); return put(0.115 * Math.cos(h * 1.45) * Math.cos((Math.floor((a / TAU) * 12) / 12) * TAU), T - 0.045 + 0.13 * Math.sin(h * 1.45), Z + 0.115 * Math.cos(h * 1.45) * Math.sin((Math.floor((a / TAU) * 12) / 12) * TAU), GOLD, 0.95, G.solid, 0, S) }
        if (u < 0.75) { const o = (4 * c()) | 0, r = [0.045, 0.036, 0.03, 0.024][o], b = Math.acos(rnd(-1, 1)); return put(Math.sin(b) * Math.cos(a) * r, T + [0.13, 0.225, 0.31, 0.385][o] + Math.cos(b) * r, Z + Math.sin(b) * Math.sin(a) * r, GOLD, 0.95, G.solid, 0, S) }
        if (u < 0.83) return put(0, T + 0.08 + 0.38 * c(), Z, GOLD, 0.8, G.solid, 0, S); const q = rnd(0.55, 5.73) + Math.PI / 2; put(Math.cos(q) * 0.07, T + 0.52 + Math.sin(q) * 0.07, Z, GOLD, 1, G.solid, 0, S) }],
    ]))
    const umb: [number, number][] = [], F = Z + 1.8
    // The near row stands where a phone's narrow picture reaches; the far ones only a wide screen shows.
    for (const x of [0.92, 2.5]) umb.push([x, 0.1], [-x, 0.1], [x, 0.1], [-x, 0.1])
    for (const x of [3.1, 4.75, 6.4, 8.05]) umb.push([x, -1.05], [-x, -1.05])
    // a minaret of the mosque: square foot, muqarnas balcony, the chevron band, two more balconies, lantern, bulb
    const minaret = (x: number, y0: number, z: number, k: number): void => {
      const u = c(), a = c() * TAU, P = (r: number, y: number, col: RGB, al: number, t = a) => put(x + k * r * Math.cos(t), y0 + k * y, z + k * r * Math.sin(t), col, al * lit(Math.cos(t), 0, Math.sin(t)), G.tower, 0, y / 5.2)
      const sq = (q: number, y: number, col: RGB, al: number) => { const f = (4 * c()) | 0, e = c() < 0.35 ? (c() < 0.5 ? -q : q) : rnd(-q, q); put(x + k * (f < 2 ? e : f === 2 ? q : -q), y0 + k * y, z + k * (f < 2 ? (f ? -q : q) : e), col, al * (f === 1 || f === 3 ? 0.35 : 1), G.tower, 0, y / 5.2) }
      const o8 = (r: number, t: number) => (r * Math.cos(TAU / 16)) / Math.cos(t - Math.floor(t / (TAU / 8)) * (TAU / 8) - TAU / 16)
      if (u < 0.13) return sq(0.41, rnd(0, 1.62), STONE, 0.42)
      if (u < 0.19) { const [s, y] = arch(0.24, 0, 0.5, 0.72); return put(x + k * s, y0 + k * (0.7 + y), z + k * 0.42, CREAM, 0.8, G.tower, 0, 0.2) }
      if (u < 0.29) { const h = (4 * c()) | 0; return sq(0.42 + 0.02 * h, 1.62 + 0.06 * h + 0.03 * Math.abs(Math.sin(c() * 40)), CREAM, 0.75) }
      if (u < 0.33) return sq(0.48, rnd(1.86, 2.02), STONE, 0.5)
      if (u < 0.36) return P(o8(0.29, a), rnd(2.02, 2.1), STONE, 0.6)
      if (u < 0.55) { const row = (7 * c()) | 0, zz = Math.abs(((a / TAU) * 18) % 1 - 0.5) * 2; return P(0.285, 2.12 + row * 0.082 + zz * 0.06, row % 2 ? ROSE : CREAM, 0.85) }
      if (u < 0.65) { const h = (3 * c()) | 0; return P(0.29 + 0.03 * h, 2.76 + 0.06 * h, CREAM, 0.75) }
      if (u < 0.69) return P(0.375, rnd(2.95, 3.06), c() < 0.5 ? LAMP : STONE, 0.7)
      if (u < 0.76) return P(o8(0.25, a), rnd(3.0, 3.55), STONE, 0.5, c() < 0.4 ? (Math.floor(8 * c()) / 8) * TAU : a)
      if (u < 0.83) { const h = (3 * c()) | 0; return P(0.25 + 0.028 * h, 3.55 + 0.05 * h, CREAM, 0.75) }
      if (u < 0.86) return P(0.32, rnd(3.7, 3.79), c() < 0.5 ? LAMP : STONE, 0.7)
      if (u < 0.91) return P(0.2, rnd(3.74, 4.05), c() < 0.4 ? LAMP : CREAM, 0.75, (Math.floor(8 * c()) / 8) * TAU + rnd(-0.12, 0.12))
      if (u < 0.93) return P(0.22, 4.07, CREAM, 0.8)
      if (u < 0.98) { const h = c(); return P(0.165 * (h < 0.6 ? 1 : Math.sqrt(Math.max(0, 1 - ((h - 0.6) / 0.4) ** 2)) * 0.8 + 0.2), 4.08 + 0.5 * h, STONE, 0.6) }
      if (c() < 0.4) return P(0.012, 4.58 + 0.24 * c(), GOLD, 0.9); const q = rnd(0.55, 5.73) + Math.PI / 2; put(x + k * Math.cos(q) * 0.075, y0 + k * (4.9 + Math.sin(q) * 0.075), z, GOLD, 1, G.tower, 0, 0.98)
    }
    sect(AROUND, () => pick([
      // the courtyard umbrellas, kept from our scene; they open as you arrive
      [0.3, () => { const [x, z] = umb[(umb.length * c()) | 0], u = c()
        if (u < 0.12) return put(x, 1.15 * c(), z, SILVER, 0.5)
        let a = rnd(-1, 1), b = rnd(-1, 1); if (u < 0.5) { const s = (4 * c()) | 0; a = s < 2 ? a : s === 2 ? 1 : -1; b = s < 2 ? (s ? 1 : -1) : b } else if (u < 0.72) b = c() < 0.5 ? a : -a
        const m = Math.max(Math.abs(a), Math.abs(b)); put(x + a * 0.7, 1.15 + 0.26 * m ** 1.6, z + b * 0.7, u < 0.72 ? MARBLE : PALE, u < 0.5 ? 0.85 : u < 0.72 ? 0.55 : 0.35, G.umbrella, 0, x, z) }],
      // the wall: a row of small merlons, two ruled courses, and round arches filled with lattice
      [0.07, () => { const i = Math.floor(rnd(-52, 52)), t = c() * TAU; put(i * 0.17 + 0.05 * Math.cos(t) * (Math.sin(t) > 0 ? 1 - 0.6 * Math.sin(t) : 1), YB + 0.05 + 0.055 * Math.sin(t), F, WHITE, 0.62 * Math.exp(-Math.abs(i) / 46), G.solid, 0, S) }],
      [0.06, () => { const x = rnd(-9, 9); put(x, [YB - 0.02, 0.74, 0.7][(3 * c()) | 0], F, STONE, 0.5 * Math.exp(-Math.abs(x) / 8), G.solid, 0, S) }],
      [0.17, () => { const i = Math.floor(rnd(-14, 14)) + 0.5, x = i * 0.62, k = Math.exp(-Math.abs(x) / 8); if (c() < 0.55) { const [s, y] = round(c() < 0.6 ? 0.46 : 0.38, 0.34); return put(x + s, y, F + 0.01, CREAM, 0.7 * k, G.solid, 0, S) }
        const s = rnd(-0.18, 0.18), y = rnd(0.24, 0.52); if (Math.hypot(s, Math.max(0, y - 0.34)) < 0.18 && (Math.abs(((s + y) * 18) % 1) < 0.3 || Math.abs(((s - y) * 18) % 1) < 0.3)) put(x + s, y, F + 0.01, LAMP, 0.7 * k, G.lamp, 0, (i + 32) % 16 | 0) }],
      // the silver dome beside it, ribbed, on its low white drum
      [0.09, () => { const h = c(), a = c() < 0.6 ? (Math.floor(32 * c()) / 32) * TAU : c() * TAU, u = c(), X = -2.85, r = 0.74; if (u < 0.2) { const y = c() < 0.4 ? YB + 0.2 : rnd(YB, YB + 0.2); return put(X + r * 1.05 * Math.cos(a), y, Z + r * 1.05 * Math.sin(a), WHITE, 0.6 * lit(Math.cos(a), 0, Math.sin(a)), G.solid, 0, S) } if (u < 0.25) return put(X, YB + 0.2 + 0.86 * R * 0.72 + 0.18 * c(), Z, GOLD, 0.9, G.solid, 0, S)
        put(X + r * prof(h) * Math.cos(a), YB + 0.2 + 0.8 * h, Z + r * prof(h) * Math.sin(a), SILVER, 0.72 * lit(Math.cos(a), h, Math.sin(a)), G.solid, 0, S) }],
      [0.27, () => minaret(2.75, YB, Z - 0.5, 0.92)],
      [0.14, () => { const m = [[-1.75, 0.9, -8.2, 0.72], [-5.4, 0.9, -7.4, 0.78], [6.6, 0.9, -7.6, 0.78], [9.4, 0.9, -6.5, 0.85]][(4 * c()) | 0]; minaret(m[0], m[1], m[2], m[3]) }],
    ]))
  }

  if (name === 'st') {
    // The desert the gate stands in: lines of sand rising into dunes on both sides, and through them the road,
    // four lanes each way, lamps in moving streaks. Sound still travels out over it.
    for (let r = 0; r < RINGS; r++) {
      const d = r / (RINGS - 1)
      for (let i = 0; i < PER; i++) {
        const x = ((i + 0.5 * c()) / PER - 0.5) * 18, far = Math.min(1, Math.max(0, (Math.abs(x) - 1.9) / 2.2))
        if (Math.abs(x) > 1.72) {
          const z = 4.6 - 13 * d + 0.55 * Math.sin(x * 0.62 + r * 0.5) + (c() - 0.5) * 0.04
          const crest = (0.5 + 0.5 * Math.sin(x * 0.75 + z * 0.5 + Math.sign(x))) ** 1.5
          // Low beside the gate, so it stands clear, and high behind it.
          const back = Math.min(1, Math.max(0.2, (0.6 - z) / 3))
          put(x, 0.02 + far * back * (0.2 + 0.95 * crest), z, [1, 0.72 + 0.14 * crest, 0.42 + 0.2 * crest], (0.24 + 0.5 * crest) * (1 - 0.35 * d), G.floor, 0)
          continue
        }
        const away = c() < 0.5 ? -1 : 1, lane = (4 * c()) | 0, edge = c() < 0.16
        if (edge) { put(away * (c() < 0.5 ? 0.17 : 1.66), 0.02, rnd(-9, 9), WHITE, 0.4, G.road); continue }
        // a streak: bright at the lamp, thinning behind it
        const car = (5 * c()) | 0, tail = c() ** 1.6, dir = away > 0 ? -1 : 1
        put(away * (0.36 + lane * 0.36) + rnd(-0.03, 0.03), 0.05 + 0.02 * c(), -9 + car * 3.6 + lane * 1.27 - dir * tail * 1.15, away > 0 ? [1, 0.36, 0.26] : [1, 0.93, 0.78], 0.85 * (1 - 0.8 * tail), G.road, 0, dir * (0.9 + 0.13 * lane))
      }
    }
    const slab = (t: number) => 0.13 + 0.15 * (1 - t)
    const BLUE = [0.42, 0.62, 1], LIME = [1, 0.88, 0.66]
    sect(BODY, () => pick([
      // the four long edges of each leg
      [0.13, () => { const s = c() < 0.5 ? -1 : 1, t = c(), [x, y, w] = leg(s, t), z = c() < 0.68 ? 1 : -1; put(x, y + (c() < 0.6 ? 0 : -slab(t)), z * w, LIME, z > 0 ? 0.5 : 0.25) }],
      // the blue lamps along them
      [0.055, () => { const s = c() < 0.5 ? -1 : 1, t = (((20 * c()) | 0) + 0.5) / 20, [x, y, w] = leg(s, t), a = c() * TAU, q = 0.035 * c(); put(x + Math.cos(a) * q, y + 0.045 + Math.sin(a) * q, (c() < 0.6 ? 1 : -1) * w, BLUE, 0.55) }],
      // the front face: a band of chevrons between two lines
      [0.07, () => { const s = c() < 0.5 ? -1 : 1, t = c(), h = c(), [x, y, w] = leg(s, t); if (Math.abs(((t * 34 + Math.abs(h - 0.5) * 2) % 1) - 0.5) > 0.2) return; put(x, y - (0.14 + 0.72 * h) * slab(t), w + 0.004, SILVER, 0.34) }],
      // the top of each leg, tiled, with its long skylight
      [0.14, () => { const s = c() < 0.5 ? -1 : 1, t = c() * 0.97, v = rnd(-0.94, 0.94), [x, y, w] = leg(s, t); const sky = t > 0.3 && t < 0.72 && Math.abs(v) < 0.42; if (sky ? Math.min((t * 46) % 1, ((v + 1) * 9) % 1) > 0.2 : Math.sin(t * 74) * Math.sin(v * w * 30) < 0.25) return; put(x, y + 0.004, v * w, sky ? BLUE : CREAM, sky ? 0.7 : 0.24, sky ? G.lamp : G.solid, 0, sky ? ((t - 0.3) * 38) | 0 : 0) }],
      // the glass of its underside: green, blue and gold panes
      [0.07, () => { const s = c() < 0.5 ? -1 : 1, i = (15 * c()) | 0, j = (9 * c()) | 0, t = 0.14 + (i + rnd(0.12, 0.88)) / 15 * 0.5, v = ((j + rnd(0.12, 0.88)) / 9 - 0.5) * 1.5, [x, y, w] = leg(s, t), n = (i * 7 + j * 5) % 6; put(x, y - slab(t) - 0.012, v * w, n < 2 ? GREEN : n < 4 ? BLUE : n < 5 ? LAMP : PALE, 0.8, G.lamp, 0, i) }],
      // the halls the legs stand on, with their lit windows
      [0.08, () => { const s = c() < 0.5 ? -1 : 1, x = 3.7 + 0.45 * c(), z = rnd(-1.18, 1.18); if (c() < 0.45) { const n = (9 * c()) | 0; put(s * rnd(3.72, 4.14), rnd(0.1, 0.2), -1.05 + n * 0.262 + rnd(-0.07, 0.07), LAMP, 0.7) } else if (c() < 0.5) put(s * x, c() < 0.5 ? 0.32 : 0.02, c() < 0.7 ? 1.2 : -1.2, WHITE, 0.5); else put(s * (c() < 0.5 ? 3.7 : 4.15), c() < 0.5 ? 0.32 : 0.02, z, WHITE, 0.45) }],
      // the stand opening again under the book
      [0.06, () => { const s = c() < 0.5 ? -1 : 1, u = c(), e = c() < 0.55, z = e ? (c() < 0.7 ? 1 : -1) : rnd(-1, 1), [x, y, w] = page(s, u, z); if (!e && Math.sin(u * 40) * Math.sin(z * 24) < 0.2) return; put(x * 0.92, y - 0.11, w * 0.94, e ? LIME : SILVER, e ? 0.42 : 0.2) }],
      // the pages: ruled lines of dots, never letters
      // one loose leaf lies on the left page and turns over to the right when the surah changes
      [0.06, () => { const l = (11 * c()) | 0, edge = c() < 0.3, v = edge ? (c() < 0.5 ? -1 : 1) * 0.93 : rnd(-0.8, 0.8), u = edge ? rnd(0.09, 0.95) : 0.17 + (l / 10) * 0.68; put(...page(-1, u, v), edge ? GOLD : CREAM, edge ? 0.5 : 0.3, G.leaf) }],
      [0.2, () => { const s = c() < 0.5 ? -1 : 1, l = (11 * c()) | 0, v = rnd(-0.8, 0.8), u = 0.17 + (l / 10) * 0.68; if (Math.sin(v * 31 + l * 9.7) > 0.93) return; put(...page(s, u, v), CREAM, 0.44, G.solid, 0, 0.7) }],
      // their gold border, and the white lamps round the rim
      [0.075, () => { const s = c() < 0.5 ? -1 : 1, e = (4 * c()) | 0, t = c(); put(...page(s, e === 0 ? 0.09 : e === 1 ? 0.93 : 0.09 + 0.84 * t, e < 2 ? -0.9 + 1.8 * t : e === 2 ? -0.9 : 0.9), GOLD, 0.75) }],
      [0.06, () => { const s = c() < 0.5 ? -1 : 1, e = c(), n = (((14 * c()) | 0) + 0.5) / 14, lamp = c() < 0.45, k = lamp ? n : e, [x, y, z] = c() < 0.4 ? page(s, 1, k * 2 - 1) : page(s, k, c() < 0.6 ? 1 : -1); put(x, y + (lamp ? 0.03 * c() : 0), z, lamp ? WHITE : LIME, lamp ? 0.7 : 0.3) }],
    ]))
    sect(AROUND, () => pick([
      // a calm crown of light on the horizon; while something plays each bar is one band of the voice
      [0.55, () => { const n = 120, i = (n * c()) | 0, t = (i / n) * TAU, R = 9.6, h = 0.9 + 0.7 * Math.sin(t * 5) * Math.sin(t * 3 + 1); put(Math.cos(t) * R, c() * h * 1.7, Math.sin(t) * R, c() < 0.5 ? LAPIS : ICE, 0.3, G.bar, 0, i) }],
      // palms down the middle of the road and along both sides
      [0.45, () => {
        const row = (3 * c()) | 0, i = (9 * c()) | 0, x = [-2.02, 0, 2.02][row], z = -7.6 + i * 1.8 + (row === 1 ? 0.9 : 0), h = 0.62 + 0.13 * Math.sin(i * 5.1 + row * 2)
        if (Math.abs(z) < 1.5 || z > 3.4) return
        if (c() < 0.25) return put(x + rnd(-0.018, 0.018), c() * h, z, STONE, 0.4)
        const f = (11 * c()) | 0, a = (f / 11) * TAU + i, q = c() ** 0.7; put(x + Math.cos(a) * q * 0.32, h + 0.13 * Math.sin(q * 2.5) - 0.2 * q * q, z + Math.sin(a) * q * 0.32, GREENHI, 0.34)
      }],
    ]))
  }

  if (name === 'hi' || name === 'sk') {
    // The ground answers the voice ring by ring, as in the other scenes.
    for (let r = 0; r < RINGS; r++) {
      const R = 1.6 + 0.36 * r, d = r / (RINGS - 1)
      for (let i = 0; i < PER; i++) { const t = ((i + 0.5 * c()) / PER) * TAU, q = R + (c() - 0.5) * 0.05; put(Math.cos(t) * q, 0.02, Math.sin(t) * q, name === 'hi' ? [1, 0.86, 0.64] : [0.62, 0.74, 1], 0.4 - 0.24 * d, G.floor) }
    }
  }
  if (name === 'hi') {
    const [cx, cz] = CAVE, cy = rock(cx, cz)
    sect(BODY, () => pick([
      // The rock, lit by the moon from the upper right; along its ribs a little brighter.
      [0.76, () => {
        const a = c() * TAU, r = 4 * c() ** 0.62, x = r * Math.cos(a), z = r * Math.sin(a), y = rock(x, z), e = 0.04
        if (y < 0.03) return
        const nx = (rock(x - e, z) - rock(x + e, z)) / (2 * e), nz = (rock(x, z - e) - rock(x, z + e)) / (2 * e), n = Math.hypot(nx, nz, 1), moon = Math.max(0, (0.62 * nx + 0.5 + 0.35 * nz) / n)
        // The light of the cave falls on the rock before it.
        const near = Math.exp(-(((x - cx) / 0.5) ** 2 + ((z - cz - 0.45) / 0.55) ** 2)) * (z > cz ? 1 : 0)
        if (near > c()) return put(x, y + 0.01, z, LAMP, 0.25 + 0.5 * near, G.lamp, 0, 3)
        put(x, y + 0.008, z, [0.8, 0.8, 0.84], 0.08 + 0.62 * moon * moon)
      }],
      // The mouth: two slabs leaning together, and the one light inside.
      [0.06, () => { const t = c(), s = c() < 0.5 ? -1 : 1; put(cx + s * 0.15 * (1 - t) + rnd(-0.012, 0.012), cy + 0.36 * t, cz + 0.05, [1, 0.86, 0.62], 0.7) }],
      [0.04, () => { const t = c() ** 1.5, w = 0.13 * (1 - t); put(cx + rnd(-w, w), cy + 0.33 * t, cz + 0.03 + 0.03 * c(), LAMP, 0.4, G.lamp, 0, (4 * c()) | 0) }],
      // The way up.
      [0.06, () => { const t = c(), n = 7, k = t * n, leg = k | 0, f = k - leg, w = 1.25 * (1 - t) + 0.12, x = cx + (leg % 2 ? 1 - 2 * f : 2 * f - 1) * w, z = cz + 0.1 + 2.7 * (1 - t); if (((k * 9) % 1) > 0.45) return; put(x, rock(x, z) + 0.03, z, CREAM, 0.42) }],
    ]))
    sect(AROUND, () => pick([
      [0.6, () => { const t = c() * TAU, R = rnd(8.2, 9.6), h = 0.5 + 0.35 * Math.sin(t * 5 + 1) + 0.22 * Math.sin(t * 11); put(Math.cos(t) * R, Math.max(0, h) * c() ** 0.4, Math.sin(t) * R, [0.6, 0.68, 0.86], 0.2) }],
      [0.4, () => { const t = c() * TAU, y = 1.6 + 7 * c(), R = rnd(9, 14); put(Math.cos(t) * R, y, Math.sin(t) * R, c() < 0.8 ? ICE : GOLD, 0.2 + 0.5 * c() ** 4, G.dust) }],
    ]))
  }
  if (name === 'sk') {
    sect(BODY, () => {
      const n = 1 + ((114 * c()) | 0), [x, y, z] = starAt(n), on = finished.has(n), a = c() * TAU
      if (!on) return put(x + Math.cos(a) * 0.035, y + Math.sin(a) * 0.035, z, ICE, 0.028)
      const u = c()
      if (u < 0.35) { const r = 0.035 * c(); return put(x + r * Math.cos(a), y + r * Math.sin(a), z, [1, 0.94, 0.78], 0.8, G.lamp, 0, n % 16) }
      if (u < 0.8) { const q = (4 * c()) | 0, r = 0.17 * c() ** 1.7, b = (q * Math.PI) / 2; return put(x + r * Math.cos(b), y + r * Math.sin(b), z, GOLD, 0.75 * (1 - r / 0.19), G.lamp, 0, n % 16) }
      // A thread to the next finished surah.
      let m = n + 1
      while (m <= 114 && !finished.has(m)) m++
      if (m > 114) return put(x + 0.05 * Math.cos(a), y + 0.05 * Math.sin(a), z, GOLD, 0.3)
      const [p, q, r] = starAt(m), t = c()
      put(x + (p - x) * t, y + (q - y) * t, z + (r - z) * t, LAPIS, 0.22)
    })
    sect(AROUND, () => pick([
      [0.3, () => { const t = c() * TAU, R = rnd(8.2, 9.6), h = 0.42 + 0.3 * Math.sin(t * 4) + 0.2 * Math.sin(t * 9 + 2); put(Math.cos(t) * R, Math.max(0, h) * c() ** 0.4, Math.sin(t) * R, LAPIS, 0.22) }],
      // A river of faint stars across the sky.
      [0.7, () => { const t = rnd(-1, 1), w = (c() + c() + c() - 1.5) * 1.5; put(t * 11, Math.max(0.6 * c(), 3.4 + t * 2.6 + w), -9 + rnd(-1, 1), c() < 0.85 ? ICE : ROSE, 0.1 + 0.3 * c() ** 3, G.dust) }],
    ]))
  }

  const want = PER * RINGS + Math.round(BODY * k) + Math.round(AROUND * k)
  while (out.length < want) out.push(out[(out.length * c()) | 0].slice())
  // In Ramadan nine lanterns hang over the courtyard, in place of most of the dust, so the count stays the same.
  const hung = lanterns ? 432 : 0
  for (let i = 0; i < hung; i++) {
    const n = i % 9, x = (n - 4) * 1.35, y = 3.5 + 0.05 * (n - 4) ** 2 - 0.28 * (n % 2), z = 1.5 - 0.09 * (n - 4) ** 2, h = c(), a = (Math.floor(6 * c()) / 6) * TAU, r = 0.13 * Math.sin(Math.PI * (0.16 + 0.72 * h))
    if (h > 0.9) put(x, y + 0.2 + 0.6 * c(), z, GOLD, 0.35, G.solid)
    else put(x + r * Math.cos(a), y - 0.2 + 0.4 * h, z + r * Math.sin(a), LAMP, 0.9, G.lamp, 0, (n * 5) % 16)
  }
  // Unlit: loose dust near the eye showed as stray discs over the picture. The points stay, so every world keeps one count.
  for (let i = hung; i < DUST; i++) put(rnd(-15, 15), rnd(0.4, 9), rnd(-11, 8), CREAM, 0, G.dust)
  const data = new Float32Array(out.length * STRIDE)
  out.forEach((p, i) => data.set(p, i * STRIDE))
  return { data, count: out.length }
}

/** The solid bodies behind the points, so nothing is see-through: x y z and the light on it, plus ten times its
 *  material (0 the world's own colour, 1 white, 2 stone, 3 the gate, 4 rock). */
export const body: Record<World, () => number[]> = {
  mk() { const v: number[] = [], w = 0.985, d = 0.855, h = 2.235, q = (a: number[][], s: number) => [0, 1, 2, 0, 2, 3].forEach((i) => v.push(...a[i], s))
    q([[-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d]], 0.9); q([[w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d]], 0.2); q([[w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d]], 0.45); q([[-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d]], 0.6); q([[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]], 0.1); return v },
  md() {
    const v: number[] = [], Z = -3.7, Y4 = 2.37, tri = (a: number[], b: number[], c: number[], d: number[], s: number) => [a, b, c, a, c, d].forEach((p) => v.push(...p, s))
    const lathe = (pr: number[][], x: number, z: number, mat: number, n = 48) => { for (let i = 0; i < pr.length - 1; i++) for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU, P = (j: number, t: number) => [x + pr[j][0] * Math.cos(t), pr[j][1], z + pr[j][0] * Math.sin(t)], S = (t: number) => mat * 10 + Math.max(0, Math.min(1, 0.42 * Math.cos(t) + 0.6 * Math.sin(t) + 0.3)); for (const [j, t] of [[i, a], [i + 1, a], [i + 1, b], [i, a], [i + 1, b], [i, b]] as const) v.push(...P(j, t), S(t)) } }
    const dome = (r: number, y: number, h: number) => DOMEP.map((p, i) => [r * p, y + (h * i) / (DOMEP.length - 1)]).concat([[0, y + h * 1.01]])
    lathe([[1.43, 0.9], [1.43, 1.42]], 0, Z, 1); lathe([[1.48, 1.39], [1.5, 1.44], [1.29, 1.45], [1.29, 1.87], [1.19, 1.88], [1.19, 2.15], [1.165, 2.16], [1.165, 2.36], ...dome(1.12, Y4, 1.29)], 0, Z, 0)
    lathe([[0.75, 0.9], [0.75, 1.13], ...dome(0.72, 1.13, 0.79)], -2.85, Z, 1)
    const F = Z + 1.79, X = 12, Y = 0.92; tri([-X, 0, F], [X, 0, F], [X, Y, F], [-X, Y, F], 20.6); tri([-X, Y, F], [X, Y, F], [X, Y, F - 4], [-X, Y, F - 4], 20.2)
    const q = 0.37, x = 2.75, z = Z - 0.5; tri([x - q, 0.9, z + q], [x + q, 0.9, z + q], [x + q, 2.75, z + q], [x - q, 2.75, z + q], 20.9); tri([x - q, 0.9, z - q], [x - q, 0.9, z + q], [x - q, 2.75, z + q], [x - q, 2.75, z - q], 20.4); lathe([[0.25, 2.75], [0.25, 3.6], [0.21, 3.65], [0.21, 4.3], [0.15, 4.35], [0.14, 4.95], [0.05, 5.1]], x, z, 2, 20)
    return v
  },
  // Nothing hides behind a star.
  sk: () => [],
  hi() {
    const v: number[] = [], n = 46, S = 4.2, at = (i: number, j: number) => { const x = (i / n) * 2 * S - S, z = (j / n) * 2 * S - S; return [x, rock(x, z) - 0.02, z] }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1)
      if (Math.max(a[1], b[1], c[1], d[1]) < 0) continue
      const s = 40 + Math.max(0, Math.min(1, 0.45 + ((a[1] - b[1]) * 0.62 + (a[1] - d[1]) * 0.35) / ((2 * S) / n) / 2))
      for (const p of [a, d, c, a, c, b]) v.push(...p, s)
    }
    return v
  },
  // The gate's own body (material 3: white by day, moonlit by night), so the far leg is hidden by the near one.
  st() {
    const v: number[] = [], quad = (a: number[], b: number[], c: number[], d: number[], s: number) => [a, b, c, a, c, d].forEach((p) => v.push(...p, 30 + s))
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const ring = (t: number) => { const [x, y, w] = leg(s, t), h = 0.13 + 0.15 * (1 - t), o = 0.012; return [[x, y - o, w - o], [x, y - o, o - w], [x, y - h + o, o - w], [x, y - h + o, w - o]] }
        const a = ring(i / 10), b = ring((i + 1) / 10)
        quad(a[0], b[0], b[1], a[1], 0.95); quad(a[1], b[1], b[2], a[2], 0.3); quad(a[2], b[2], b[3], a[3], 0.15); quad(a[3], b[3], b[0], a[0], 0.6)
        for (const [dy, k, l] of [[-0.02, 1, 1], [-0.12, 0.93, 0.25]]) {
          const at = (u: number, z: number) => { const [x, y, w] = page(s, u, z); return [x * k, y + dy, w * k] }
          quad(at(i / 10, 1), at((i + 1) / 10, 1), at((i + 1) / 10, -1), at(i / 10, -1), l)
        }
      }
      const x0 = s * 3.71, x1 = s * 4.14
      quad([x0, 0, 1.19], [x1, 0, 1.19], [x1, 0.31, 1.19], [x0, 0.31, 1.19], 0.6); quad([x0, 0.31, 1.19], [x1, 0.31, 1.19], [x1, 0.31, -1.19], [x0, 0.31, -1.19], 0.9)
      quad([x1, 0, 1.19], [x1, 0, -1.19], [x1, 0.31, -1.19], [x1, 0.31, 1.19], 0.4); quad([x0, 0, 1.19], [x0, 0, -1.19], [x0, 0.31, -1.19], [x0, 0.31, 1.19], 0.35)
    }
    return v
  },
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
