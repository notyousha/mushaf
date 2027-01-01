import { blend, css, type lightAt } from './above'
import { clamp, mix } from './spring'

/**
 * A surah as a drawing (Listen, 30 December 2026). One petal is one ayah, as wide as that ayah is long in this
 * reciter's recording; it runs from the top, leftwards, ring after ring. Lengths are in a drawing 252 across.
 */

const { PI, sin, cos, min, max, hypot, atan2, floor, round, ceil, sqrt, abs } = Math
const TAU = PI * 2
/** Where the outermost petals stand. */
export const RMAX = 126

type Petal = { a0: number; a1: number; r: number; h: number; ring: number; on: number }
export type Rose = { petals: Petal[]; rings: number }
/** The plain middle, where the name is written. */
export const coreOf = (rose: Rose) => (rose.rings === 1 ? 44 : 36)

/**
 * How long each ayah is. From this recording's own times where it has them; the last one ends with the file (`seconds`,
 * 0 until known). An ayah without a time, or a recording with none, goes by its words.
 */
export function lengthsOf(texts: string[], verses: [number, number[]][] | null, seconds: number): number[] {
  const words = texts.map((x) => x.split(' ').length)
  const at = new Map(verses?.map(([n, starts]) => [n, starts[0]]))
  const timed = texts.map((_, i) => {
    const [a, b] = [at.get(i + 1), at.get(i + 2) ?? (i === texts.length - 1 && seconds ? seconds * 1000 : undefined)]
    return a !== undefined && b !== undefined && b > a ? b - a : 0
  })
  const pace = timed.flatMap((d, i) => (d ? [d / words[i]] : [])).sort((a, b) => a - b)
  const usual = pace[floor(pace.length / 2)] ?? 1
  return timed.map((d, i) => d || usual * words[i])
}

export function roseOf(long: number[]): Rose {
  const n = long.length
  const rings = n <= 7 ? 1 : clamp(round(sqrt(n / 4.2)), 2, 8)
  // A very short ayah still gets a petal that can be seen and touched.
  const least = (long.reduce((a, b) => a + b, 0) / n) * 0.12
  const d = long.map((x) => max(x, least))
  const all = d.reduce((a, b) => a + b, 0)
  const r0 = rings === 1 ? 50 : 42
  const step = (RMAX - r0) / (rings + 0.35)
  const R = Array.from({ length: rings }, (_, k) => r0 + k * step)
  const round_ = R.reduce((a, r) => a + r + step / 2, 0)
  const petals: Petal[] = []
  let [i, used, share] = [0, 0, 0]
  for (let k = 0; k < rings; k++) {
    share += ((R[k] + step / 2) / round_) * all
    const [from, start] = [i, used]
    while (i < n && (k === rings - 1 || i === from || used + d[i] / 2 < share) && n - i > rings - 1 - k) used += d[i++]
    let at = 0
    for (let j = from; j < i; j++) {
      const a0 = (at / (used - start)) * TAU
      at += d[j]
      const a1 = (at / (used - start)) * TAU
      const w = (a1 - a0) * R[k]
      petals.push({ a0, a1, r: R[k], h: rings === 1 ? min(74, w * 0.5 + 14) : min(step * 1.45, w * 0.62 + step * 0.42), ring: k, on: 1 })
    }
  }
  return { petals, rings }
}

/** From one surah to another: each new petal grows out of the one nearest to its place in the old. */
export function between(A: Rose, B: Rose, p: number): Rose {
  if (p >= 1) return B
  const [a, b] = [A.petals, B.petals]
  const n = max(a.length, b.length)
  const pick = (L: Petal[], i: number) => floor((i * L.length) / n)
  const own = (L: Petal[], i: number) => (i && pick(L, i) === pick(L, i - 1) ? 0 : 1)
  const petals = Array.from({ length: n }, (_, i) => {
    const [x, y] = [a[pick(a, i)], b[pick(b, i)]]
    const u = clamp(p * 1.45 - (0.45 * i) / n, 0, 1)
    const e = u * u * u * (u * (u * 6 - 15) + 10)
    return { a0: mix(x.a0, y.a0, e), a1: mix(x.a1, y.a1, e), r: mix(x.r, y.r, e), h: mix(x.h, y.h, e) * (1 - 0.55 * sin(PI * e)), ring: y.ring, on: mix(own(a, i), own(b, i), e) }
  })
  return { petals, rings: B.rings }
}

/** The petal under a point of the drawing, or -1. */
/** The petal reached once `part` of the whole has been heard, and how far through it; past the last one when all has. */
export function reached({ petals }: Rose, part: number): [number, number] {
  const wide = petals.map((q) => (q.a1 - q.a0) * q.r)
  let left = clamp(part, 0, 1) * wide.reduce((a, b) => a + b, 0)
  for (let i = 0; i < petals.length; i++) {
    if (left < wide[i] - 1e-6) return [i, left / wide[i]]
    left -= wide[i]
  }
  return [petals.length, 0]
}

export function petalAt({ petals }: Rose, x: number, y: number): number {
  const r = hypot(x, y)
  const a = (((-PI / 2 - atan2(y, x)) % TAU) + TAU) % TAU
  let ring = -1
  for (const q of petals) if (r >= q.r - 3) ring = max(ring, q.ring)
  return r > RMAX + 14 ? -1 : petals.findIndex((q) => q.ring === ring && a >= q.a0 && a < q.a1)
}

type Hear = (ago: number, band: number) => number
const edge = (t: number) => 0.66 * t ** 0.42 + 0.34 * t * t * t

/** `at` is the petal being recited (-1 for none), `part` how far through it, `touch` the one under a finger; `thick` keeps the lines of a small one seen, without the finest; `pick` draws some of its petals, without the middle. */
export function drawRose(g: CanvasRenderingContext2D, { petals, rings }: Rose, { c }: ReturnType<typeof lightAt>, light: boolean, at: number, part: number, touch: number, hear: Hear, thick = 1, pick?: (i: number) => boolean) {
  const gold = css(c.gold)
  const line = css(c.gold, thick > 1 ? 1 : light ? 0.75 : 0.62)
  const past = css(blend(c.gold, [255, 244, 214], light ? 0.25 : 0.45))
  const full = css(c.gold, 0.8)
  const faint = css(c.gold, 0.07)
  const bright = light ? 'rgb(196,140,40)' : 'rgb(255,222,160)'
  const under = css(blend(c.ground, c.top, 0.45))
  /** A petal's outline, up to `u1` of its width, or a smaller one inside it. */
  const path = (q: Petal, u1 = 1, s = 1, lift = 0) => {
    const gap = min(0.045 * (q.a1 - q.a0), 1.1 / q.r)
    const [a0, a1] = [q.a0 + gap, q.a1 - gap]
    const m = 2 * clamp(ceil(((a1 - a0) * q.r) / 5), 5, 26)
    const turn = (w: number) => -PI / 2 - mix(a0, a1, w)
    g.beginPath()
    for (let i = 0; i <= m; i++) {
      const v = i / m
      const u = ((v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v)) * 0.6 + v * 0.4) * u1
      const a = turn(0.5 + (u - 0.5) * s)
      const r = q.r + lift + q.h * s * edge(1 - abs(2 * u - 1))
      g.lineTo(cos(a) * r, sin(a) * r)
    }
    g.arc(0, 0, q.r + lift, turn(0.5 + (u1 - 0.5) * s), turn(0.5 - 0.5 * s))
    g.closePath()
  }
  g.lineJoin = 'round'
  for (let i = petals.length - 1; i >= 0; i--) {
    const q = petals[i]
    if (q.on < 0.02 || (pick && !pick(i))) continue
    const [now, done] = [i === at, i < at]
    const v = hear(0.05 + (q.ring + 1) * 0.055, min(15, round(((q.ring + 0.5) * 14) / rings) + (i % 3)))
    const z = 1 + v * (now ? 0.1 : 0.045)
    g.save()
    g.scale(z, z)
    g.globalAlpha = q.on
    path(q)
    // A small one stands on any ground: what a petal lies over is rubbed out, not painted.
    if (thick > 1) g.globalCompositeOperation = 'destination-out'
    g.fillStyle = under
    g.fill()
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = done ? full : faint
    g.fill()
    if (now) {
      path(q, clamp(part, 0.002, 1))
      g.fillStyle = bright
      g.fill()
      path(q)
    }
    g.strokeStyle = now || i === touch ? bright : done ? past : line
    g.lineWidth = ((i === touch ? 2.6 : now ? 1.9 : 1.05) + v * 0.5) * thick
    g.stroke()
    if (thick < 2 && q.h > 13 && (q.a1 - q.a0) * q.r > 9) {
      path(q, 1, 0.56, 3)
      g.lineWidth = 0.6 * thick
      g.globalAlpha = q.on * 0.6
      g.strokeStyle = done || now ? under : line
      g.stroke()
    }
    g.restore()
  }
  if (pick) return
  const r = rings === 1 ? 44 : 36
  g.beginPath()
  g.arc(0, 0, r, 0, TAU)
  if (thick === 1) {
    g.fillStyle = css(blend(c.ground, [255, 255, 255], light ? 0.6 : 0.04))
    g.fill()
  }
  g.strokeStyle = gold
  g.lineWidth = (1.2 + 1.6 * hear(0, 3)) * thick
  g.stroke()
  if (thick > 1) return
  g.lineWidth = 0.6
  g.globalAlpha = 0.6
  g.beginPath()
  g.arc(0, 0, r - 3.4, 0, TAU)
  g.stroke()
  g.globalAlpha = 1
}

/** The flower not open yet: every petal of it, short, close round the middle. */
export const budOf = ({ petals, rings }: Rose): Rose => ({ rings, petals: petals.map((q) => ({ ...q, r: 34 + q.ring * 1.5, h: 1.5 })) })

/** How far a ring still swings, `t` seconds after an ayah ended `apart` rings away: outward once, then to rest. */
export const swing = (t: number, apart: number) => ((e) => (e <= 0 || e > 1.4 ? 0 : 0.035 * Math.exp(-4.2 * e) * sin(e * 11)))(t - apart * 0.07)

/**
 * The flower in motion, at the screen's full sharpness. Each ring is drawn once, a little finer than it is shown, and moved as a picture;
 * only the ayah being recited is drawn in every frame. Drawn petal by petal, a long surah could not keep up, and was made coarser until it did.
 */
export function movingRose() {
  const sheets: { cv: HTMLCanvasElement; key: string; rose: Rose | null }[] = []
  const loud: number[] = []
  let [last, ended, since] = [-1, -1, 9]
  let of: Rose | null = null
  /** `px`: device pixels to a unit of the drawing. `lean`: how the phone is tilted, -1 to 1. `live`: how far the sound is on. */
  return (g: CanvasRenderingContext2D, rose: Rose, tone: ReturnType<typeof lightAt>, light: boolean, at: number, part: number, touch: number, hear: Hear, px: number, dt: number, time: number, live: number, lean: readonly number[]) => {
    const { petals, rings } = rose
    if (of !== rose) [of, last, ended, since] = [rose, at, -1, 9]
    since += dt
    // Recited to its end, not left by a seek.
    if (at !== last) {
      if (at === last + 1 && last >= 0) [ended, since] = [last, 0]
      last = at
    }
    const fine = ceil(px * 1.06 * 4) / 4
    const shade = css(tone.c.gold) + css(tone.c.ground) + css(tone.c.top)
    const from = Array.from({ length: rings + 1 }, (_, k) => (k === rings ? petals.length : petals.findIndex((q) => q.ring === k)))
    for (let k = rings - 1; k >= 0; k--) {
      const [a, b] = [from[k], from[k + 1]]
      const far = petals[a].r + petals.slice(a, b).reduce((m, q) => max(m, q.h), 0) + 2
      const key = [fine, light, shade, clamp(at, a, b)].join()
      const s = (sheets[k] ??= { cv: document.createElement('canvas'), key: '', rose: null })
      if (s.key !== key || s.rose !== rose) {
        ;[s.key, s.rose] = [key, rose]
        s.cv.width = s.cv.height = ceil(far * 2 * fine)
        const c = s.cv.getContext('2d')!
        c.setTransform(fine, 0, 0, fine, s.cv.width / 2, s.cv.width / 2)
        // Half a petal back: the one being recited is laid over its ring below, and here is like those to come.
        drawRose(c, rose, tone, light, at - 0.5, 0, -1, () => 0, 1, (i) => i >= a && i < b)
      }
      const v = hear(0.05 + (k + 1) * 0.055, min(15, round(((k + 0.5) * 14) / rings)))
      loud[k] = (loud[k] ?? 0) + (v - (loud[k] ?? 0)) * min(1, dt * (v > (loud[k] ?? 0) ? 20 : 7))
      const z = 1 + loud[k] * 0.07 + live * 0.005 * sin(time * 1.5 - k * 0.55) + (ended >= 0 ? swing(since, abs(k - petals[ended].ring)) : 0)
      const deep = ((k + 1) / rings) * 2.4
      g.save()
      g.translate(lean[0] * deep, lean[1] * deep)
      g.scale(z, z)
      const side = s.cv.width / fine
      g.drawImage(s.cv, -side / 2, -side / 2, side, side)
      const mine = (i: number) => i >= a && i < b
      if (mine(at) || mine(touch)) drawRose(g, rose, tone, light, at, part, touch, () => loud[k], 1, (i) => mine(i) && (i === at || i === touch))
      // The ayah just ended shines, and goes down to the gold of those heard.
      if (mine(ended) && since < 0.9) {
        g.globalAlpha = (1 - since / 0.9) ** 2
        drawRose(g, { rings, petals: petals.map((q, i) => (i === ended ? { ...q, on: (1 - since / 0.9) ** 2 } : q)) }, tone, light, ended, 1, -1, () => 0, 1, (i) => i === ended)
      }
      g.restore()
    }
    drawRose(g, { petals: [], rings }, tone, light, -1, 0, -1, hear)
  }
}

/** Rows beyond the drawing, as round the Kaaba, out past the edges of the screen. Each answers the voice a little after the one inside it. */
export function drawRows(g: CanvasRenderingContext2D, colour: string, far: number, turn: number, hear: Hear) {
  g.lineCap = 'round'
  g.strokeStyle = colour
  for (let r = RMAX + 15, n = 0; r < far && n < 17; r += 11.5, n++) {
    const v = hear(0.36 + n * 0.06, min(15, n * 2 + 1))
    g.globalAlpha = 0.5 * max(0, 1 - n / 17) ** 1.5 * (1 + 0.9 * v) + 0.03
    g.lineWidth = 1.5 + 1.3 * v
    const len = 4 + 2.4 * v
    g.setLineDash([len, (TAU * r) / round((TAU * r) / 9.4) - len])
    g.lineDashOffset = (turn * 60) / sqrt(r)
    g.beginPath()
    g.arc(0, 0, r + 3.5 * v, 0, TAU)
    g.stroke()
  }
  g.setLineDash([])
  g.globalAlpha = 1
}
