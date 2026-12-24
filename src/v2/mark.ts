import { G, STRIDE, buildWorld, rng, type World } from './sceneGeometry'
import { PAGES, RIBBON } from './markShape'

/*
 * The Al Mau'iza mark as a place in the scene: the points that build the Kaaba build an open Quran, and round
 * it goes the ribbon, a solid body in the logo's own gold. It stands over still water. Each part of it is a door.
 */
export type Door = 'rc' | 'ex' | 'hf' | 'rd' | 'mp'
export type Place = World | 'mz'

/** Half the mark's width, and the height of its middle, in the scene's units. */
export const SIZE = 2.5
export const MID = 2.02
/** The middle and the size of each door, in halves of the mark's width. */
export const DOORS: Record<Door, [number, number, number, number]> = {
  rc: [-0.54, 0.8, 0.98, 0.54],
  ex: [0.54, 0.8, 0.98, 0.54],
  hf: [-0.43, 0.08, 0.72, 0.9],
  rd: [0.43, 0.08, 0.72, 0.9],
  mp: [0, -0.68, 1.9, 0.56],
}

type Dot = [x: number, y: number, z: number, r: number, g: number, b: number, a: number]
const PALE = [0.96, 0.91, 0.82]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Along a flat list of steps `n` numbers wide: number `i` at `u` (0 to 1) of its length. */
const along = (list: number[], n: number, u: number, i: number) => {
  const s = u * (list.length / n - 1)
  const k = Math.min(list.length / n - 2, Math.floor(s))
  return lerp(list[k * n + i], list[(k + 1) * n + i], s - k) / 1000
}

/** The ribbon's six lengths: along the foot, up each side, and the two arches over the pages. */
const isSide = (n: number) => n === 1 || n === 4
const isArch = (n: number) => n === 2 || n === 3
/** Where the arches' outer ends stand on the sides. */
const FOOT = 0.08
/** An arch's back edge comes forward to meet the side at its outer end, so the outline runs on in one curve. `u` from that end. */
const archZ = (z: number, u: number) => lerp(z, 0.16, ease(0.4, 0, u))
/** How far out an arch's outline reaches at height `y`, going up from its foot, and how far back it is there. */
function shoulder(n: number, y: number): [x: number, z: number] {
  const seg = RIBBON[n]
  const m = seg.length / 8
  const at = (k: number) => (n === 2 ? k : m - 1 - k) * 8
  for (let k = 0; k + 1 < m; k++) {
    const [p, q] = [at(k), at(k + 1)]
    const [a, b] = [seg[p + 3] / 1000, seg[q + 3] / 1000]
    if (y >= a && y <= b && b > a) return [lerp(Math.abs(seg[p + 2]), Math.abs(seg[q + 2]), (y - a) / (b - a)) / 1000, archZ(-0.18, k / (m - 1))]
  }
  return [1, 0.16]
}
/** A place on length `n` of the ribbon, `u` along it and `c` across, front edge to back. */
function onRibbon(n: number, u: number, c: number): [number, number, number] {
  const seg = RIBBON[n]
  let x = lerp(along(seg, 8, u, 0), along(seg, 8, u, 2), c)
  let y = lerp(along(seg, 8, u, 1), along(seg, 8, u, 3), c)
  let z = 0.16 - 0.34 * c
  if (isArch(n)) z = archZ(z, n === 2 ? u : 1 - u)
  // A side goes up just behind its arch (further back, the eye would see between them). The two leave the arch's foot
  // as one outline; above it the side draws in under the arch, so that it never shows past it as the mark sways.
  if (isSide(n) && y > FOOT) {
    const under = ease(FOOT, FOOT + 0.16, y)
    // Its end reaches a little further up behind the arch than the logo draws it, or the page shows between them.
    y += 0.06 * ease(0.2, 0.45, y)
    const [out, back] = shoulder(n === 1 ? 2 : 3, y)
    z = Math.min(z, back - 0.03 * under)
    x = Math.sign(x) * Math.min(Math.abs(x), out - 0.006 * under)
  }
  return [x, y, z]
}

function pagesDots(): Dot[] {
  const dots: Dot[] = []
  const r = rng(11)
  PAGES.forEach((pg, n) => {
    const top = n < 2
    const put = (u: number, v: number, k: number, c = PALE, a = 1) =>
      dots.push([
        lerp(along(pg, 4, u, 0), along(pg, 4, u, 2), v),
        lerp(along(pg, 4, u, 1), along(pg, 4, u, 3), v),
        (top ? 0.02 : -0.07) + 0.1 * Math.sin(Math.PI * Math.min(1, u * 1.15)),
        c[0] * k,
        c[1] * k,
        c[2] * k,
        a,
      ])
    for (let i = 0; i < 420; i++) put(i / 419, 0.998, top ? 1 : 0.62)
    // The outer edge, from the first line down; of the pages under it only the foot shows.
    // Gold, so that by day it is not one more black line.
    for (let i = 0; i < 300; i++) put(1, lerp(top ? 0.14 : 0.94, 1, i / 299), 1, [1, 0.8, 0.46], 0.6)
    // Fifteen lines, as in the Mushaf. Words are dashes, never letters.
    if (top)
      for (let l = 0; l < 15; l++)
        for (let u = 0.09; u < 0.88; ) {
          const d = Math.min(0.04 + 0.08 * r(), 0.9 - u)
          const k = Math.max(4, Math.round(d * 190))
          for (let i = 0; i < k; i++) put(u + (d * i) / (k - 1), 0.17 + 0.052 * l + 0.002 * (r() - 0.5), 0.8)
          u += d + 0.03
        }
  })
  for (const dx of [-0.004, 0, 0.004]) for (let i = 0; i < 260; i++) dots.push([dx, lerp(0.169, -0.717, i / 259), 0.05, 1, 0.86, 0.55, 1])
  return dots
}

function ribbonDots(): Dot[] {
  const dots: Dot[] = []
  const r = rng(12)
  RIBBON.forEach((_, n) => {
    // One line of light, on the edge the logo has it: under the arches, and on the inner edge elsewhere.
    const c = isArch(n) ? 0 : 1
    // The sides have the page's edge beside them, and a second line there only doubles it.
    for (let i = 0; i < (isSide(n) ? 0 : 620); i++) {
      const [x, y, z] = onRibbon(n, i / 619, c)
      // It dies away where an arch comes down onto its side.
      const k = isArch(n) ? ease(0.03, 0.22, n === 2 ? i / 619 : 1 - i / 619) : 0.5
      dots.push([x, y, z + 0.006, 1, 0.88, 0.6, k])
    }
    // Unlit on the gold, so it stays smooth: they catch the light as the ribbon is drawn, and as they fly to Makkah.
    for (let i = 0; i < 760; i++) dots.push([...onRibbon(n, r(), r()), 1, 0.86, 0.55, 0])
  })
  return dots
}

const shuffled = (dots: Dot[]) => {
  const r = rng(3)
  for (let i = dots.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[dots[i], dots[j]] = [dots[j], dots[i]]
  }
  return dots
}

/** The mark's points, one for one with every other world's (sceneGeometry.buildWorld). The last number says which part: 1 the book, 2 the ribbon. */
export function buildMark(density = 1): { data: Float32Array; count: number } {
  const { data, count } = buildWorld('mk', density)
  const book = shuffled(pagesDots())
  const ribbon = shuffled(ribbonDots())
  const r = rng(21)
  let [a, b] = [0, 0]
  let glint = [0, 0, 0]
  for (let i = 0; i < count; i++) {
    const g = i * STRIDE
    if (data[g + 7] === G.dust) continue
    if (data[g + 7] === G.floor) {
      // Still water: short level glints, thickest in the light that falls from the mark.
      const n = i % 9
      if (!n) {
        const near = r() ** 1.5
        const x = (r() + r() - 1) * (r() < 0.6 ? 3.4 : 9)
        glint = [x, lerp(3.4, -8, near), 0.1 + 0.32 * r()]
      }
      const [x, z, w] = glint
      const lit = Math.exp(-((x / 2.6) ** 2))
      data.set([x + (n / 8 - 0.5) * w, 0, z, 1, 0.84, 0.56, (0.1 + 0.5 * lit) * (1 - Math.abs(n / 4 - 1) * 0.6), G.floor, 0, 0, 0], g)
      continue
    }
    // Two points in three are the book's.
    const inner = (a + b) % 3 < 2
    const from = inner ? book : ribbon
    const n = inner ? a++ : b++
    const q = from[n % from.length]
    data.set([q[0] * SIZE, q[1] * SIZE + MID, q[2] * SIZE, q[3], q[4], q[5], n < from.length ? q[6] : 0, G.solid, 0, 0, inner ? 1 : 2], g)
  }
  return { data, count }
}

const ACROSS = [0, 0.36, 0.64, 1]
type Rung = { s: number; mid: number[]; p: number[]; light: number[] }
/** The ribbon as one stroke: from the spine's foot up the left side, over both arches, down the right and back. `s` is how far along. */
const STROKE: Rung[] = []
RIBBON.forEach((seg, n) => {
  const m = seg.length / 8
  for (let i = 0; i < m; i++) {
    const p = ACROSS.flatMap((c) => {
      const [x, y, z] = onRibbon(n, i / (m - 1), c)
      return [x * SIZE, y * SIZE + MID, z * SIZE]
    })
    const mid = [0, 1, 2].map((k) => (p[k] + p[9 + k]) / 2)
    const last = STROKE[STROKE.length - 1]
    STROKE.push({ s: last ? last.s + Math.hypot(mid[0] - last.mid[0], mid[1] - last.mid[1]) : 0, mid, p, light: ACROSS.map((_, j) => Math.min(0.99, seg[i * 8 + 4 + j] / 1000)) })
  }
})
const LONG = STROKE[STROKE.length - 1].s
/** Its middle line, smoothed, for where the end being laid is and which way it heads. */
const LINE = Array.from({ length: 201 }, (_, i) => {
  let [w, x, y, z] = [0, 0, 0, 0]
  for (const r of STROKE) {
    const g = Math.exp(-(((r.s - (i / 200) * LONG) / 0.29) ** 2))
    w += g
    x += g * r.mid[0]
    y += g * r.mid[1]
    z += g * r.mid[2]
  }
  return [x / w, y / w, z / w]
})
const lineAt = (s: number) => {
  const u = Math.max(0, Math.min(1, s / LONG)) * 200
  const i = Math.min(199, Math.floor(u))
  return LINE[i].map((v, k) => lerp(v, LINE[i + 1][k], u - i))
}
/** How far the ribbon is laid when `k` (0 to 1) of its time has gone: it flies in from outside the picture first. */
const laid = (k: number) => lerp(-8.2, LONG + 1, lerp(k, k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k), 0.62))
/** The same as a share of the way round, from the foot up the left side, for the lights along it (scene.ts). */
export function wound(k: number) {
  const f = laid(k) - 0.9
  if (f <= 0 || k >= 1) return k >= 1 ? 1 : 0
  const [x, y] = lineAt(f)
  const a = Math.atan2(-x, MID - y) / (2 * Math.PI)
  return f > LONG * 0.97 ? 1 : f < LONG * 0.03 ? Math.max(0, a) : a < 0 ? a + 1 : a
}

const BODY = new Float32Array((STROKE.length - 1) * 3 * 6 * 4)
/**
 * The ribbon as a body: triangles of x, y, z and light, in material 5, the logo's gold (scene.ts). While `k` is under 1
 * what is not laid yet flies loose from the end that is, waving, as in the logo's film (mauiza-reveal/film.js).
 */
export function markBody(k = 1, time = 0): Float32Array {
  const f = k < 1 ? laid(k) : LONG + 9
  const from = lineAt(f)
  const [p, q] = [lineAt(Math.max(0, Math.min(LONG, f)) - 0.14), lineAt(Math.max(0, Math.min(LONG, f)) + 0.14)]
  const unit = (v: number[]) => v.map((x) => x / (Math.hypot(...v) || 1))
  const way = unit(q.map((v, i) => v - p[i]))
  const turn = lerp(-2.5, 0.75, ease(-0.1, 1, Math.max(0, Math.min(1, f / LONG))))
  const out = unit([Math.cos(turn) * 0.8, Math.sin(turn) * 0.8 + 0.25, 0.3])
  const side = unit([-out[1], out[0], 0])
  const deep = [out[1] * side[2] - out[2] * side[1], out[2] * side[0] - out[0] * side[2], out[0] * side[1] - out[1] * side[0]]
  const now = STROKE.map((r) => {
    const u = r.s - f
    const loose = ease(-1, 0.12, u)
    if (!loose) return r
    const up = Math.max(u, 0)
    const g = u < 0 ? u : 0.9 * (1 - Math.exp(-up / 0.9))
    const h = up - Math.max(0, g)
    const wave = ease(0, 2.7, up)
    const tw = up / 1.87 - time * 1.5 + 0.6
    const sway = wave * 0.57 * Math.sin(up / 1.27 - time * 3.2)
    const mid = from.map((v, i) => v + way[i] * g + out[i] * h + side[i] * sway + (i === 2 ? wave * 0.45 * Math.cos(up / 1.57 - time * 2.6) + 0.21 * ease(-0.6, 0.6, u) : 0))
    return {
      p: r.p.map((v, i) => lerp(v, mid[i % 3] + (side[i % 3] * Math.cos(tw) + deep[i % 3] * Math.sin(tw)) * 0.35 * (1 - 2 * ACROSS[Math.floor(i / 3)]), loose)),
      light: r.light.map((v, j) => lerp(v, 0.55 + 0.4 * Math.sin(tw * 1.6 + up + j * 0.35), loose)),
    }
  })
  const m = STROKE.length / RIBBON.length
  let o = 0
  const put = (i: number, j: number) => {
    const { p, light } = now[i]
    BODY[o++] = p[j * 3]
    BODY[o++] = p[j * 3 + 1]
    BODY[o++] = p[j * 3 + 2]
    BODY[o++] = 50 + light[j]
  }
  for (let i = 0; i + 1 < STROKE.length; i++) {
    // Two lengths fold over each other where they meet; only in the loose part does one run on into the next.
    const next = i % m === m - 1 && STROKE[i].s - f < 0.12 ? i : i + 1
    for (let j = 0; j < 3; j++) {
      put(i, j)
      put(next, j)
      put(i, j + 1)
      put(i, j + 1)
      put(next, j)
      put(next, j + 1)
    }
  }
  return BODY
}
