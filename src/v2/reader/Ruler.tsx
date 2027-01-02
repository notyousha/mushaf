import { useEffect, useRef, type MutableRefObject } from 'react'
import { haptic } from '../../native/shell'
import { hizbOfPage, juzOfPage, surahPage } from '../../mushaf/divisions'
import { calm, clamp, frames, mix } from '../spring'
import { t } from '../words'

export type By = 'juz' | 'surah' | 'page'
/** The finger that slides along the bar above the page: how far it has gone, for a ruler that may not be there yet: `late` when it was lifted before the ruler came. */
export type Hand = { dx: number; live: boolean; late?: boolean; tell: ((dx: number, phase: Phase) => void) | null }
export type Phase = 'down' | 'move' | 'up'

const COUNT = { juz: 30, surah: 114, page: 604 }
/** How far apart they stand once the ruler has opened up. */
const PITCH = { juz: 30, surah: 24, page: 15 }
const SAY = { juz: [1, 10, 20, 30], surah: [1, 30, 60, 90, 114], page: [1, 150, 300, 450, 604] }
/** A surah is as tall as it is long, so the ruler has the shape of the Quran; a page stands out where a juz or a hizb begins. */
const tall = (by: By, i: number) => {
  if (by === 'juz') return 0.62
  if (by === 'page') return i && juzOfPage(i + 1) === juzOfPage(i) ? (hizbOfPage(i + 1) === hizbOfPage(i) ? 0.28 : 0.55) : 0.9
  return 0.16 + 0.84 * Math.sqrt(Math.max(0.5, (i < 113 ? surahPage(i + 2) : 605) - surahPage(i + 1)) / 48)
}
const PAD = 24
const FOOT = 62
const STILL = 260

/**
 * The whole Quran on one line, read from the right. Touch it anywhere to be there; rest the finger and it opens up, each surah,
 * juz or page under its own step of the finger. `pos` is where the row of pages stands, which this moves and follows.
 */
export function Ruler({ by, pos, here, marks, value, hand, wake, onMove, onRest, onGo }: { by: By; pos: MutableRefObject<number>; here: number; marks: number[]; value: string; hand: MutableRefObject<Hand>; wake: MutableRefObject<() => void>; onMove: (pos: number) => void; onRest: () => void; onGo: (i: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useRef({ here, marks, onMove, onRest, onGo })
  now.current = { here, marks, onMove, onRest, onGo }
  const at = Math.round(pos.current)
  useEffect(() => {
    const cv = canvas.current!
    const g = cv.getContext?.('2d')
    const n = COUNT[by]
    const heights = Array.from({ length: n }, (_, i) => tall(by, i) * 36)
    let scrub: { x: number; from: number } | null = null
    let to = 0
    let zoom = 0
    let open = false
    let still = 0
    /** Opened up, stop `i` stands at `x`. */
    let view = { x: 0, i: 0 }
    const wide = () => Math.max(1, cv.clientWidth - PAD * 2)
    const flat = (i: number) => cv.clientWidth - PAD - ((i + 0.5) / n) * wide()
    const xOf = (i: number) => mix(flat(i), view.x + (view.i - i) * PITCH[by], zoom)

    const draw = () => {
      const [w, h, d] = [cv.clientWidth, cv.clientHeight, Math.min(devicePixelRatio || 1, 3)]
      if (!g || !w) return
      if (cv.width !== Math.round(w * d)) {
        cv.width = Math.round(w * d)
        cv.height = Math.round(h * d)
      }
      g.setTransform(d, 0, 0, d, 0, 0)
      g.clearRect(0, 0, w, h)
      const css = getComputedStyle(cv)
      const [ink, gold] = [css.color, css.caretColor]
      const mid = xOf(pos.current)
      const on = clamp(Math.round(pos.current), 0, n - 1)
      const thick = clamp(mix(wide() / n, PITCH[by], zoom) * 0.5, 0.45, 5)
      const fade = (x: number) => clamp(Math.min(x, w - x) / 22, 0, 1)
      const bar = (x: number, high: number, b: number) => {
        g.beginPath()
        if (g.roundRect) g.roundRect(x - b / 2, FOOT - high, b, high, b / 2)
        else g.rect(x - b / 2, FOOT - high, b, high)
        g.fill()
      }
      const dot = (i: number) => {
        g.beginPath()
        g.arc(xOf(i), FOOT + 6, 2.5, 0, 7)
        g.fill()
      }
      g.fillStyle = ink
      for (let i = 0; i < n; i++) {
        const x = xOf(i)
        if (i === on || x < -4 || x > w + 4) continue
        const near = Math.exp(-(((x - mid) / 26) ** 2))
        g.globalAlpha = (0.3 + near * 0.35) * fade(x)
        bar(x, heights[i] + near * 8, thick)
      }
      g.globalAlpha = 1
      dot(now.current.here)
      g.fillStyle = gold
      now.current.marks.forEach(dot)
      bar(xOf(on), Math.max(heights[on] + 8, 32) + 8, Math.max(thick, 4))
      g.fillStyle = ink
      g.font = `500 13px ${css.fontFamily}`
      g.textAlign = 'center'
      const label = (i: number, much: number) => {
        if (much < 0.02) return
        const x = xOf(i)
        g.globalAlpha = much * 0.66 * fade(x)
        g.fillText(t(String(i + 1)), clamp(x, 14, w - 14), FOOT + 23)
      }
      for (const s of SAY[by]) label(s - 1, 1 - zoom * 3)
      if (zoom > 0.3) for (let i = 0; i < n; i++) if (by !== 'page' || (i + 1) % 5 === 0) label(i, (zoom - 0.3) / 0.7)
      g.globalAlpha = 1
    }
    const follow = () => {
      if (scrub) to = clamp(Math.round(open ? view.i + (view.x - scrub.x) / PITCH[by] : ((cv.clientWidth - PAD - scrub.x) / wide()) * n - 0.5), 0, n - 1)
    }
    const loop = frames((dt) => {
      if (scrub) {
        // Held against an edge, the open ruler runs on under the finger.
        const edge = scrub.x < 44 ? (44 - scrub.x) / 44 : scrub.x > cv.clientWidth - 44 ? (cv.clientWidth - 44 - scrub.x) / 44 : 0
        if (open && edge) {
          view.i = clamp(view.i + clamp(edge, -1, 1) * 16 * dt, 0, n - 1)
          follow()
        }
        const next = calm() ? to : mix(pos.current, to, 1 - Math.exp(-dt * 45))
        now.current.onMove(Math.abs(next - to) < 0.004 ? to : next)
      }
      zoom = calm() ? Number(open) : mix(zoom, Number(open), 1 - Math.exp(-dt * 14))
      if (Math.abs(zoom - Number(open)) < 0.002) zoom = Number(open)
      draw()
      return !!scrub || zoom !== Number(open)
    })
    const rest = () => {
      clearTimeout(still)
      still = window.setTimeout(() => {
        if (!scrub || open) return
        view = { x: scrub.x, i: to }
        open = true
        haptic('light')
      }, STILL)
    }
    const start = (x: number) => {
      scrub = { x, from: x }
      follow()
      rest()
      loop.wake()
    }
    const move = (x: number) => {
      if (!scrub) return
      if (Math.abs(x - scrub.from) > 5) {
        scrub.from = x
        rest()
      }
      scrub.x = x
      follow()
    }
    const end = () => {
      if (!scrub) return
      clearTimeout(still)
      now.current.onMove(to)
      scrub = null
      open = false
      now.current.onRest()
      loop.wake()
    }
    const xIn = (e: PointerEvent) => e.clientX - cv.getBoundingClientRect().left
    const down = (e: PointerEvent) => {
      if (e.button || !e.isPrimary) return
      cv.setPointerCapture(e.pointerId)
      start(xIn(e))
    }
    const moved = (e: PointerEvent) => e.isPrimary && move(xIn(e))
    cv.addEventListener('pointerdown', down)
    cv.addEventListener('pointermove', moved)
    cv.addEventListener('pointerup', end)
    cv.addEventListener('pointercancel', end)

    let base = 0
    const begin = (dx: number) => {
      base = flat(Math.round(pos.current))
      start(base + dx)
    }
    hand.current.tell = (dx, phase) => {
      if (phase === 'up') {
        if (!scrub) return
        move(base + dx)
        end()
        // Taken away from the finger it comes back as nothing slid: the picker stays, and no page is turned.
        if (dx) now.current.onGo(to)
      } else if (scrub) move(base + dx)
      else begin(dx)
    }
    if (hand.current.live || hand.current.late) begin(hand.current.dx)
    if (hand.current.late) {
      hand.current.late = false
      hand.current.tell(hand.current.dx, 'up')
    }

    wake.current = loop.wake
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(loop.wake) : null
    seen?.observe(cv)
    loop.wake()
    return () => {
      clearTimeout(still)
      loop.stop()
      seen?.disconnect()
      hand.current.tell = null
      wake.current = () => {}
      cv.removeEventListener('pointerdown', down)
      cv.removeEventListener('pointermove', moved)
      cv.removeEventListener('pointerup', end)
      cv.removeEventListener('pointercancel', end)
    }
  }, [by])
  // A bookmark set or taken away is seen at once.
  useEffect(() => wake.current(), [marks])
  return (
    <canvas
      ref={canvas}
      className="rd-ruler"
      role="slider"
      tabIndex={0}
      aria-label={t('Slide through the Quran')}
      aria-valuemin={1}
      aria-valuemax={COUNT[by]}
      aria-valuenow={at + 1}
      aria-valuetext={value}
      onKeyDown={(e) => {
        const step = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? COUNT[by] - 1 : step ? clamp(at + step, 0, COUNT[by] - 1) : null
        if (to === null && e.key !== 'Enter') return
        e.preventDefault()
        if (to === null) return onGo(at)
        onMove(to)
        onRest()
      }}
    />
  )
}
