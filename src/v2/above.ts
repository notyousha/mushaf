import { FIVE, prayerTimes, saudiNow } from './haramain'
import { mix } from './spring'

/**
 * "Above" (the owner's pick, 30 December 2026): the two mosques drawn from straight above. The rows round the Kaaba
 * become the ribs and hems of the Madinah umbrellas, the Kaaba itself the Green Dome, under the real sun, answering
 * the reciter. North is up. Lengths are in pixels of a 402 px wide phone, from the middle.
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
  roof: [[70, 70, 84], [220, 186, 186], [206, 204, 200]],
  pearl: [[126, 126, 140], [255, 222, 204], [246, 244, 238]],
  low: [[48, 50, 66], [128, 98, 134], [130, 129, 134]],
  rib: [[150, 128, 92], [240, 190, 140], [150, 118, 68]],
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
  roof: [[240, 241, 247], [255, 241, 235], [255, 255, 253]],
  pearl: [[246, 246, 251], [255, 236, 224], [255, 254, 250]],
  low: [[170, 175, 196], [198, 160, 170], [196, 190, 180]],
  rib: [[160, 134, 92], [186, 134, 98], [182, 152, 98]],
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

const GRID = 88
const HALF = 37
/** How far a folded umbrella still stands open. */
const SHUT = 0.24
type Umbrella = { x: number; y: number; d: number; n: number; open: number; speed: number; on: number; voice: number; size: number; full: number }
type End = { x: number; y: number; a: number; l: number; u: Umbrella }
type Seat = { r: number; a: number; i: number }

const EMBER: RGB = [224, 138, 90]
const GREEN: [RGB, RGB] = [[20, 78, 56], [30, 104, 74]]

/** The convex outline of some points. */
function hull(points: [number, number][]) {
  const P = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (Q: [number, number][]) => {
    const h: [number, number][] = []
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

const rim = (k: number, o: number): [number, number] => {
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
}

/** How wide the drawing is against its 402 px: no larger than this on a wide page. */
export const scaleOf = (w: number) => min(1.1, w / 402)

/** Draws on `cv`; each call gives back the colours of the page behind it. */
export function above(cv: HTMLCanvasElement) {
  // Chromium's `willReadFrequently` draws on the processor: 1,500 short strokes a frame are light work there and very heavy for a weak
  // graphics chip (1 frame a second against 61, measured 31 December 2026). WebKit is left to its own way.
  const g = cv.getContext('2d', { willReadFrequently: !/Apple/.test(navigator.vendor) })!

  const roofs: Umbrella[] = []
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++)
      if (i || j) roofs.push({ x: i * GRID + Math.sign(i) * 18, y: j * GRID + Math.sign(j) * 18, d: hypot(i, j), n: ((i * 7 + j * 13 + 40) % 10) / 10, open: SHUT, speed: 0, on: 0, voice: 0, size: 0, full: 1 })
  const domes: { x: number; y: number; r: number }[] = []
  for (let k = 0; k < 4; k++)
    for (const [x, y, r] of [[50.5, 50.5, 11.5], [56, 18, 8.2], [56, -18, 8.2]]) {
      const [c, s] = [round(cos((k * PI) / 2)), round(sin((k * PI) / 2))]
      domes.push({ x: c * x - s * y, y: s * x + c * y, r })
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
  const last = seats[seats.length - 1]
  const RINGS = last.i + 1
  const FAR = last.r
  const from = sorted(seats, (s) => s.r, (s) => s.a)
  const into = sorted(ends, (e) => hypot(e.x, e.y), (e) => (atan2(e.y, e.x) + TAU) % TAU)
  const spin = new Float64Array(RINGS)

  const poly = (P: [number, number][]) => {
    g.beginPath()
    P.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)))
    g.closePath()
  }
  const disc = (x: number, y: number, r: number) => {
    g.beginPath()
    g.arc(x, y, max(0, r), 0, TAU)
  }

  const stamp = document.createElement('canvas')
  const sg = stamp.getContext('2d')!
  const lamp = document.createElement('canvas')
  lamp.width = lamp.height = 128
  {
    const q = lamp.getContext('2d')!
    const l = q.createRadialGradient(64, 64, 0, 64, 64, 64)
    l.addColorStop(0, 'rgba(255,214,140,1)')
    l.addColorStop(0.25, 'rgba(255,196,110,.38)')
    l.addColorStop(1, 'rgba(255,180,90,0)')
    q.fillStyle = l
    q.fillRect(0, 0, 128, 128)
  }
  let stamped = ''
  let then: number | null = null
  let lean: [number, number] = [0, 0]
  let turnedAt = -9
  let wasOpen = false

  return (s: Moment): { top: string; ground: string } => {
    const { p, t, still, light, pray, hear } = s
    const [w, h] = [round(s.w * s.dpr), round(s.h * s.dpr)]
    if (cv.width !== w || cv.height !== h) {
      cv.width = w
      cv.height = h
    }
    g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
    g.globalAlpha = 1
    g.clearRect(0, 0, s.w, s.h)
    const dt = then === null ? 0 : min(0.05, max(0, t - then))
    then = t
    const k = s.mid?.k ?? scaleOf(s.w)
    const { x: midX, y: midY } = s.mid ?? { x: s.w / 2, y: 246 * k }
    g.translate(midX, midY)
    g.scale(k, k)

    // The light
    const { el } = s.sun
    const { c, dusk, day: bright } = lightAt(el, light)
    const az = s.sun.az * RAD
    const day = ramp(-8, 2.5, el)
    const warm = ramp(-9, 1, el) * (1 - ramp(7, 26, el))
    const night = 1 - day
    const up = [sin(az), -cos(az)]
    const long = min(1 / tan(max(el, 1) * RAD), 2.5)
    const dark = 0.23 * ramp(0, 3.2, el)
    const ember = dusk * ramp(-7, 1, el)
    const look: Look = { c, side: mix(mix(0.3, 0.8, ember), 0.95, bright), from: atan2(up[1], up[0]) }
    const shade = css(c.shade, dark * (1 + 0.9 * dusk) * (light ? 1 : 2.2))

    // The phone's tilt leans everything that stands up; at rest it leans a little, so that the belt is seen.
    const ease = still ? 1 : min(1, dt * 7)
    lean = [lean[0] + (s.tilt[0] - lean[0]) * ease, lean[1] + (s.tilt[1] - lean[1]) * ease]
    const v = [-1.6 + lean[0] * 8, -6.5 + lean[1] * 8]
    const m = soft((p - 0.18) / 0.56)
    const away = 1 - soft((p - 0.02) / 0.3)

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

    // The umbrellas open from the dome outwards and fold the same way, at any hour. While folded, a finger opens those near it.
    const want = s.open && p > 0.6
    if (wasOpen !== want) {
      wasOpen = want
      turnedAt = t
    }
    const finger = [(s.touch.x - midX) / k, (s.touch.y - midY) / k]
    for (const r of roofs) {
      const waits = !still && t - turnedAt < (want ? 0.35 : 0.1) + r.d * 0.34 + r.n * 0.25
      const near = s.touch.on * (1 - ramp(40, 95, hypot(r.x - finger[0], r.y - finger[1])))
      const aim = want !== waits ? 1 : max(SHUT, near)
      if (still) r.open = aim
      else {
        const q = aim > r.open ? 2.7 : 3.2
        r.speed += ((aim - r.open) * q * q - 1.62 * q * r.speed) * dt
        r.open = max(0.2, r.open + r.speed * dt)
      }
      const on = soft((p - 0.55 - r.d * 0.045) / 0.31)
      r.on = on
      r.voice = p > 0.5 ? hear(0.03 + r.d * 0.11, floor(r.n * 15)) : 0
      r.full = r.open * (1 + 0.055 * r.voice)
      r.size = over(on) * on ** 0.3 * (0.15 + 0.85 * on) * r.full
    }

    // Shadows, all falling away from the sun
    if (dark > 0.004) {
      const cast = (z: number) => [-up[0] * z * long, -up[1] * z * long]
      g.fillStyle = shade
      for (const r of roofs) {
        if (r.on <= 0.01) continue
        const q = cast(8.5)
        g.globalAlpha = r.on
        g.save()
        g.translate(r.x + q[0], r.y + q[1])
        g.beginPath()
        g.moveTo(...rim(0, r.size))
        for (let j = 0; j < 8; j++) hem(g, j, r.size, 0.97 - 0.3 * (1 - min(1, r.size)))
        g.fill()
        g.restore()
      }
      if (m < 1) {
        const q = cast(40)
        const [a, b] = [cos(-0.61), sin(-0.61)]
        const P = [[-40, -45], [40, -45], [40, 45], [-40, 45]].map(([x, y]): [number, number] => [a * x - b * y, b * x + a * y])
        g.globalAlpha = 1 - m
        poly(hull([...P, ...P.map(([x, y]): [number, number] => [x + q[0], y + q[1]])]))
        g.fill()
      }
      g.globalAlpha = 1
    }

    // The roof the dome stands on, with its small domes, coming up one after another
    const slab = soft((p - 0.44) / 0.34)
    if (slab > 0) {
      const q = 67 * (0.72 + 0.28 * slab)
      g.globalAlpha = slab
      if (dark > 0.004) {
        g.fillStyle = shade
        g.beginPath()
        g.roundRect(-q - up[0] * 5 * long, -q - up[1] * 5 * long, 2 * q, 2 * q, 5)
        g.fill()
      }
      g.fillStyle = css(blend(c.ground, [255, 255, 255], 0.1 + 0.28 * day))
      g.strokeStyle = css(c.gold, 0.45)
      g.lineWidth = 0.8
      g.beginPath()
      g.roundRect(-q, -q, 2 * q, 2 * q, 5)
      g.fill()
      g.stroke()
      poly(Array.from({ length: 16 }, (_, i): [number, number] => [cos(((i + 0.5) * PI) / 8) * 51 * slab, sin(((i + 0.5) * PI) / 8) * 51 * slab]))
      g.fillStyle = css(c.roof)
      g.fill()
      g.strokeStyle = css(c.gold, 0.9)
      g.lineWidth = 1
      g.stroke()
      domes.forEach((b, i) => {
        const o = over((p - 0.6 - (i % 3) * 0.03 - floor(i / 3) * 0.016) / 0.22)
        if (o <= 0) return
        const r = b.r * o * (1 + (p > 0.5 ? 0.05 * hear(0.02, i % 16) : 0))
        if (dark > 0.004) {
          g.strokeStyle = shade
          g.lineCap = 'round'
          g.lineWidth = 2 * r
          g.beginPath()
          g.moveTo(b.x, b.y)
          g.lineTo(b.x - up[0] * 3.4 * long, b.y - up[1] * 3.4 * long)
          g.stroke()
        }
        g.fillStyle = css(blend(c.low, c.pearl, 0.55))
        disc(b.x, b.y, r * 1.16)
        g.fill()
        const l = g.createRadialGradient(b.x + up[0] * r * 0.5, b.y + up[1] * r * 0.5, 0, b.x, b.y, r * 1.12)
        l.addColorStop(0, css(c.pearl))
        l.addColorStop(0.5, css(blend(c.pearl, c.low, 0.3)))
        l.addColorStop(1, css(c.low))
        g.fillStyle = l
        disc(b.x, b.y, r)
        g.fill()
        g.strokeStyle = css(blend(c.low, [60, 50, 50], 0.35), 0.5)
        g.lineWidth = 0.5
        g.beginPath()
        for (let n = 0; n < 16; n++) {
          const [x, y] = [cos((n * PI) / 8) * r, sin((n * PI) / 8) * r]
          g.moveTo(b.x + x * 0.24, b.y + y * 0.24)
          g.lineTo(b.x + x * 0.97, b.y + y * 0.97)
        }
        g.stroke()
        g.fillStyle = css(c.gold)
        disc(b.x, b.y, r * 0.15 + 0.3)
        g.fill()
      })
      g.globalAlpha = 1
    }

    // The umbrellas: the ribs land first, then the cloth fills them and settles. An open one at rest is a picture kept.
    const px = s.dpr * k
    const side = HALF * 2.7
    const key = [light, round(el * 2), round(s.sun.az / 3), px].join()
    if (p > 0.5 && key !== stamped) {
      stamped = key
      stamp.width = stamp.height = ceil(side * px)
      sg.setTransform(px, 0, 0, px, stamp.width / 2, stamp.height / 2)
      umbrella(sg, 1, look, 1)
    }
    for (const r of roofs) {
      if (r.on < 0.01) continue
      g.save()
      g.translate(r.x + v[0] * 0.55 * r.on, r.y + v[1] * 0.55 * r.on)
      g.globalAlpha = min(1, r.on * 2.5)
      if (r.on > 0.999 && r.open > 0.98) {
        const q = side * r.size
        g.drawImage(stamp, -q / 2, -q / 2, q, q)
      } else umbrella(g, r.size, look, soft((min(r.on, r.open) - 0.5) / 0.5))
      if (night > 0.05) {
        const q = 24 + 6 * r.voice
        g.globalAlpha = night * r.on * (0.62 + 0.3 * r.voice)
        // Light added to a light ground is only white.
        if (!light) g.globalCompositeOperation = 'lighter'
        g.drawImage(lamp, -q, -q, 2 * q, 2 * q)
        g.globalCompositeOperation = 'source-over'
      }
      g.globalAlpha = 1
      g.fillStyle = css(c.gold)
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
    for (let i = 0; i < from.length; i++) {
      const a = from[i]
      const b = into[i]
      const e = soft((p - 0.06 - (a.r / FAR) * 0.16) / 0.62)
      const th = a.a - spin[a.i]
      const vo = voice[a.i]
      const ar = a.r + 4.5 * vo * (1 - e)
      if (e <= 0) {
        const l = (5.2 + 2.2 * pray + 2.4 * vo) / 2
        const [x, y, dx, dy] = [cos(th) * ar, sin(th) * ar, -sin(th) * l, cos(th) * l]
        const row = (rows[a.i] ??= new Path2D())
        row.moveTo(x - dx, y - dy)
        row.lineTo(x + dx, y + dy)
        continue
      }
      // Still going round while it closes in on its place.
      const f = mix(1, b.u.full, e)
      const bx = b.u.x + (b.x - b.u.x) * f + v[0] * 0.55 * e
      const by = b.u.y + (b.y - b.u.y) * f + v[1] * 0.55 * e
      let da = (atan2(by, bx) - th) % TAU
      if (da > PI) da -= TAU
      if (da < -PI) da += TAU
      const pa = th + da * e
      const pr = mix(ar, hypot(bx, by), e)
      const [x, y] = [cos(pa) * pr, sin(pa) * pr]
      let turn = (b.a - (pa + PI / 2)) % PI
      if (turn > PI / 2) turn -= PI
      if (turn < -PI / 2) turn += PI
      const an = pa + PI / 2 + turn * e
      const l = (mix(5.2, b.l * f, e) * (1 - 0.82 * sin(PI * min(1, e)))) / 2
      const seen = mix(1 - 0.55 * min(1, (a.r - 86) / 170), b.u.open < 0.6 ? 0.4 : 1, e)
      const path = (e > 0.5 ? late : early)[min(9, floor(seen * 10))]
      path.moveTo(x - cos(an) * l, y - sin(an) * l)
      path.lineTo(x + cos(an) * l, y + sin(an) * l)
    }
    g.lineCap = 'round'
    const cloth = soft((p - 0.25) / 0.5)
    rows.forEach((path, i) => {
      if (!path) return
      const vo = voice[i]
      g.globalAlpha = min(1, (1 - 0.55 * min(1, (i * 14.5) / 170)) * 0.74 * (1 + 0.45 * vo))
      g.strokeStyle = css(blend(c.ink, c.gold, 0.85 * vo))
      g.lineWidth = 2.5 + 1.1 * vo
      g.stroke(path)
    })
    g.strokeStyle = css(blend(c.ink, c.rib, cloth))
    g.lineWidth = mix(2.5, 1.05, cloth)
    if (p > 0.06)
      for (const set of [early, late])
        set.forEach((path, n) => {
          g.globalAlpha = ((n + 0.6) / 10) * mix(0.74, 0.9, cloth)
          g.stroke(path)
        })
    g.globalAlpha = 1

    // Makkah's own things, which withdraw first: the Hijr with its three lamps, the golden spout above it, and Maqam Ibrahim before the door
    g.save()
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
      g.fillStyle = css(c.gold)
      for (const a of [1.1, 1.5, 1.9]) {
        disc(cos(a * PI) * 33, y + sin(a * PI) * 27, 1.9)
        g.fill()
      }
      g.fillStyle = css(c.ground)
      disc(113, 14, 9.5)
      g.fill()
      const l = g.createRadialGradient(112, 12, 0, 113, 14, 5.5)
      l.addColorStop(0, '#fff0c0')
      l.addColorStop(1, css(c.gold))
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
    const own = (x: number, y: number) => [ca * x - sa * y, sa * x + ca * y]
    const sunward = own(up[0], up[1])
    const [vx, vy] = own(v[0], v[1]).map((x) => x * (1 - 0.5 * m))
    const hw = mix(40, 46, m)
    const hh = mix(45, 46, m)
    const box = (o: number, x: number, y: number, q = 0) => {
      g.beginPath()
      g.roundRect(-hw * o + x + q, -hh * o + y + q, 2 * (hw * o - q), 2 * (hh * o - q), max(0, min(mix(2, 46, m), hw - q)))
    }
    if (m > 0 && dark > 0.004) {
      g.globalAlpha = m
      g.strokeStyle = shade
      g.lineCap = 'round'
      g.lineWidth = 92
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(-sunward[0] * 11 * long, -sunward[1] * 11 * long)
      g.stroke()
    }
    if (m < 1) {
      g.globalAlpha = 1 - m
      g.fillStyle = marble
      box(1.055, 0, 0)
      g.fill()
    }
    g.globalAlpha = 1
    for (let i = 0; i <= 12; i++) {
      const z = i / 12
      g.fillStyle = css(i === 7 || i === 8 ? blend(c.gold, [24, 80, 58], m) : blend(blend([6, 6, 7], [22, 20, 19], z * day), [18, 70, 50], m))
      box(1, vx * z, vy * z)
      g.fill()
    }
    g.translate(vx, vy)
    g.fillStyle = css(blend(blend([12, 12, 14], [27, 25, 24], day), blend(GREEN[0], GREEN[1], day), m))
    box(1, 0, 0)
    g.fill()
    if (m < 1) {
      g.globalAlpha = 1 - m
      g.strokeStyle = css(blend([60, 58, 60], [58, 54, 50], day))
      g.lineWidth = 1
      box(1, 0, 0, 1)
      g.stroke()
      g.fillStyle = css(c.gold)
      g.fillRect(-2.2, -hh - 7, 4.4, 13)
      g.fillStyle = '#d9dde2'
      g.beginPath()
      g.ellipse(hw - 1, hh - 1, 3.4, 2.4, -PI / 4, 0, TAU)
      g.fill()
      g.globalAlpha = 1
    }
    if (m > 0) {
      const l = g.createRadialGradient(sunward[0] * 20 * day, sunward[1] * 20 * day, 2, 0, 0, 50)
      l.addColorStop(0, `rgba(${warm > 0.4 ? '255,226,180' : '255,255,255'},${mix(0.16, 0.34, day) * m})`)
      l.addColorStop(1, `rgba(0,0,0,${0.3 * m})`)
      g.fillStyle = l
      box(1, 0, 0)
      g.fill()
      g.strokeStyle = `rgba(255,255,255,${(0.17 + (p > 0.5 ? 0.25 * hear(0, 4) : 0)) * soft((m - 0.45) / 0.55)})`
      g.lineWidth = 0.8
      g.beginPath()
      const r = mix(11, 45, soft((m - 0.4) / 0.6))
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU
        g.moveTo(cos(a) * 10, sin(a) * 10)
        g.lineTo(cos(a) * r, sin(a) * r)
      }
      g.stroke()
    }
    // The belt's gold closes into the finial.
    const [bw, bh] = [mix(32, 6.5, m), mix(37, 6.5, m)]
    g.strokeStyle = css(c.gold)
    g.lineWidth = mix(1.6, 2.1, m)
    g.beginPath()
    g.roundRect(-bw, -bh, 2 * bw, 2 * bh, mix(1.5, bw, m))
    g.stroke()
    g.globalAlpha = m
    g.fillStyle = css(c.gold)
    disc(0, 0, 3)
    g.fill()
    g.restore()
    g.globalAlpha = 1
    return { top: css(c.top), ground: css(c.ground) }
  }
}
