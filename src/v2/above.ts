import { FIVE, prayerTimes, saudiNow } from './haramain'
import { mix } from './spring'

/**
 * "Above" (the owner's pick, 30 December 2026): the two mosques drawn from straight above. The rows round the Kaaba
 * become the ribs and hems of the Madinah umbrellas, the Kaaba itself the Green Dome, under the real sun, answering
 * the reciter. One camera, straight above, for everything; what is tall leans with the phone. North is up. Lengths are in pixels of a 402 px wide phone, from the middle.
 *
 * The hour changes the light, never the theme: the ground stays light in Light and dark in Dark at every hour.
 */

const { PI, sin, cos, tan, asin, atan2, hypot, min, max, abs, round, floor, ceil } = Math
const TAU = PI * 2
const RAD = PI / 180
type RGB = [number, number, number]

const soft = (x: number) => {
  x = min(1, max(0, x))
  return x * x * x * (x * (x * 6 - 15) + 10)
}
const ramp = (a: number, b: number, x: number) => {
  x = min(1, max(0, (x - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
/** Comes a little past its size, then settles. */
const over = (x: number) => {
  x = min(1, max(0, x))
  return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2
}
export const blend = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
export const css = (c: RGB, o = 1) => `rgba(${c.map((x) => round(min(255, max(0, x)))).join()},${o})`

// ——— The sun, and the prayer ———

/** Its height above the horizon and its bearing from north, in degrees. */
export function sunAt(ms: number, lat: number, lng: number): { el: number; az: number } {
  const d = ms / 864e5 - 10957.5
  const g = (357.529 + 0.98560028 * d) * RAD
  const L = (280.459 + 0.98564736 * d + 1.915 * sin(g) + 0.02 * sin(2 * g)) * RAD
  const e = 23.439 * RAD
  const dec = asin(sin(e) * sin(L))
  const H = ((18.697374558 + 24.06570982441908 * d) * 15 + lng) * RAD - atan2(cos(e) * sin(L), cos(L))
  const f = lat * RAD
  return {
    el: asin(sin(f) * sin(dec) + cos(f) * cos(dec) * cos(H)) / RAD,
    az: (atan2(-sin(H), tan(dec) * cos(f) - sin(f) * cos(H)) / RAD + 360) % 360,
  }
}

/** 1 while the prayer stands in Makkah, 0 while people go round. The minutes after the adhan are the usual ones, not a published timetable. */
export function praying(now: number): number {
  const { date, minute } = saudiNow(now)
  const t = prayerTimes(date, 'mk')
  return max(...FIVE.map((p) => ramp(-6, 9, minute - t[p]) * (1 - ramp(24, 31, minute - t[p]))))
}

// ——— Colour ———

/** By night, at dusk and dawn (ICNL's purple evening), and by day. */
type Tone = [night: RGB, dusk: RGB, day: RGB]
const DARK = {
  top: [[13, 15, 24], [31, 35, 64], [24, 36, 58]],
  ground: [[13, 15, 21], [62, 45, 70], [21, 25, 33]],
  ink: [[232, 222, 200], [244, 220, 206], [238, 230, 212]],
  gold: [[226, 178, 96], [242, 178, 116], [230, 186, 104]],
  cloth: [[52, 56, 70], [176, 146, 176], [212, 207, 196]],
  lit: [[86, 82, 84], [255, 204, 164], [250, 246, 236]],
  dim: [[26, 29, 40], [92, 70, 116], [126, 125, 130]],
  blue: [[54, 78, 138], [62, 52, 120], [66, 94, 152]],
  shade: [[4, 5, 9], [24, 14, 40], [2, 3, 6]],
  marble: [[150, 143, 130], [206, 176, 172], [204, 196, 182]],
  low: [[44, 46, 62], [122, 94, 132], [118, 117, 124]],
  rib: [[150, 128, 92], [240, 190, 140], [150, 118, 68]],
  white: [[64, 66, 80], [214, 184, 190], [198, 195, 190]],
  sand: [[92, 74, 62], [214, 150, 120], [186, 156, 124]],
  stone: [[72, 70, 78], [206, 170, 176], [204, 199, 189]],
  brick: [[112, 72, 58], [196, 116, 98], [156, 90, 68]],
  pave: [[58, 62, 80], [96, 82, 112], [70, 76, 92]],
  cream: [[104, 96, 90], [232, 186, 164], [226, 216, 198]],
  shady: [[50, 46, 58], [122, 82, 116], [118, 106, 98]],
  band: [[84, 66, 60], [176, 112, 96], [176, 140, 108]],
  leaf: [[22, 78, 58], [40, 100, 78], [32, 114, 82]],
  leafDim: [[8, 34, 28], [30, 52, 62], [10, 52, 40]],
  dome: [[34, 104, 76], [62, 128, 92], [52, 146, 104]],
  domeDim: [[6, 28, 22], [16, 44, 44], [8, 44, 32]],
} satisfies Record<string, Tone>
type Colours = Record<keyof typeof DARK, RGB>
const LIGHT: Record<keyof typeof DARK, Tone> = {
  top: [[216, 221, 238], [232, 212, 226], [243, 239, 231]],
  ground: [[233, 235, 243], [247, 232, 226], [243, 239, 231]],
  ink: [[52, 54, 74], [84, 54, 62], [44, 39, 34]],
  gold: [[178, 132, 54], [192, 124, 62], [190, 142, 58]],
  cloth: [[222, 226, 239], [250, 231, 224], [252, 249, 242]],
  lit: [[238, 238, 242], [255, 219, 190], [255, 255, 252]],
  dim: [[182, 188, 211], [206, 176, 192], [206, 201, 192]],
  blue: [[72, 92, 150], [92, 78, 150], [70, 100, 158]],
  shade: [[60, 62, 90], [96, 52, 70], [70, 46, 34]],
  marble: [[196, 196, 202], [222, 196, 186], [214, 205, 190]],
  low: [[170, 175, 196], [198, 160, 170], [198, 193, 184]],
  rib: [[160, 134, 92], [186, 134, 98], [182, 152, 98]],
  white: [[244, 245, 250], [255, 243, 237], [255, 254, 250]],
  sand: [[222, 206, 194], [242, 200, 172], [232, 200, 164]],
  stone: [[230, 229, 233], [250, 230, 220], [247, 242, 232]],
  brick: [[178, 120, 104], [204, 124, 98], [186, 104, 78]],
  pave: [[138, 144, 168], [168, 144, 156], [150, 156, 162]],
  cream: [[238, 231, 222], [252, 230, 210], [250, 241, 222]],
  shady: [[156, 148, 160], [184, 146, 148], [176, 160, 146]],
  band: [[196, 166, 142], [210, 152, 122], [206, 168, 132]],
  leaf: [[40, 114, 86], [46, 118, 86], [34, 124, 88]],
  leafDim: [[14, 62, 52], [26, 64, 58], [10, 62, 46]],
  dome: [[52, 138, 102], [64, 146, 104], [58, 158, 112]],
  domeDim: [[12, 52, 44], [18, 54, 48], [8, 50, 36]],
}

/** The light of the hour in the reader's own theme. `el` is the sun's height in degrees. */
export function lightAt(el: number, light: boolean) {
  const dusk = (1 - ramp(4.5, 9, el)) * ramp(-15, -6, el)
  const day = ramp(4.5, 9, el)
  const tones = light ? LIGHT : DARK
  const c = Object.fromEntries((Object.keys(tones) as (keyof Colours)[]).map((k) => [k, blend(blend(tones[k][0], tones[k][1], dusk), tones[k][2], day)])) as Colours
  return { c, dusk, day }
}

// ——— What stands there ———

const HALF = 37
/** How far a folded umbrella still stands open. */
const SHUT = 0.24
/** How high an umbrella's cloth stands. */
const LIFT = 1.5
/** What a stroke belongs to in Madinah: an umbrella, or something that lies still. */
type Part = { x: number; y: number; full: number; open: number; still?: boolean }
type Umbrella = Part & { d: number; n: number; court: boolean; speed: number; on: number; voice: number; size: number }
type End = { x: number; y: number; a: number; l: number; u: Part; z?: number }
type Seat = { r: number; a: number; i: number }
type XY = [number, number]

// Madinah as it lies, north up, from the owner's photographs: the old hall with its small domes, the Green Dome in its
// south-east corner, the silver dome west of it; behind it a white roof with two courts of umbrellas; on either side the
// wings with their large domes, then more umbrellas; in front the arcade, two minarets and the paved plaza with its
// lamps. Drawn closer together than life, so that it can all be seen.
const [WEST, HALL, EAST, SOUTH] = [-190, -72, 70, 58]
const NORTH = -290
const COURTS = [-121, -226]
const SILVER = { x: -93, y: 21, r: 19 }
const LAMPS: XY[] = [[-102, 122], [-18, 122], [66, 122], [-186, 122]]
const MINARETS: [number, number, boolean][] = [[EAST + 5, SOUTH + 5, false], [WEST - 5, SOUTH + 5, true]]
const BRICKS: XY[] = [[-27, 0], [-18, -9], [-9, -18], [0, -9], [9, 0], [18, 9], [27, 18], [-18, 9], [-9, 18], [0, 9], [18, -9], [27, -18]]

const EMBER: RGB = [224, 138, 90]
const SNOW: RGB = [255, 255, 255]
const GLOW: RGB = [255, 208, 132]

/** The convex outline of some points. */
function hull(points: XY[]) {
  const P = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (Q: XY[]) => {
    const h: XY[] = []
    for (const q of Q) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2], h[h.length - 1]]
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break
        h.pop()
      }
      h.push(q)
    }
    h.pop()
    return h
  }
  return [...half(P), ...half([...P].reverse())]
}

const rim = (k: number, o: number): XY => {
  const L = (k % 2 ? HALF * 1.27 : HALF) * o
  return [cos((k * PI) / 4) * L, sin((k * PI) / 4) * L]
}
/** One scalloped panel's hem, from rib k to the next. */
const hem = (c: CanvasRenderingContext2D, k: number, o: number, w: number) => {
  const [p, q] = [rim(k, o), rim(k + 1, o)]
  c.quadraticCurveTo(((p[0] + q[0]) / 2) * w, ((p[1] + q[1]) / 2) * w, q[0], q[1])
}

type Look = { c: Colours; side: number; from: number }
/** One umbrella: eight panels, each lit by how it faces the sun, with the blue and gold work on it. */
function umbrella(c: CanvasRenderingContext2D, o: number, look: Look, work: number) {
  const w = 0.97 - 0.3 * (1 - o)
  for (let k = 0; k < 8; k++) {
    const f = cos(((k + 0.5) * PI) / 4 - look.from) * look.side
    c.fillStyle = c.strokeStyle = css(blend(look.c.cloth, f > 0 ? look.c.lit : look.c.dim, abs(f)))
    c.lineWidth = 0.6
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(...rim(k, o))
    hem(c, k, o, w)
    c.closePath()
    c.fill()
    c.stroke()
  }
  if (work <= 0) return
  c.globalAlpha *= work
  const star = (r: number, wide: number, high: number, off: number) => {
    const q = r * o
    c.beginPath()
    for (let k = 0; k < 8; k++) {
      const x = cos(((k + off) * PI) / 4)
      const y = sin(((k + off) * PI) / 4)
      c.moveTo(x * (q - high), y * (q - high))
      c.lineTo(x * q - y * wide, y * q + x * wide)
      c.lineTo(x * (q + high), y * (q + high))
      c.lineTo(x * q + y * wide, y * q - x * wide)
      c.closePath()
    }
    c.fill()
  }
  c.fillStyle = css(look.c.blue)
  star(16.5, 2.5, 4.6, 0)
  star(12, 1.7, 3.2, 0.5)
  c.fillStyle = css(look.c.gold)
  star(24, 1.05, 2.1, 0.5)
  c.strokeStyle = css(look.c.gold, 0.8)
  c.lineWidth = 0.8
  c.beginPath()
  c.moveTo(...rim(0, o * 0.9))
  for (let k = 0; k < 8; k++) hem(c, k, o * 0.9, 0.97)
  c.stroke()
}

export type Moment = {
  /** CSS pixels, and device pixels to each. */
  w: number
  h: number
  dpr: number
  /** 0 Makkah, 1 Madinah, and everything between. */
  p: number
  /** Seconds, running. */
  t: number
  light: boolean
  sun: { el: number; az: number }
  /** praying(): 1 while the rows stand still. */
  pray: number
  /** 0 to 1: a recitation is playing. */
  live: number
  /** The umbrellas are open: they open from the dome outwards, and fold the same way. */
  open: boolean
  /** A finger on the drawing, in its own pixels, and how firmly: it opens the folded umbrellas near it. */
  touch: { x: number; y: number; on: number }
  tilt: readonly [number, number]
  /** No motion. */
  still: boolean
  /** The voice, 0 to 1, so many seconds ago in one of 16 pitch bands. */
  hear: (ago: number, band: number) => number
  /** The middle of the drawing and its scale, where they are not Home's. */
  mid?: { x: number; y: number; k: number }
  /** The opening: the logo's outline drawn so far (`trace`), and how far its strokes have gone to their places (`e`), 0 to 1. */
  intro?: { lines: readonly (readonly number[])[]; trace: number; e: number } | null
}

/** How wide the drawing is against its 402 px: no larger than this on a wide page. */
export const scaleOf = (w: number) => min(1.1, w / 402)

/** How wide a dome is at `t` of its height; `tall` 0 is a round one, 1 a pointed one. */
const domeAt = (t: number, tall: number) => (1 - t ** mix(2, 2.15, tall)) ** mix(0.5, 0.62, tall)
/** How much that part of it faces outwards, and upwards. */
const facing = (t: number, R: number, H: number, tall: number): XY => {
  const [a, b] = [max(0, t - 0.01), min(0.999, t + 0.01)]
  const dr = (domeAt(b, tall) - domeAt(a, tall)) * R
  const dw = (b - a) * H * 9.7
  const l = hypot(dr, dw)
  return [dw / l, -dr / l]
}

/** Draws on `cv`; each call gives back the colours of the page behind it. */
export function above(cv: HTMLCanvasElement) {
  // Chromium's `willReadFrequently` draws on the processor: 1,500 short strokes a frame are light work there and very heavy for a weak
  // graphics chip (1 frame a second against 61, measured 31 December 2026). WebKit is left to its own way.
  // The pictures kept are made the same way, or each would be fetched back from the graphics chip to be drawn.
  const brush = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: !/Apple/.test(navigator.vendor) })!
  const main = brush(cv)
  /** What is drawn on now: the canvas, or a picture being made to keep. */
  let g = main

  const roofs: Umbrella[] = []
  const wings: Part[] = []
  const floors: Part[] = []
  const roof = (x: number, y: number, court: boolean) => roofs.push({ x, y, court, d: hypot(x, y) / 88 - 1.3, n: (abs(x * 7 + y * 13) % 10) / 10, open: SHUT, speed: 0, on: 0, voice: 0, size: 0, full: 1 })
  const lies = (x: number, y: number): Part => ({ x, y, full: 1, open: 1, still: true })
  for (const y of COURTS) for (const x of [-144, -60, 24]) roof(x, y, true)
  for (const x of [-238, 118, 202]) {
    for (const y of [-57, 27, 111]) roof(x, y, false)
    for (const y of [-141, -226]) wings.push(lies(x, y))
  }
  for (const x of [-144, -60, 24]) floors.push(lies(x, 126))
  const domes: { x: number; y: number; r: number; big: boolean; d: number }[] = []
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 14; i++) {
      const [x, y, big] = [-180 + i * 18.4, -61 + j * 18.2, (i + j) % 2 === 0]
      const d = hypot(x, y)
      if (d <= (big ? 64 : 60) || hypot(x - SILVER.x, y - SILVER.y) <= (big ? 30 : 27) || (y > 30 && (x > 52 || x < -170))) continue
      domes.push({ x, y, r: big ? 7.9 : 4.9, big, d })
    }

  const ends: End[] = []
  for (const u of roofs) {
    const add = (x: number, y: number, a: number, l: number) => ends.push({ x: u.x + x, y: u.y + y, a, l, u })
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4
      const L = k % 2 ? HALF * 1.29 : HALF - 1
      for (let n = 0; n < 5; n++) {
        const q = 7 + ((L - 9) * (n + 0.5)) / 5
        add(cos(a) * q, sin(a) * q, a, (L - 9) / 5 + 0.6)
      }
    }
    for (let k = 0; k < 4; k++)
      for (let n = 0; n < 6; n++) {
        const q = -HALF + 7 + ((2 * HALF - 14) * (n + 0.5)) / 6
        const [c, s] = [cos((k * PI) / 2), sin((k * PI) / 2)]
        add(c * HALF - s * q, s * HALF + c * q, (k * PI) / 2 + PI / 2, (2 * HALF - 14) / 6 + 0.6)
      }
  }
  // The wings' domes: sixteen ribs and a hem.
  for (const u of wings)
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8
      for (const q of [11, 17, 23]) ends.push({ x: u.x + cos(a) * q, y: u.y + sin(a) * q, a, l: 4.6, u, z: 1.2 * Math.sqrt(1 - (q / 30) ** 2) })
      const b = a + PI / 16
      ends.push({ x: u.x + cos(b) * 29, y: u.y + sin(b) * 29, a: b + PI / 2, l: 9.5, u })
    }
  // The plaza's paving: a frame, and in it the interlaced lozenges of the marble.
  for (const u of floors) {
    const line = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      const l = hypot(x1 - x0, y1 - y0) / n
      for (let i = 0; i < n; i++) ends.push({ x: u.x + mix(x0, x1, (i + 0.5) / n), y: u.y + mix(y0, y1, (i + 0.5) / n), a: atan2(y1 - y0, x1 - x0), l: l * 0.78, u })
    }
    line(-36, -31, 36, -31, 8)
    line(36, -31, 36, 31, 8)
    line(36, 31, -36, 31, 8)
    line(-36, 31, -36, -31, 8)
    for (const z of [18, -18]) {
      line(-27, 0, -9, -z, 4)
      line(-9, -z, 9, 0, 4)
      line(-9, z, 9, 0, 4)
      line(9, 0, 27, z, 4)
    }
  }
  const seats: Seat[] = []
  for (let i = 0; seats.length < ends.length; i++) {
    const r = 86 + i * 14.5
    const n = round((TAU * r) / 10.6)
    for (let k = 0; k < n && seats.length < ends.length; k++) seats.push({ r, a: ((k + (i % 2) / 2) / n) * TAU, i })
  }
  // Each stroke goes to an end in its own band and bearing, so nothing crosses the whole picture.
  const sorted = <T,>(list: T[], far: (x: T) => number, turn: (x: T) => number): T[] => {
    const L = [...list].sort((a, b) => far(a) - far(b))
    return Array.from({ length: 12 }, (_, k) => L.slice(floor((L.length * k) / 12), floor((L.length * (k + 1)) / 12)).sort((a, b) => turn(a) - turn(b))).flat()
  }
  const bearing = (e: { x: number; y: number }) => (atan2(e.y, e.x) + TAU) % TAU
  const last = seats[seats.length - 1]
  const RINGS = last.i + 1
  const FAR = last.r
  const from = sorted(seats, (s) => s.r, (s) => s.a)
  const into = sorted(ends, (e) => hypot(e.x, e.y), bearing)
  const spin = new Float64Array(RINGS)
  /** Makkah's rings as they lie before they have turned: each turns whole, so its strokes are laid again only when they change. */
  const rings = Array.from({ length: RINGS }, (_, i) => ({ seats: from.filter((a) => a.i === i), pray: -1, path: new Path2D() }))

  /** The logo's own outline in as many strokes as the scene has; each knows how far down the logo it lies (`u`). */
  type Traced = { x: number; y: number; a: number; u: number }
  let contour: Traced[] | null = null
  const traced = (lines: readonly (readonly number[])[]) => {
    const step = (l: readonly number[], i: number) => hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1])
    const long = lines.map((l) => {
      let q = 0
      for (let i = 2; i < l.length; i += 2) q += step(l, i)
      return q
    })
    const all = long.reduce((a, b) => a + b, 0)
    const out: Traced[] = []
    lines.forEach((l, j) => {
      const n = j === lines.length - 1 ? from.length - out.length : round((from.length * long[j]) / all)
      let [i, q] = [2, 0]
      for (let z = 0; z < n; z++) {
        const want = ((z + 0.5) / n) * long[j]
        while (q + step(l, i) < want && i < l.length - 2) {
          q += step(l, i)
          i += 2
        }
        const f = (want - q) / (step(l, i) || 1)
        const [x, y] = [mix(l[i - 2], l[i], f) / 10, mix(l[i - 1], l[i + 1], f) / 10]
        out.push({ x, y, a: atan2(l[i + 1] - l[i - 1], l[i] - l[i - 2]), u: (y / 100 + 0.73) / 1.46 })
      }
    })
    return sorted(out, (e) => hypot(e.x, e.y), bearing)
  }

  const poly = (P: XY[]) => {
    g.beginPath()
    P.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)))
    g.closePath()
  }
  const disc = (x: number, y: number, r: number) => {
    g.beginPath()
    g.arc(x, y, max(0, r), 0, TAU)
  }
  const segment = (a: number, b: number, c: number, d: number) => {
    g.beginPath()
    g.moveTo(a, b)
    g.lineTo(c, d)
    g.stroke()
  }

  const sheet = () => document.createElement('canvas')
  const stamp = sheet()
  const lamp = sheet()
  lamp.width = lamp.height = 128
  {
    const q = brush(lamp)
    const l = q.createRadialGradient(64, 64, 0, 64, 64, 64)
    l.addColorStop(0, 'rgba(255,214,140,1)')
    l.addColorStop(0.25, 'rgba(255,196,110,.38)')
    l.addColorStop(1, 'rgba(255,180,90,0)')
    q.fillStyle = l
    q.fillRect(0, 0, 128, 128)
  }
  /** Small domes with ribs and without, and the parts of Madinah that stand still, each kept as a picture. */
  const small = [sheet(), sheet()]
  const kept = [sheet(), sheet(), sheet(), sheet(), sheet(), sheet()].map((c) => ({ c, key: '', asked: '' }))
  let stamped = ''
  let domed = ''
  let then: number | null = null
  let lean: XY = [0, 0]
  let turnedAt = -9
  let wasOpen = false
  let resting = ''
  let page = { top: '', ground: '' }
  /** A phone short of memory takes pictures away while the app is out of sight: back from there, all is drawn afresh. */
  let awake = 0
  const forget = () => {
    stamped = domed = resting = ''
    for (const it of kept) it.key = it.asked = ''
  }
  cv.addEventListener('contextrestored', forget)

  return (s: Moment): { top: string; ground: string } => {
    const { t, still, light, pray, hear, intro } = s
    const now = performance.now()
    if (now - awake > 1500) forget()
    awake = now
    // Arrived is arrived: a hair short of it nothing could be kept.
    const p = s.p > 0.9995 ? 1 : s.p
    const [w, h] = [round(s.w * s.dpr), round(s.h * s.dpr)]
    const dt = then === null ? 0 : min(0.05, max(0, t - then))
    then = t
    const far = mix(1, 0.8, soft((p - 0.08) / 0.84))
    const k = (s.mid?.k ?? scaleOf(s.w)) * far
    const { x: midX, y: midY } = s.mid ?? { x: s.w / 2, y: 246 * k / far }
    const px = s.dpr * k
    /** The same once Madinah is reached: what is kept is drawn at that size. */
    const there = (px / far) * 0.8

    // The umbrellas open from the dome outwards and fold the same way, at any hour. While folded, a finger opens those near it.
    const want = s.open && p > 0.6
    if (wasOpen !== want) {
      wasOpen = want
      turnedAt = t
    }
    const finger = [(s.touch.x - midX) / k, (s.touch.y - midY) / k]
    let settled = p >= 1
    for (const r of roofs) {
      const waits = !still && t - turnedAt < (want ? 0.35 : 0.1) + r.d * 0.34 + r.n * 0.25
      const near = s.touch.on * (1 - ramp(40, 95, hypot(r.x - finger[0], r.y - finger[1])))
      const aim = want !== waits ? 1 : max(SHUT, near)
      if (still) r.open = aim
      else {
        const q = aim > r.open ? 2.7 : 3.2
        r.speed += ((aim - r.open) * q * q - 1.62 * q * r.speed) * dt
        r.open = max(0.2, r.open + r.speed * dt)
        if (abs(r.speed) < 0.003 && abs(aim - r.open) < 0.003) r.open = aim
        else settled = false
      }
      const on = soft((p - 0.55 - r.d * 0.045) / 0.31)
      r.on = on
      r.voice = p > 0.5 ? hear(0.03 + r.d * 0.11, floor(r.n * 15)) : 0
      r.full = r.open * (1 + 0.055 * r.voice)
      r.size = over(on) * on ** 0.3 * (0.15 + 0.85 * on) * r.full
    }

    // The phone's tilt leans everything that stands up; at rest it leans a little, so that the belt is seen.
    const ease = still ? 1 : min(1, dt * 7)
    lean = [mix(lean[0], s.tilt[0], ease), mix(lean[1], s.tilt[1], ease)]
    // In steps too small to see, so that a phone held in a hand does not have everything drawn again at each frame.
    const [lx, ly] = lean.map((x) => round(x * 40) / 40)
    const v = [-1.6 + lx * 8, -6.5 + ly * 8]
    /** One unit of height, on the page. */
    const E = [-0.16 + lx * 1.5, -0.52 + ly * 1.5]

    const { el } = s.sun
    const light_ = [light, round(el * 2), round(s.sun.az / 3), px]
    const stood = [light, round(el * 2), round(s.sun.az / 3), there, lx, ly, midX, midY, w, h].join()
    // Madinah at rest, with nobody reciting, is the picture already there.
    // So is Makkah while its rows stand for the prayer.
    const makkah = p === 0 && !intro
    /** The light in steps of a few seconds. */
    const hour = [light, round(el * 20), round(s.sun.az * 4), px, midX, midY, w, h].join()
    const rest = s.live > 0.01 || intro ? '' : settled ? `${stood},${roofs.map((r) => r.open)}` : makkah && pray === 1 ? `${hour},${lx},${ly}` : ''
    if (rest && rest === resting) return page
    resting = rest

    if (cv.width !== w || cv.height !== h) {
      cv.width = w
      cv.height = h
    }
    const frame = () => g.setTransform(px, 0, 0, px, midX * s.dpr, midY * s.dpr)
    /** In Madinah a part that stands still is drawn once, and again only when the light or the lean has changed; with `alpha`, on the way there too. */
    const keep = (n: number, area: number[], draw: () => void, alpha?: number) => {
      if (p < 1 && alpha === undefined) return draw()
      const it = kept[n]
      const [x, y] = [max(0, floor(midX * s.dpr + area[0] * there)), max(0, floor(midY * s.dpr + area[1] * there))]
      const [W, H] = [min(w, ceil(midX * s.dpr + area[2] * there)) - x, min(h, ceil(midY * s.dpr + area[3] * there)) - y]
      if (W <= 0 || H <= 0) return
      if (it.key !== stood) {
        it.key = stood
        it.c.width = W
        it.c.height = H
        g = brush(it.c)
        g.setTransform(there, 0, 0, there, midX * s.dpr - x, midY * s.dpr - y)
        draw()
        g = main
      }
      g.save()
      const r = px / there
      g.setTransform(r, 0, 0, r, midX * s.dpr * (1 - r), midY * s.dpr * (1 - r))
      g.globalAlpha = alpha ?? 1
      g.drawImage(it.c, x, y)
      g.restore()
    }
    /** In Makkah only the rows move: what lies under and over them is drawn once, on whole pixels, and again when `key` changes. `area` is left, top, right and bottom. */
    const once = (n: number, key: string, area: number[], draw: () => void) => {
      if (!makkah) return draw()
      const it = kept[n]
      const [x, y] = [max(0, floor(midX * s.dpr + area[0] * px)), max(0, floor(midY * s.dpr + area[1] * px))]
      const [W, H] = [min(w, ceil(midX * s.dpr + area[2] * px)) - x, min(h, ceil(midY * s.dpr + area[3] * px)) - y]
      if (W <= 0 || H <= 0) return
      if (it.key !== key) {
        // Still changing, as when the phone moves in the hand: a picture used once costs more than none.
        if (it.asked !== key) {
          it.asked = key
          return draw()
        }
        it.key = key
        // Setting a size, even the same one, empties it too.
        it.c.width = W
        it.c.height = H
        g = brush(it.c)
        g.setTransform(px, 0, 0, px, midX * s.dpr - x, midY * s.dpr - y)
        draw()
        g = main
      }
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.globalAlpha = 1
      g.drawImage(it.c, x, y)
      frame()
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.clearRect(0, 0, w, h)
    frame()

    // The light
    const { c, dusk, day: bright } = lightAt(el, light)
    const az = s.sun.az * RAD
    const day = ramp(-8, 2.5, el)
    const night = 1 - day
    const up: XY = [sin(az), -cos(az)]
    const long = min(1 / tan(max(el, 1) * RAD), 2.5)
    /** Where the shadow of something `z` high falls. */
    const cast = (z: number): XY => [-up[0] * z * long, -up[1] * z * long]
    const dark = 0.23 * ramp(0, 3.2, el)
    const shaded = dark > 0.004
    const ember = dusk * ramp(-7, 1, el)
    /** Lamps and lit windows. */
    const lit = max(night, 0.8 * dusk)
    const look: Look = { c, side: mix(mix(0.3, 0.8, ember), 0.95, bright), from: atan2(up[1], up[0]) }
    const shade = css(c.shade, dark * (1 + 0.9 * dusk) * (light ? 1 : 2.2))
    const gold = css(c.gold)
    const m = soft((p - 0.18) / 0.56)
    const away = 1 - soft((p - 0.02) / 0.3)
    const landed = intro ? soft(intro.e) : 1
    /** Makkah's own things come up in the opening, once the logo has begun to break. */
    const rise = intro && landed < 1 ? max(0.001, over((intro.e - 0.2) / 0.7)) : 1
    const glow = (x: number, y: number, q: number, a: number) => {
      g.globalAlpha = a
      // Light added to a light ground is only white.
      if (!light) g.globalCompositeOperation = 'lighter'
      g.drawImage(lamp, x - q, y - q, 2 * q, 2 * q)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
    }

    /** What lies on Makkah's marble under the rows: the last light, the lamps' and the Kaaba's shadow. */
    const marbleLight = () => {
      // The last light comes in from where the sun is going down.
      if (ember > 0.01) {
        const [x, y] = [up[0] * 235, up[1] * 235]
        const l = g.createRadialGradient(x, y, 0, x, y, 330)
        l.addColorStop(0, css(EMBER, (light ? 0.5 : 0.78) * ember))
        l.addColorStop(0.45, css(EMBER, (light ? 0.17 : 0.26) * ember))
        l.addColorStop(1, css(EMBER, 0))
        g.fillStyle = l
        g.fillRect(-midX / k, -midY / k, s.w / k, s.h / k)
      }
      // Lamps on the marble at night
      if (night > 0.02) {
        const l = g.createRadialGradient(0, 0, 30, 0, 0, 215)
        l.addColorStop(0, light ? `rgba(255,208,136,${0.5 * night * (1 - 0.55 * m)})` : `rgba(255,232,196,${0.24 * night * (1 - 0.55 * m)})`)
        l.addColorStop(1, light ? 'rgba(255,208,136,0)' : 'rgba(255,226,180,0)')
        g.fillStyle = l
        g.fillRect(-215, -260, 430, 480)
      }
      if (shaded && m < 1) {
        const q = cast(40 * rise)
        const [a, b] = [cos(-0.61) * rise, sin(-0.61) * rise]
        const P = [[-40, -45], [40, -45], [40, 45], [-40, 45]].map(([x, y]): XY => [a * x - b * y, b * x + a * y])
        g.globalAlpha = 1 - m
        g.fillStyle = shade
        poly(hull([...P, ...P.map(([x, y]): XY => [x + q[0], y + q[1]])]))
        g.fill()
        g.globalAlpha = 1
      }
    }
    if (!makkah || ember > 0.01 || night > 0.02) once(4, hour, [-1e4, -1e4, 1e4, 1e4], marbleLight)
    // By day there is only the shadow, near the Kaaba.
    else if (shaded) once(4, hour, [-190, -190, 190, 190], marbleLight)

    // ——— Solid things ———

    /** A dome: rings from its foot to its point, each lit by how that part faces the sun. `H` is its height. */
    const bulb = (x: number, y: number, R: number, H: number, a: RGB, b: RGB, ribs: number, n: number, tall = 0) => {
      for (let i = 0; i <= n; i++) {
        const z = (i / n) * 0.995
        const q = R * domeAt(z, tall)
        const [out, top] = facing(z, R, H, tall)
        const [X, Y] = [x + E[0] * H * z, y + E[1] * H * z]
        const at = (f: number) => css(blend(b, a, min(1, max(0, 0.1 + 0.95 * (f * out * 0.78 + top * mix(0.45, 0.7, day))))))
        const l = g.createLinearGradient(X - up[0] * q, Y - up[1] * q, X + up[0] * q, Y + up[1] * q)
        l.addColorStop(0, at(-1))
        l.addColorStop(0.5, at(0))
        l.addColorStop(1, at(1))
        g.fillStyle = l
        disc(X, Y, q)
        g.fill()
      }
      if (ribs) ribLines(x, y, R, H, ribs, tall)
    }
    const ribLines = (x: number, y: number, R: number, H: number, n: number, tall: number) => {
      const q = Array.from({ length: 13 }, (_, j) => (j / 12) * 0.97).map((z) => [R * domeAt(z, tall), x + E[0] * H * z, y + E[1] * H * z])
      g.beginPath()
      for (let i = 0; i < n; i++) {
        const [a, b] = [cos(((i + 0.5) * TAU) / n), sin(((i + 0.5) * TAU) / n)]
        q.forEach(([r, X, Y], j) => (j ? g.lineTo(X + a * r, Y + b * r) : g.moveTo(X + a * r, Y + b * r)))
      }
      g.stroke()
    }
    const finial = (x: number, y: number, z: number) => {
      const [X, Y] = [x + E[0] * 1.6 * z, y + E[1] * 1.6 * z]
      g.strokeStyle = gold
      g.lineCap = 'round'
      g.lineWidth = 1.3 * z
      disc(x, y, 3.1 * z)
      g.stroke()
      g.lineWidth = 2 * z
      segment(x, y, X, Y)
      g.fillStyle = css(blend(c.gold, [255, 246, 214], 0.35))
      disc(X, Y, 1.7 * z)
      g.fill()
    }

    // ——— Madinah's ground and roofs ———

    const slab = soft((p - 0.44) / 0.34)
    const wide = EAST - WEST
    const alabaster = blend(c.white, SNOW, light ? 0.6 : 0.15)
    if (slab > 0)
      keep(0, [-1e4, -1e4, 1e4, 1e4], () => {
        const plain = blend(c.ground, c.pave, 0.13)
        const l = g.createLinearGradient(0, SOUTH + 110, 0, SOUTH + 230)
        l.addColorStop(0, css(plain))
        l.addColorStop(1, css(plain, 0))
        g.fillStyle = l
        g.fillRect(-300, SOUTH + 17.5, 600, 214.5)
        // The wings: a sand roof, and on it the large domes.
        for (const [a, b] of [[-300, WEST - 5], [EAST + 5, 300]]) {
          g.fillStyle = css(blend(c.sand, c.white, 0.55))
          g.fillRect(a, NORTH, b - a, HALL - 26 - NORTH)
          g.fillStyle = css(c.sand)
          g.fillRect(a, HALL - 26, b - a, 4)
        }
        for (const f of wings) {
          g.fillStyle = css(blend(c.white, c.low, 0.3))
          g.fillRect(f.x - 36, f.y - 36, 72, 72)
          if (shaded) {
            const q = cast(6)
            g.fillStyle = shade
            disc(f.x + q[0], f.y + q[1], 30)
            g.fill()
          }
          bulb(f.x, f.y, 30, 1.2, blend(c.stone, SNOW, (light ? 0.5 : 0.2) * day), blend(c.stone, c.low, 0.9), 0, 8)
          g.fillStyle = css(c.blue, 0.75)
          for (let i = 0; i < 16; i++) {
            const a = ((i + 0.5) * PI) / 8
            disc(f.x + cos(a) * 18 + E[0] * 0.96, f.y + sin(a) * 18 + E[1] * 0.96, 1.5)
            g.fill()
          }
          finial(f.x + E[0] * 1.2, f.y + E[1] * 1.2, 0.7)
        }
        for (const f of floors) {
          g.fillStyle = css(blend(c.ground, c.pave, 0.2))
          g.fillRect(f.x - 36, f.y - 31, 72, 62)
          g.fillStyle = css(c.brick, 0.85)
          for (const [a, b] of BRICKS) g.fillRect(f.x + a - 1.9, f.y + b - 1.9, 3.8, 3.8)
          g.strokeStyle = css(blend(c.ink, c.ground, 0.25), 0.8)
          g.lineWidth = 1.3
          g.strokeRect(f.x - 13, f.y - 4, 8, 8)
        }
        if (shaded) {
          // The hall's shadow, and those of the minarets, which narrow as they go.
          const q = cast(9)
          g.fillStyle = shade
          poly(hull(([[WEST, NORTH], [EAST, NORTH], [EAST, SOUTH], [WEST, SOUTH]] as XY[]).flatMap((a): XY[] => [a, [a[0] + q[0], a[1] + q[1]]])))
          g.fill()
          for (const [a, b] of [[EAST + 3, SOUTH + 4], [WEST - 3, SOUTH + 4]]) {
            const across = (half: number, z: number): XY => [a - up[1] * half + cast(z)[0], b + up[0] * half + cast(z)[1]]
            for (const [half, z0, z1] of [[8.5, 0, 22], [5.5, 22, 42]]) {
              poly([across(-half, z0), across(half, z0), across(half, z1), across(-half, z1)])
              g.fill()
            }
            poly([across(-3.5, 42), across(3.5, 42), across(0, 66)])
            g.fill()
          }
        }
        // The arcade in front: its sand roof, then its face with the arches, lamplit after sunset.
        g.fillStyle = css(c.sand)
        g.fillRect(WEST + 6, SOUTH + 3, wide - 12, 13)
        g.fillStyle = css(blend(c.sand, c.stone, 0.5))
        g.fillRect(WEST + 6, SOUTH + 14.5, wide - 12, 3)
        g.strokeStyle = css(c.gold, 0.7)
        g.lineWidth = 0.7
        g.strokeRect(WEST + 6, SOUTH + 3, wide - 12, 14.5)
        const arch = (wide - 16) / 17
        g.strokeStyle = css(blend(c.sand, c.low, 0.55), 0.7)
        g.beginPath()
        for (let i = 1; i < 17; i++) {
          g.moveTo(WEST + 8 + arch * i, SOUTH + 4)
          g.lineTo(WEST + 8 + arch * i, SOUTH + 14)
        }
        g.stroke()
        if (lit > 0.03)
          for (let i = 0; i < 17; i++) {
            const x = WEST + 8 + arch * (i + 0.5)
            const l = g.createRadialGradient(x, SOUTH + 18, 0, x, SOUTH + 18, 13)
            l.addColorStop(0, css(GLOW, 0.55 * lit))
            l.addColorStop(1, css(GLOW, 0))
            g.fillStyle = l
            g.beginPath()
            g.arc(x, SOUTH + 17.8, 13, 0, PI)
            g.fill()
          }
        // The parapet, then the white roof behind the domes and the two courts let into it.
        const box = (e: number, colour: RGB) => {
          g.fillStyle = css(colour)
          g.fillRect(WEST - e, NORTH - e, wide + 2 * e, SOUTH - NORTH + 2 * e)
        }
        box(3.5, blend(c.white, c.low, 0.18))
        g.strokeStyle = css(c.gold, 0.8)
        g.lineWidth = 0.8
        g.strokeRect(WEST - 3.5, NORTH - 3.5, wide + 7, SOUTH - NORTH + 7)
        g.setLineDash([2.4, 2.4])
        g.strokeStyle = css(blend(c.white, c.low, 0.75))
        g.lineWidth = 1.6
        g.strokeRect(WEST - 1.2, NORTH - 1.2, wide + 2.4, SOUTH - NORTH + 2.4)
        g.setLineDash([])
        box(-1.5, blend(c.white, c.low, 0.34))
        g.fillStyle = css(blend(c.white, c.low, 0.1))
        g.fillRect(WEST + 1.5, NORTH, wide - 3, HALL - NORTH)
        g.fillStyle = css(blend(c.white, c.low, 0.5))
        g.fillRect(WEST + 1.5, HALL - 1, wide - 3, 1.6)
        for (const y of COURTS) {
          g.fillStyle = css(blend(blend(c.ground, c.low, 0.55), c.ink, 0.06))
          g.fillRect(WEST + 4, y - 41, wide - 8, 82)
          g.strokeStyle = css(c.gold, 0.75)
          g.lineWidth = 0.9
          g.strokeRect(WEST + 4, y - 41, wide - 8, 82)
        }
        g.strokeStyle = css(c.white, 0.55)
        g.lineWidth = 1
        for (let y = HALL + 2; y < SOUTH; y += 18.2) segment(WEST + 2, y, EAST - 2, y)
      }, slab)
    // The umbrellas' shadows: those in a court stay in it, and the others keep off the roofs beside them.
    if (shaded && p > 0.5)
      for (const court of [true, false]) {
        g.save()
        g.beginPath()
        if (court) for (const y of COURTS) g.rect(WEST + 4.5, y - 40.5, wide - 9, 81)
        else {
          g.rect(-900, HALL - 22, 1800, 900)
          g.rect(WEST - 4, HALL - 22, wide + 8, SOUTH + 17.5 - HALL + 22)
        }
        g.clip('evenodd')
        const q = cast(8.5)
        g.fillStyle = shade
        for (const r of roofs) {
          if (r.court !== court || r.on <= 0.01) continue
          g.save()
          g.globalAlpha = r.on
          g.translate(r.x + q[0], r.y + q[1])
          g.beginPath()
          g.moveTo(...rim(0, r.size))
          for (let j = 0; j < 8; j++) hem(g, j, r.size, 0.97 - 0.3 * (1 - min(1, r.size)))
          g.fill()
          g.restore()
        }
        g.restore()
      }

    // ——— The hall's domes, coming up outwards from the Green Dome ———

    if (slab > 0) {
      const now = [...light_, lx, ly].join()
      if (now !== domed) {
        domed = now
        const z = 4 * px
        small.forEach((pic, plain) => {
          pic.width = pic.height = ceil(40 * z)
          g = brush(pic)
          g.setTransform(z, 0, 0, z, pic.width / 2, pic.height * 0.6)
          if (shaded) {
            g.strokeStyle = shade
            g.lineCap = 'round'
            g.lineWidth = 20
            segment(0, 0, ...cast(2.1))
          }
          g.fillStyle = css(blend(c.white, c.low, 0.55))
          disc(0, 0, 11.4)
          g.fill()
          g.strokeStyle = css(blend(c.low, c.shade, 0.25), 0.4)
          g.lineWidth = 0.42
          bulb(0, 0, 10, 1.05, alabaster, blend(c.low, c.shade, 0.12), plain ? 0 : 24, 14, 0.5)
          if (!plain) {
            g.fillStyle = gold
            disc(E[0] * 1.05, E[1] * 1.05 - 0.6, 1.1)
            g.fill()
          }
        })
        g = main
      }
      domes.forEach((b, i) => {
        const o = over((p - 0.6 - b.d * 0.0011) / 0.2)
        if (o <= 0) return
        const r = b.r * o * (1 + 0.1 * hear(0.04 + b.d * 0.0022, i % 16))
        g.drawImage(small[b.big ? 0 : 1], b.x - 2 * r, b.y - 2.4 * r, 4 * r, 4 * r)
      })
      // The two great domes stand on drums with windows in them.
      keep(1, [-135, -70, 70, 70], () => {
        const drum = (x: number, y: number, R: number, high: number) => {
          for (let i = 0; i < 16; i++) {
            const a = ((i + 0.5) * TAU) / 16
            const z = a + TAU / 32
            if (sin(z) < -0.1) continue
            const f = 0.5 + 0.5 * (cos(z) * up[0] + sin(z) * up[1])
            const P = (turn: number, u: number): XY => [x + cos(turn) * R + E[0] * u, y + sin(turn) * R + E[1] * u]
            g.fillStyle = g.strokeStyle = css(blend(blend(c.low, c.shade, 0.08), alabaster, 0.2 + 0.8 * f))
            g.lineWidth = 0.4
            poly([P(a, 0), P(a + TAU / 16, 0), P(a + TAU / 16, high), P(a, high)])
            g.fill()
            g.stroke()
            g.fillStyle = css(blend(blend(c.low, [50, 40, 46], 0.6), GLOW, 0.92 * lit))
            poly([P(z - 0.055, high * 0.2), P(z + 0.055, high * 0.2), P(z + 0.055, high * 0.6), P(z, high * 0.82), P(z - 0.055, high * 0.6)])
            g.fill()
          }
          poly(Array.from({ length: 16 }, (_, i): XY => [x + cos(((i + 0.5) * TAU) / 16) * R + E[0] * high, y + sin(((i + 0.5) * TAU) / 16) * R + E[1] * high]))
          g.fillStyle = css(blend(c.white, c.low, 0.15))
          g.fill()
          g.strokeStyle = css(c.gold, 0.85)
          g.lineWidth = 1
          g.stroke()
        }
        const o = over((p - 0.66) / 0.24)
        if (o > 0) {
          drum(SILVER.x, SILVER.y, SILVER.r * 1.12 * o, o)
          const [x, y] = [SILVER.x + E[0] * o, SILVER.y + E[1] * o]
          g.strokeStyle = css(blend(c.low, c.shade, 0.3), 0.5)
          g.lineWidth = 0.5
          bulb(x, y, SILVER.r * o, 2.3 * o, alabaster, blend(c.low, c.shade, 0.14), 28, 18, 0.7)
          finial(x + E[0] * 2.3 * o, y + E[1] * 2.3 * o, 0.7 * o)
        }
        g.globalAlpha = slab
        drum(0, 0, 50 * slab, 1.7 * slab)
        g.globalAlpha = 1
      })
    }

    // The umbrellas: the ribs land first, then the cloth fills them and settles. An open one at rest is a picture kept.
    const side = HALF * 2.7
    const key = light_.join()
    if (p > 0.5 && key !== stamped) {
      stamped = key
      stamp.width = stamp.height = ceil(side * px)
      const sg = brush(stamp)
      sg.setTransform(px, 0, 0, px, stamp.width / 2, stamp.height / 2)
      umbrella(sg, 1, look, 1)
    }
    for (const r of roofs) {
      if (r.on < 0.01) continue
      const seen = min(1, r.on * 2.5)
      const [x, y] = [r.x + E[0] * LIFT * r.on, r.y + E[1] * LIFT * r.on]
      g.save()
      g.globalAlpha = seen
      g.strokeStyle = css(blend(c.gold, c.dim, 0.5))
      g.lineWidth = 2
      segment(r.x, r.y, x, y)
      g.translate(x, y)
      if (r.on > 0.999 && r.open > 0.98) {
        const q = side * r.size
        g.drawImage(stamp, -q / 2, -q / 2, q, q)
      } else umbrella(g, r.size, look, soft((min(r.on, r.open) - 0.5) / 0.5))
      if (night > 0.05) glow(0, 0, 24 + 6 * r.voice, night * r.on * (0.62 + 0.3 * r.voice))
      g.globalAlpha = 1
      g.fillStyle = gold
      disc(0, 0, 2.7 * r.on)
      g.fill()
      g.restore()
    }

    // The rows: they go round, slow for the prayer and stand; each ring answers one band of the voice, the inner ones first.
    const going = (1 - 0.55 * s.live) * (1 - pray)
    const voice: number[] = []
    for (let i = 0; i < RINGS; i++) {
      spin[i] += ((dt * 0.935) / Math.sqrt(86 + i * 14.5)) * going
      voice.push(p < 0.5 ? hear(i * 0.055, min(15, i * 2 + 1)) : 0)
    }
    // One path to each shade of faintness: a stroke for every line would be 1,500 of them.
    const paths = () => Array.from({ length: 10 }, () => new Path2D())
    const [early, late] = [paths(), paths()]
    const rows: (Path2D | null)[] = Array(RINGS).fill(null)
    const logo = intro && landed < 1 ? (contour ??= traced(intro.lines)) : null
    /** The nearest way round from one bearing to another, and the least turn that lays a stroke along another. */
    const round_ = (a: number) => a - TAU * round(a / TAU)
    const along = (a: number) => a - PI * round(a / PI)
    for (let i = 0; i < (makkah ? 0 : from.length); i++) {
      const a = from[i]
      const b = into[i]
      const e = soft((p - 0.06 - (a.r / FAR) * 0.16) / 0.62)
      const th = a.a - spin[a.i]
      const vo = voice[a.i]
      const ar = a.r + 4.5 * vo * (1 - e)
      if (e <= 0 && !logo) {
        const l = (5.2 + 2.2 * pray + 2.4 * vo) / 2
        const [x, y, dx, dy] = [cos(th) * ar, sin(th) * ar, -sin(th) * l, cos(th) * l]
        const row = (rows[a.i] ??= new Path2D())
        row.moveTo(x - dx, y - dy)
        row.lineTo(x + dx, y + dy)
        continue
      }
      // Still going round while it closes in on its place.
      const f = mix(1, b.u.full, e)
      const lift = (b.z ?? (b.u.still ? 0 : LIFT)) * e
      const bx = b.u.x + (b.x - b.u.x) * f + E[0] * lift
      const by = b.u.y + (b.y - b.u.y) * f + E[1] * lift
      const pa = th + round_(atan2(by, bx) - th) * e
      const pr = mix(ar, hypot(bx, by), e)
      let [x, y] = [cos(pa) * pr, sin(pa) * pr]
      let an = pa + PI / 2 + along(b.a - (pa + PI / 2)) * e
      let l = mix(5.2, b.l * f, e) * (1 - 0.82 * sin(PI * min(1, e)))
      let seen = mix(1 - 0.55 * min(1, (a.r - 86) / 170), b.u.open < 0.6 ? 0.4 : 1, e)
      if (logo) {
        // On its way from the logo's outline, going round as it goes.
        const o = logo[i]
        if (1 - o.u > intro!.trace * 1.02) continue
        const q = soft(intro!.e * 1.4 - (0.4 * a.r) / FAR)
        const a0 = atan2(o.y, o.x)
        const turn = a0 + round_(atan2(y, x) - a0) * q - 0.55 * sin(PI * q)
        const r = mix(hypot(o.x, o.y), hypot(x, y), q)
        x = mix(o.x, cos(turn) * r, min(1, q * 6))
        y = mix(o.y, sin(turn) * r, min(1, q * 6))
        an = o.a + along(an - o.a) * q
        l = mix(1.8, l, q)
        seen = mix(0.98, seen, q)
      }
      const path = (e > 0.5 && !logo ? late : early)[min(9, floor(seen * 10))]
      path.moveTo(x - (cos(an) * l) / 2, y - (sin(an) * l) / 2)
      path.lineTo(x + (cos(an) * l) / 2, y + (sin(an) * l) / 2)
    }
    g.lineCap = 'round'
    const cloth = soft((p - 0.25) / 0.5)
    if (makkah)
      rings.forEach((r, i) => {
        const vo = voice[i]
        const lay = (path: Path2D, back: number) => {
          const l = (5.2 + 2.2 * pray + 2.4 * vo) / 2
          for (const a of r.seats) {
            const [c, n] = [cos(a.a - back), sin(a.a - back)]
            const far = a.r + 4.5 * vo
            path.moveTo(c * far + n * l, n * far - c * l)
            path.lineTo(c * far - n * l, n * far + c * l)
          }
          return path
        }
        // A ring that answers the voice is another at every frame: laid straight where it is.
        if (vo) return void (rows[i] = lay(new Path2D(), spin[i]))
        if (r.pray !== pray) Object.assign(r, { pray, path: lay(new Path2D(), 0) })
        // The strokes are turned, not the canvas: their edges come out the same as ever.
        const [cs, sn] = [cos(spin[i]), sin(spin[i])]
        const turned = new Path2D()
        turned.addPath(r.path, { a: cs, b: -sn, c: sn, d: cs, e: 0, f: 0 })
        rows[i] = turned
      })
    rows.forEach((path, i) => {
      if (!path) return
      const vo = voice[i]
      g.globalAlpha = min(1, (1 - 0.55 * min(1, (i * 14.5) / 170)) * 0.74 * (1 + 0.45 * vo))
      g.strokeStyle = css(blend(c.ink, c.gold, 0.85 * vo))
      g.lineWidth = 2.5 + 1.1 * vo
      g.stroke(path)
    })
    g.strokeStyle = css(blend(c.gold, blend(c.ink, c.rib, cloth), logo ? soft((intro!.e - 0.3) / 0.6) : 1))
    g.lineWidth = logo ? mix(mix(1.5, 2.5, landed), 1.05, cloth * landed) : mix(2.5, 1.05, cloth)
    if (p > 0.06 || logo)
      for (const set of [early, late])
        set.forEach((path, n) => {
          g.globalAlpha = ((n + 0.6) / 10) * mix(0.74, 0.9, cloth)
          g.stroke(path)
        })
    g.globalAlpha = 1

    // ——— What stands tall in the plaza: its gold lamps, then the two southern minarets, the western one with a green spire ———

    if (p > 0.7)
      keep(2, [-255, 0, 145, 185], () => {
        const o = over((p - 0.7) / 0.24)
        for (const [x, y] of LAMPS) {
          const [a, b] = [x + E[0] * 2.6 * o, y + E[1] * 2.6 * o]
          g.lineCap = 'round'
          if (shaded) {
            const q = cast(17 * o)
            g.strokeStyle = shade
            g.lineWidth = 2.6
            segment(x, y, x + q[0], y + q[1])
          }
          g.strokeStyle = css(blend(c.cream, c.low, 0.62))
          g.lineWidth = 2.2
          segment(x, y, a, b)
          g.fillStyle = gold
          disc(a, b, 3.1)
          g.fill()
          g.fillStyle = css(blend(c.gold, [255, 246, 214], 0.6))
          disc(a, b, 1.3)
          g.fill()
        }
        const high = over((p - 0.72) / 0.24)
        if (high > 0) for (const [x, y, green] of MINARETS) tower(x, y, high, green)
      })
    /** A minaret: rings of a square, an octagon or a circle stood on one another along the lean. Only the faces turned to us are drawn, each lit by how it faces the sun. */
    function tower(X: number, Y: number, o: number, green: boolean) {
      const sunny = blend(c.cream, [255, 250, 236], (light ? 0.5 : 0.2) * day)
      const { shady, band } = c
      const at = (z: number): XY => [X + E[0] * z * o, Y + E[1] * z * o]
      const tall = hypot(E[0], E[1])
      const [nx, ny] = [-E[0] / tall, -E[1] / tall]
      const pt = (n: number, r: number, z: number, i: number, turn: number): XY => {
        const q = at(z)
        const a = ((i + turn) * TAU) / n
        return [q[0] + cos(a) * r, q[1] + sin(a) * r]
      }
      const ring = (n: number, r: number, z: number, turn: number) => Array.from({ length: n }, (_, i) => pt(n, r, z, i, turn))
      const lid = (n: number, r: number, z: number, turn: number, colour: RGB) => {
        g.fillStyle = css(colour)
        poly(ring(n, r, z, turn))
        g.fill()
      }
      // One length of it: n sides, radius and height at foot and head, its two colours, and how dark it is under what overhangs it.
      const part = (n: number, r0: number, r1: number, z0: number, z1: number, a = sunny, b: RGB = shady, under = 0.3) => {
        const turn = n <= 8 ? 0.5 : 0
        for (let i = 0; i < n; i++) {
          const z = ((i + 0.5 + turn) * TAU) / n
          if (cos(z) * nx + sin(z) * ny <= -0.02) continue
          const f = 0.5 + 0.5 * (cos(z) * up[0] + sin(z) * up[1])
          const lights = ramp(0.08, 0.92, f) * mix(0.55, 1, max(day, 0.75)) + 0.06 * sin(z)
          g.fillStyle = g.strokeStyle = css(blend(b, a, min(1, max(0, lights))))
          g.lineWidth = 0.35
          poly([pt(n, r0, z0, i, turn), pt(n, r0, z0, i + 1, turn), pt(n, r1, z1, i + 1, turn), pt(n, r1, z1, i, turn)])
          g.fill()
          g.stroke()
        }
        const [A, B] = [at(z0), at(z1)]
        const l = g.createLinearGradient(B[0], B[1] + r1, A[0], A[1] + r0)
        l.addColorStop(0, `rgba(30,18,26,${under})`)
        l.addColorStop(min(0.9, 3.4 / max(1, (z1 - z0) * tall * o)), 'rgba(30,18,26,0)')
        l.addColorStop(1, lit > 0.03 ? `rgba(255,196,110,${0.42 * lit})` : 'rgba(30,18,26,0)')
        g.fillStyle = l
        poly(hull([...ring(n, r0, z0, turn), ...ring(n, r1, z1, turn)]))
        g.fill()
      }
      /** The shade thrown on a floor by what stands on it. */
      const foot = (z: number, r: number, off: number) => {
        const q = at(z)
        g.fillStyle = 'rgba(40,24,30,.25)'
        disc(q[0] - up[0] * off, q[1] - up[1] * off, r)
        g.fill()
      }
      // A balcony flares out of the shaft on its corbels, and has a floor and a rail with gold on it.
      const balcony = (r: number, R: number, z: number, next: number) => {
        part(16, r, R, z - 0.62, z, blend(sunny, band, 0.35), blend(shady, [60, 40, 40], 0.3), 0.45)
        part(16, R, R, z, z + 0.42, sunny, shady, 0)
        lid(16, R, z + 0.42, 0, blend(sunny, shady, 0.12))
        foot(z + 0.42, next * 1.18, 1.5)
        g.strokeStyle = css(c.gold, 0.95)
        g.lineWidth = 0.75
        disc(...at(z + 0.42), R)
        g.stroke()
        g.strokeStyle = css(blend(c.gold, shady, 0.45), 0.8)
        g.lineWidth = 0.4
        for (let i = 0; i < 24; i++) if (sin((i * TAU) / 24) > -0.1) segment(...pt(24, R, z, i, 0), ...pt(24, R, z + 0.42, i, 0))
      }
      // A pointed window on its southern face.
      const pane = (r: number, z: number, wide: number, high: number) => {
        const q = at(z)
        const f = (a: number, b: number): XY => [q[0] - a - nx * b, q[1] + r - ny * b]
        for (const [e, colour] of [[1.35, blend(sunny, c.gold, 0.5)], [1, blend(blend(shady, [40, 28, 34], 0.55), GLOW, 0.92 * lit)]] as [number, RGB][]) {
          const [a, b] = [wide * e, (high * e * tall) / 8.8]
          g.fillStyle = css(colour)
          poly([f(-a, -b), f(-a, b * 0.35), f(-a * 0.6, b * 0.85), f(0, b * 1.2), f(a * 0.6, b * 0.85), f(a, b * 0.35), f(a, -b)])
          g.fill()
        }
      }
      part(4, 14.6, 14.2, -2.4, -1.8, blend(sunny, band, 0.4), shady, 0)
      part(4, 13, 12.4, -1.8, 5.2)
      pane(9, 1.9, 1.7, 3.6)
      pane(8.9, 4, 1.5, 2.6)
      part(4, 12.4, 14.4, 5.2, 5.6, sunny, shady, 0.4)
      part(4, 14.4, 14.4, 5.6, 6)
      lid(4, 14.4, 6, 0.5, blend(sunny, shady, 0.14))
      foot(6, 9.4, 2)
      g.strokeStyle = css(c.gold, 0.95)
      g.lineWidth = 0.8
      poly(ring(4, 14.4, 6, 0.5))
      g.stroke()
      for (let i = 0; i < 9; i++) part(8, 8.3 - i * 0.06, 8.24 - i * 0.06, 6 + i * 0.36, 6.36 + i * 0.36, i % 2 ? blend(sunny, band, 0.8) : sunny, i % 2 ? blend(shady, band, 0.3) : shady, i === 8 ? 0.4 : 0)
      pane(7.7, 7.2, 1.2, 2.3)
      balcony(7.8, 11, 9.8, 6.2)
      part(20, 6.1, 5.7, 10.22, 12.6)
      pane(5.9, 11.1, 0.95, 2)
      balcony(5.7, 8.4, 13.2, 4.2)
      if (green) {
        part(20, 4.2, 4, 13.62, 14.8)
        part(20, 4, 5.2, 14.8, 15)
        part(24, 5.2, 0.25, 15, 19.4, c.leaf, c.leafDim, 0)
      } else {
        g.lineWidth = 1.2
        for (let i = 0; i < 8; i++) {
          g.strokeStyle = css(i < 4 ? sunny : shady)
          segment(...pt(8, 3.7, 13.62, i, 0.5), ...pt(8, 3.7, 15, i, 0.5))
        }
        part(20, 3.6, 5, 15, 15.25, sunny, shady, 0.2)
        const R = [4.4, 4.9, 4.7, 3.9, 2.6, 1.3, 0.5, 0.2]
        for (let i = 1; i < R.length; i++) part(20, R[i - 1], R[i], 15.25 + (i - 1) * 0.38, 15.25 + i * 0.38, sunny, shady, 0)
      }
      finial(...at(green ? 19.4 : 17.9), 0.85)
    }
    if (night > 0.05 && p > 0.72) {
      const o = min(1, over((p - 0.72) / 0.24))
      for (const [x, y] of LAMPS) glow(x + E[0] * 2.6 * o, y + E[1] * 2.6 * o, 20, 0.8 * night * o)
      for (const [x, y] of MINARETS) for (const z of [6.3, 10.4, 13.8]) glow(x + E[0] * z * o, y + E[1] * z * o, 20, 0.17 * night * o)
    }

    // ——— Makkah's own things, which withdraw first: the Hijr with its three lamps, the golden spout above it, and Maqam Ibrahim before the door ———

    const kaaba = () => {
      g.save()
      g.scale(rise, rise)
      const an = mix(-0.61, 0, m)
      g.rotate(an)
      const marble = css(c.marble)
      if (away > 0) {
        g.globalAlpha = away
        const y = -52 + 8 * (1 - away)
        const wall = (colour: string, wide: number) => {
          g.strokeStyle = colour
          g.lineWidth = wide
          g.lineCap = 'butt'
          g.beginPath()
          g.ellipse(0, y, 33, 27, 0, PI * 1.04, PI * 1.96)
          g.stroke()
        }
        wall(marble, 5)
        wall(css(c.gold, 0.7), 0.7)
        g.fillStyle = gold
        for (const a of [1.1, 1.5, 1.9]) {
          disc(cos(a * PI) * 33, y + sin(a * PI) * 27, 1.9)
          g.fill()
        }
        g.fillStyle = css(c.ground)
        disc(113, 14, 9.5)
        g.fill()
        const l = g.createRadialGradient(112, 12, 0, 113, 14, 5.5)
        l.addColorStop(0, '#fff0c0')
        l.addColorStop(1, gold)
        g.fillStyle = l
        disc(113, 14, 5.2)
        g.fill()
        g.strokeStyle = css(c.gold, 0.6)
        g.lineWidth = 0.8
        disc(113, 14, 7.4)
        g.stroke()
        g.globalAlpha = 1
      }

      // The Kaaba becomes the dome: one shape, whose corners round and whose black turns green.
      const [ca, sa] = [cos(-an), sin(-an)]
      const own = ([x, y]: number[]): XY => [ca * x - sa * y, sa * x + ca * y]
      const sunward = own(up)
      const [vx, vy] = own(v).map((x) => x * (1 - 0.5 * m))
      /** The dome's radius and height, the height of the drum under it, and one unit of height in its own turned space. */
      const [RD, DH, DR] = [46, 5.3, 1.7]
      const [ex, ey] = own(E)
      const hw = mix(40, RD, m)
      const hh = mix(45, RD, m)
      const box = (o: number, x: number, y: number, q = 0) => {
        g.beginPath()
        g.roundRect(-hw * o + x + q, -hh * o + y + q, 2 * (hw * o - q), 2 * (hh * o - q), max(0, min(mix(2, RD, m), hw - q)))
      }
      keep(3, [-95, -95, 95, 95], () => {
        // Kept as a picture this is Madinah's, where the turn above is nothing.
        if (m > 0 && shaded) {
          g.globalAlpha = m
          g.strokeStyle = shade
          g.lineCap = 'round'
          g.lineWidth = 92
          segment(0, 0, -sunward[0] * 11 * long, -sunward[1] * 11 * long)
        }
        if (m < 1) {
          g.globalAlpha = 1 - m
          g.fillStyle = marble
          box(1.055, 0, 0)
          g.fill()
        }
        g.globalAlpha = 1
        const n = m > 0 ? 34 : 12
        for (let i = 0; i <= n; i++) {
          const z = i / n
          const belt = z > 0.55 && z < 0.7
          const black = blend([6, 6, 7], [22, 20, 19], z * day)
          const t = z * 0.995
          const o = mix(1, domeAt(t, 1), m)
          if (m > 0) {
            const [out, top] = facing(t, RD, DH, 1)
            const at = (f: number) => css(blend(belt ? blend(c.gold, black, m) : black, blend(c.domeDim, c.dome, min(1, max(0, 0.08 + 0.95 * (f * out * 0.78 + top * mix(0.45, 0.7, day))))), m))
            const [X, Y, q] = [ex * (DR + DH * t), ey * (DR + DH * t), hw * o]
            const l = g.createLinearGradient(X - sunward[0] * q, Y - sunward[1] * q, X + sunward[0] * q, Y + sunward[1] * q)
            l.addColorStop(0, at(-1))
            l.addColorStop(0.5, at(0))
            l.addColorStop(1, at(1))
            g.fillStyle = l
          } else g.fillStyle = belt ? gold : css(black)
          box(o, mix(vx * z, ex * (DR + DH * t), m), mix(vy * z, ey * (DR + DH * t), m))
          g.fill()
        }
      })
      if (m > 0.55) {
        g.globalAlpha = soft((m - 0.55) / 0.45)
        g.strokeStyle = `rgba(255,255,255,${0.16 + 0.3 * (p > 0.5 ? hear(0, 4) : 0)})`
        g.lineWidth = 0.7
        ribLines(E[0] * DR, E[1] * DR, RD, DH, 36, 1)
        g.globalAlpha = 1
      }
      g.translate(mix(vx, ex * (DR + DH), m), mix(vy, ey * (DR + DH), m))
      if (m < 1) {
        g.globalAlpha = 1 - m
        g.fillStyle = css(blend([12, 12, 14], [27, 25, 24], day))
        box(mix(1, 0.06, m), 0, 0)
        g.fill()
        g.strokeStyle = css(blend([60, 58, 60], [58, 54, 50], day))
        g.lineWidth = 1
        box(1, 0, 0, 1)
        g.stroke()
        g.fillStyle = gold
        g.fillRect(-2.2, -hh - 7, 4.4, 13)
        // The Black Stone: dark, in its thick oval frame of silver, low in the eastern corner.
        const [x, y] = [hw - vx * 0.55 + 0.6, hh - vy * 0.55 + 0.6]
        const silver = (a: RGB, b: RGB) => css(blend(a, b, max(day, 0.45)))
        const l = g.createLinearGradient(x - 5, y - 5, x + 5, y + 5)
        l.addColorStop(0, silver([120, 126, 138], [250, 251, 253]))
        l.addColorStop(0.5, silver([84, 90, 102], [176, 182, 192]))
        l.addColorStop(1, silver([110, 116, 128], [232, 235, 240]))
        const oval = (a: number, b: number, from = 0, to = TAU) => {
          g.beginPath()
          g.ellipse(x, y, a, b, -PI / 4, from, to)
        }
        g.fillStyle = l
        g.strokeStyle = 'rgba(40,42,50,.55)'
        g.lineWidth = 0.5
        oval(6.6, 5.2)
        g.fill()
        g.stroke()
        g.fillStyle = '#0d0b0c'
        oval(3.7, 2.7)
        g.fill()
        g.strokeStyle = 'rgba(255,255,255,.7)'
        oval(5.2, 3.9, PI * 0.95, PI * 1.6)
        g.stroke()
        // The belt's gold closes into the finial.
        const [a, b] = [mix(32, 2, m), mix(37, 2, m)]
        g.globalAlpha = 1
        g.strokeStyle = gold
        g.lineWidth = 1.6
        g.beginPath()
        g.roundRect(-a, -b, 2 * a, 2 * b, mix(1.5, a, m))
        g.stroke()
      }
      if (m > 0.6) finial(0, 0, 1.35 * soft((m - 0.6) / 0.4))
      g.restore()
    }
    once(5, `${hour},${lx},${ly}`, [-120, -130, 145, 120], kaaba)

    // On a wide page the mosque ends before the page does: its sides fade out.
    const half = 300 * k
    if (slab > 0 && (midX > half || s.w - midX > half)) {
      g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
      const l = g.createLinearGradient(midX - half, 0, midX + half, 0)
      for (const [at, a] of [[0, 1 - slab], [0.16, 1], [0.84, 1], [1, 1 - slab]]) l.addColorStop(at, `rgba(0,0,0,${a})`)
      g.globalCompositeOperation = 'destination-in'
      g.fillStyle = l
      g.fillRect(0, 0, s.w, s.h)
      g.globalCompositeOperation = 'source-over'
    }
    page = { top: css(c.top), ground: css(c.ground) }
    return page
  }
}
