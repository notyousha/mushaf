import { G, STRIDE, buildWorld, rng, type World } from './sceneGeometry'
import { PAGES, RIBBON } from './markShape'

/*
 * The Al Mau'iza mark as a place in the scene: the courtyard's rings stay on the ground and the points that build
 * the Kaaba build the logo. Its ribbon is a solid body in the logo's own gold; each part of it is a door, and while
 * one is held the pages' points turn into what is behind it.
 */
export type Door = 'rc' | 'ex' | 'hf' | 'rd' | 'mp'
export type Mark = 'mz' | `mz-${Door}`
export type Place = World | Mark
export const isMark = (w: Place): w is Mark => w.startsWith('mz')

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

type Dot = [x: number, y: number, z: number, r: number, g: number, b: number, a?: number]
type Tint = [number, number, number]
const GOLD: Tint = [1, 0.81, 0.47]
const PALE: Tint = [0.96, 0.91, 0.82]
/** Depth of the ribbon, front edge to back. */
const depth = (c: number) => 0.16 - 0.34 * c

function pen(seed: number) {
  const dots: Dot[] = []
  const r = rng(seed)
  const put = (x: number, y: number, z: number, c: Tint, k = 1) => dots.push([x, y, z, c[0] * k, c[1] * k, c[2] * k])
  const line = (p: number[], q: number[], n: number, c: Tint, k = 1) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      put(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, (p[2] ?? 0) + ((q[2] ?? 0) - (p[2] ?? 0)) * t, c, k)
    }
  }
  /** One line of a page: words are dashes, never letters. */
  const words = (x0: number, x1: number, least: number, most: number, at: (x: number) => [number, number, number], k = 0.9, rows = [-0.011, 0, 0.011]) => {
    for (let x = x0; x < x1 - least / 2; ) {
      const d = Math.min(least + (most - least) * r(), x1 - x)
      const n = Math.max(4, Math.round(d * 170))
      for (const dy of rows)
        for (let i = 0; i < n; i++) {
          const [a, b, c] = at(x + (d * i) / (n - 1))
          put(a, b + dy + 0.003 * (r() - 0.5), c, PALE, k)
        }
      x += d + 0.03
    }
  }
  const page = (cx: number, w = 0.47, h = 0.78, bend = 1) => {
    const s = Math.sign(cx)
    const on = (x: number, y: number): [number, number, number] => {
      const u = (w - x * s) / (2 * w)
      return [x + cx, y + 0.05 * bend * Math.sin(u * Math.PI), bend * (-0.12 + 0.34 * (1 - u))]
    }
    for (const [k, b] of [[0, 1], [0.035, 0.55], [0.05, 0.9]]) {
      const [a, c] = [w - k, h - k]
      for (let i = 0; i < 230; i++) {
        const t = (i / 229) * 2 - 1
        for (const [x, y] of [[a * t, -c], [a * t, c], [-a, c * t], [a, c * t]]) put(...on(x, y), GOLD, b)
      }
    }
    for (let l = 0; l < 13; l++) words(-w + 0.09, w - 0.085, 0.05, 0.15, (x) => on(x, (0.6 - 0.1 * l) * (h / 0.78)))
  }
  return { dots, put, line, words, page, r }
}

/** What each door shows. */
const DRAW: Record<Door, (p: ReturnType<typeof pen>) => void> = {
  rd: ({ page }) => {
    page(-0.5)
    page(0.5)
  },
  // Kept by heart: the page's lines in the shape of one.
  hf: ({ put, words }) => {
    const edge = Array.from({ length: 900 }, (_, i) => {
      const t = (i / 900) * 2 * Math.PI
      return [(16 * Math.sin(t) ** 3) / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.12]
    })
    for (const [k, b] of [[1, 1], [0.98, 0.9], [0.955, 0.6]]) for (const [x, y] of edge) put(x * k, y * k, 0, GOLD, b)
    for (let l = 0; l < 15; l++) {
      const y = 0.72 - l * 0.1
      const xs: number[] = []
      edge.forEach(([x, v], i) => {
        const w = edge[(i + 1) % edge.length]
        if (v > y !== w[1] > y) xs.push(x)
      })
      xs.sort((a, b) => a - b)
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.3) words(xs[i] + 0.08, xs[i + 1] - 0.08, 0.05, 0.17, (x) => [x, y, 0.12 * Math.cos(x)])
    }
  },
  // A microphone.
  rc: ({ put, line }) => {
    // The capsule's outline, then its grille.
    for (const q of [0.25, 0.265, 0.28]) {
      for (let i = 0; i < 300; i++) {
        const a = (Math.PI * i) / 299
        put(Math.cos(a) * q, 0.56 + Math.sin(a) * q, 0, GOLD)
        put(Math.cos(a) * q, 0.12 - Math.sin(a) * q, 0, GOLD)
      }
      for (const s of [-1, 1]) line([s * q, 0.12], [s * q, 0.56], 160, GOLD)
    }
    for (let k = 0; k < 8; k++) {
      const y = 0.68 - k * 0.097
      const over = Math.max(0, y - 0.56, 0.12 - y)
      const x = Math.sqrt(0.0484 - over * over)
      for (const d of [-0.008, 0.008]) line([-x, y + d], [x, y + d], 90, PALE, 0.8)
    }
    for (const q of [0.42, 0.435, 0.45, 0.465]) {
      for (let i = 0; i < 420; i++) {
        const a = Math.PI * (1 + i / 419)
        put(Math.cos(a) * q, 0.05 + Math.sin(a) * q, 0, GOLD)
      }
      for (const s of [-1, 1]) line([s * q, 0.05], [s * q, 0.24], 60, GOLD)
    }
    for (const x of [-0.02, -0.007, 0.007, 0.02]) line([x, -0.41], [x, -0.72], 110, GOLD)
    for (const y of [-0.72, -0.735, -0.75]) line([-0.3, y], [0.3, y], 200, GOLD)
  },
  // A page, passed.
  ex: ({ page, line, dots }) => {
    page(0.0001, 0.62, 0.84, 0)
    for (const d of dots) for (const i of [3, 4, 5] as const) d[i] *= 0.5
    for (let k = 0; k < 9; k++) {
      const o = (k - 4) * 0.014
      line([-0.42 + o, 0.0 + o, 0.3], [-0.1 + o, -0.34 + o, 0.3], 150, GOLD, 1)
      line([-0.1 - o, -0.34 + o, 0.3], [0.52 - o, 0.42 + o, 0.3], 290, GOLD, 1)
    }
  },
  // The map: a square for each page.
  mp: ({ line }) => {
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 7; j++) {
        const [x, y, a] = [(i - 4) * 0.215, (3 - j) * 0.215, 0.082]
        const z = 0.1 * Math.cos((i - 4) * 0.35)
        for (const [p, q] of [[[-a, -a], [a, -a]], [[a, -a], [a, a]], [[a, a], [-a, a]], [[-a, a], [-a, -a]]]) line([x + p[0], y + p[1], z], [x + q[0], y + q[1], z], 30, GOLD)
      }
  },
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Along a flat list of steps `n` numbers wide: number `i` at `u` (0 to 1) of its length. */
const along = (list: number[], n: number, u: number, i: number) => {
  const s = u * (list.length / n - 1)
  const k = Math.min(list.length / n - 2, Math.floor(s))
  return lerp(list[k * n + i], list[(k + 1) * n + i], s - k) / 1000
}

function pagesDots(): Dot[] {
  const { dots, put, words } = pen(11)
  PAGES.forEach((pg, n) => {
    const top = n < 2
    const at = (u: number, v: number): [number, number, number] => [
      lerp(along(pg, 4, u, 0), along(pg, 4, u, 2), v),
      lerp(along(pg, 4, u, 1), along(pg, 4, u, 3), v),
      (top ? 0.02 : -0.07) + 0.1 * Math.sin(Math.PI * Math.min(1, u * 1.15)),
    ]
    for (let i = 0; i < 420; i++) put(...at(i / 419, 0.998), PALE, top ? 1 : 0.62)
    for (let i = 0; i < 300; i++) put(...at(1, i / 299), PALE, top ? 0.8 : 0.5)
    if (top) for (let l = 0; l < 15; l++) words(0.09, 0.94, 0.04, 0.12, (u) => at(u, 0.17 + 0.052 * l), 0.8, [0])
  })
  for (const dx of [-0.004, 0, 0.004]) for (let i = 0; i < 260; i++) put(dx, lerp(0.169, -0.717, i / 259), 0.05, [1, 0.86, 0.55])
  return dots
}

function ribbonDots(): Dot[] {
  const { dots, put, r } = pen(12)
  for (const seg of RIBBON)
    for (let j = 0; j < 14; j++) {
      const c = j === 0 ? 0 : j === 13 ? 1 : j / 13
      const rim = j === 0 || j === 13
      for (let i = 0; i < (rim ? 340 : 60); i++) {
        const u = rim ? i / 339 : r()
        // The edges are drawn; between them only a fine glint here and there, so the gold stays smooth.
        put(lerp(along(seg, 8, u, 0), along(seg, 8, u, 2), c), lerp(along(seg, 8, u, 1), along(seg, 8, u, 3), c), depth(c) + 0.006, [1, 0.86, 0.55], rim && j ? 0.55 : 1)
        if (!rim) dots[dots.length - 1][6] = 0.2
      }
    }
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

/** The mark's points, one for one with every other world's (sceneGeometry.buildWorld). */
export function buildMark(name: Mark, density = 1): { data: Float32Array; count: number } {
  const { data, count } = buildWorld('mk', density)
  const door = name === 'mz' ? null : (name.slice(3) as Door)
  const shown = (() => {
    if (!door) return shuffled(pagesDots())
    const p = pen(13)
    DRAW[door](p)
    return shuffled(p.dots)
  })()
  const ribbon = shuffled(ribbonDots())
  let [a, b] = [0, 0]
  for (let i = 0; i < count; i++) {
    const g = i * STRIDE
    if (data[g + 7] === G.floor) data[g + 6] *= 0.6
    if (data[g + 7] === G.floor || data[g + 7] === G.dust) continue
    // Two points in three are the pages'.
    const inner = (a + b) % 3 < 2
    const from = inner ? shown : ribbon
    const n = inner ? a++ : b++
    const q = from[n % from.length]
    // What a door shows stands in the opening, under the dip of the ribbon.
    const s = inner && door ? 0.44 * SIZE : SIZE
    data.set([q[0] * s, q[1] * s + MID - (inner && door ? 0.24 * SIZE : 0), q[2] * s + (inner && door ? 0.5 : 0), q[3], q[4], q[5], n < from.length ? (q[6] ?? 1) : 0, G.solid, 0, 0, 0], g)
  }
  return { data, count }
}

/** The ribbon as a body: triangles of x, y, z and light, in material 5, the logo's gold (scene.ts). */
export function markBody(): number[] {
  const out: number[] = []
  const ACROSS = [0, 0.36, 0.64, 1]
  for (const seg of RIBBON) {
    const n = seg.length / 8
    const at = (i: number, j: number) => {
      const s = seg.slice(i * 8, i * 8 + 8).map((v) => v / 1000)
      const c = ACROSS[j]
      return [lerp(s[0], s[2], c) * SIZE, lerp(s[1], s[3], c) * SIZE + MID, depth(c) * SIZE, 50 + Math.min(0.99, s[4 + j])]
    }
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 3; j++) out.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j + 1))
  }
  return out
}
