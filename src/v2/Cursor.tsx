import { useLayoutEffect, useState, type RefObject } from 'react'

export type Box = { x: number; y: number; w: number; h: number }
export const sameBox = (a: Box | null, b: Box | null) => a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)

/** Whether the glass glides from one word to the next, or leaves one line and comes up on another. */
export const glides = (a: Box | null, b: Box | null) => !!a && !!b && Math.abs(a.y - b.y) <= Math.min(a.h, b.h) * 0.5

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
 * The glass behind the word being read, the same in every view. Along a line it glides. To another line it fades out where
 * it was while it comes up where it is wanted: swept across the page it crossed words nobody was reading.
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

/** Where the glass goes behind a word laid out as ordinary text: `el` inside `root`, which holds the glass. */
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
      const size = parseFloat(getComputedStyle(el).fontSize) || 0
      const h = Math.round(size * 1.66)
      const w = Math.round(Math.max(h, el.offsetWidth + size * 0.7))
      const next = { x: Math.round(x + (el.offsetWidth - w) / 2), y: Math.round(y + (el.offsetHeight - h) / 2), w, h }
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
