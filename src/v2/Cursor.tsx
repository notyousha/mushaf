import { useLayoutEffect, useState, type RefObject } from 'react'
import { staying } from './stay'

export type Box = { x: number; y: number; w: number; h: number }
export const sameBox = (a: Box | null, b: Box | null) => a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)

/** Whether the glass glides to the next word (along the line, down to the next, on to the next ayah), or is too far off to. */
export const glides = (a: Box | null, b: Box | null) => !!a && !!b && Math.abs(a.y - b.y) <= 480

const order = (k: string) => {
  const [s, a, w = 0] = k.split(':').map(Number)
  return s * 1e6 + a * 1e3 + w
}
/**
 * What a word is to the one being read: read already, that one, or still to come. Told from the words' own places in the
 * Quran, so a page either side of the one being read knows it too. With no `trail` the reading began with the surah.
 */
export function stagesFrom(trail: string | null | undefined, current: string | null) {
  if (!current) return () => null
  const to = order(current)
  const from = trail ? order(trail) : Math.floor(to / 1e6) * 1e6
  return (k: string): 'read' | 'now' | 'ahead' => {
    const at = order(k)
    return at === to ? 'now' : at >= from && at < to ? 'read' : 'ahead'
  }
}
/** The word being read, as a page of the long scroll hears of it: the word itself, or only that it is before or after. */
export function heardBy(first: string, last: string, current: string | null) {
  if (!current) return null
  const [s] = current.split(':')
  return order(current) < order(first) ? `${s}:0:0` : order(current) > order(last) ? `${s}:999:0` : current
}

/**
 * The glass behind the word being read, the same in every view. It glides from word to word and down to the next line or
 * ayah. Sent somewhere else altogether, it fades out where it was while it comes up where it is wanted.
 */
export function Cursor({ at }: { at: Box | null }) {
  const [now, setNow] = useState<{ at: Box | null; id: number; gone: Box | null }>({ at, id: 0, gone: null })
  let show = now
  if (at !== now.at) {
    const moved = glides(now.at, at)
    show = { at, id: moved ? now.id : now.id + 1, gone: moved ? now.gone : now.at }
    setNow(show)
  }
  const put = (b: Box) => ({ width: b.w, height: b.h, transform: `translate(${b.x}px, ${b.y}px)` })
  return (
    <>
      {show.gone && <i key={`gone-${show.id}`} className="bubble gone" aria-hidden="true" style={put(show.gone)} />}
      {show.at && <i key={show.id} className="bubble" aria-hidden="true" style={put(show.at)} />}
    </>
  )
}

let pen: CanvasRenderingContext2D | null | undefined
/** How far a word's ink reaches above and below the middle of its line. */
function inkOf(el: HTMLElement, size: number): [number, number] {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return [size * 0.65, size * 0.65]
  // A pause sign is set apart from the word and lowered in Safari (reader.css), which a canvas knows nothing of.
  const stop = el.querySelector('.vs-stop, .ip-stop')?.textContent ?? ''
  pen.font = `${size}px ${getComputedStyle(el).fontFamily}`
  const m = pen.measureText((el.textContent ?? '').replace(stop, '').replaceAll('\u200c', ''))
  // Letters drawn in colour layers can measure as nothing at all.
  if (!(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > size * 0.2)) return [size * 0.8, size * 0.8]
  // The font's own height is centred on the line, so its baseline is this far below the middle.
  const base = ((m.fontBoundingBoxAscent || size * 1.1) - (m.fontBoundingBoxDescent || size * 0.6)) / 2
  return [m.actualBoundingBoxAscent - base, m.actualBoundingBoxDescent + base]
}

/** Where the glass goes behind a word laid out as ordinary text: `el` inside `root`, which holds the glass. */
/** When the reader last moved a long scroll with their own finger. */
export const movedAt = new WeakMap<Element, number>()
/** How long the page stays where they put it before it goes back to the recitation. */
export const LOOK_AROUND = 1500
/** Brings the page to the word being recited: a line or two glides, anything further is there at once. */
export function bringTo(box: HTMLElement, by: number) {
  if (staying(box)) return
  if (performance.now() - (movedAt.get(box) ?? -Infinity) < LOOK_AROUND) return
  box.scrollBy({ top: by, behavior: Math.abs(by) > box.clientHeight * 1.2 || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

export function useWordBox(root: RefObject<HTMLElement | null>, word: string | null, deps: unknown[]): Box | null {
  const [box, setBox] = useState<Box | null>(null)
  useLayoutEffect(() => {
    const top = root.current
    const el = word && top ? top.querySelector<HTMLElement>(word) : null
    if (!el || !top) return setBox(null)
    const measure = () => {
      // Layout offsets, so neither the scroll nor a word still rising into place moves the glass.
      let x = 0
      let y = 0
      for (let p: HTMLElement | null = el; p && p !== top; p = p.offsetParent as HTMLElement | null) {
        x += p.offsetLeft
        y += p.offsetTop
      }
      const css = getComputedStyle(el)
      const size = parseFloat(css.fontSize) || 0
      const wide = el.offsetWidth - (parseFloat(css.paddingLeft) || 0) - (parseFloat(css.paddingRight) || 0)
      // From the top of its highest mark to the foot of its lowest, not a set height: tall words stood out of the glass.
      const [up, down] = inkOf(el, size)
      const h = Math.round(Math.max(size * 1.5, up + down + size * 0.36))
      const w = Math.round(Math.max(h, wide + size * 0.8))
      const next = { x: Math.round(x + (el.offsetWidth - w) / 2), y: Math.round(y + el.offsetHeight / 2 + (down - up) / 2 - h / 2), w, h }
      setBox((b) => (sameBox(b, next) ? b : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    // A translation arriving, or the letters themselves, moves everything beneath.
    const ro = new ResizeObserver(measure)
    ro.observe(top)
    ro.observe(el)
    return () => ro.disconnect()
  }, [word, ...deps])
  return box
}
