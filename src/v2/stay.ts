import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/** Where the reader is in a page of ayahs: the ayah, and how far below the bar it begins, or how much of it has gone under. */
export type Spot = { k: string; page: number; below: number; gone: number }

/** Boxes held at an ayah until the reader moves them. */
const held = new WeakMap<Element, Spot>()

const lineOf = (b: HTMLElement) => b.getBoundingClientRect().top + (parseFloat(getComputedStyle(b).paddingTop) || 0)

/** The ayah being looked at: the first that begins in the upper part of the screen, or the long one that fills it. */
export function spotIn(b: HTMLElement, page: number): Spot | null {
  const line = lineOf(b)
  const eye = line + b.clientHeight * 0.4
  let last: Spot | null = null
  for (const el of b.querySelectorAll<HTMLElement>('[data-ayah]')) {
    const r = el.getBoundingClientRect()
    if (!r.height || r.bottom < line) continue
    if (r.top > eye) break
    const s = { k: el.dataset.ayah!, page: Number(el.closest<HTMLElement>('[data-page]')?.dataset.page) || page, below: Math.max(0, r.top - line), gone: Math.max(0, (line - r.top) / r.height) }
    if (r.top >= line - 8) return s
    last = s
  }
  return last
}

/** Puts a held box back at its ayah. False when it is not held, or the ayah is not drawn yet. */
export function stay(b: HTMLElement): boolean {
  const s = held.get(b)
  const el = s && b.querySelector<HTMLElement>(`[data-ayah="${s.k}"]`)
  if (!s || !el) return false
  const r = el.getBoundingClientRect()
  const by = r.top + s.gone * r.height - s.below - lineOf(b)
  if (Math.abs(by) >= 1) b.scrollTop += by
  return true
}
export const staying = (b: Element) => held.has(b)

/**
 * The page changed from one view to another (translation, word by word, large ayahs) opens at the ayah the reader was on.
 * It is held there while the words, the meanings and the fonts arrive and stretch what is above, until the reader moves.
 * `free`: nothing is being recited; the page otherwise goes to the word being said, as it always has.
 */
export function useStay(box: RefObject<HTMLElement | null>, view: string, page: number, jump: number, free: boolean) {
  const spot = useRef<Spot | null>(null)
  const at = useRef(page)
  at.current = page
  const timer = useRef(0)
  useEffect(() => {
    const b = box.current
    if (!b) return
    const moved = () => void held.delete(b)
    // Moved by hand, or taken there by the app (a bookmark, the word being recited). Not what a change of view does.
    const on = () => {
      if (held.has(b)) return
      clearTimeout(timer.current)
      // The printed page has no ayahs to tell: what was known before it is kept.
      timer.current = window.setTimeout(() => (spot.current = spotIn(b, at.current) ?? spot.current), 90)
    }
    const by = ['wheel', 'touchmove', 'keydown'] as const
    by.forEach((k) => b.addEventListener(k, moved, { passive: true }))
    b.addEventListener('scroll', on, { passive: true })
    return () => {
      clearTimeout(timer.current)
      by.forEach((k) => b.removeEventListener(k, moved))
      b.removeEventListener('scroll', on)
      held.delete(b)
    }
  }, [box])

  // Sent to a page, or turned to one: the old place is no longer where the reader is.
  const jumped = useRef(jump)
  useLayoutEffect(() => {
    const s = spot.current
    if (jumped.current === jump && (!s || Math.abs(s.page - page) <= (s.page && box.current?.querySelector('[data-page]') ? 1 : 0))) return
    if (jumped.current !== jump) clearTimeout(timer.current)
    jumped.current = jump
    spot.current = null
    if (box.current) held.delete(box.current)
  }, [page, jump, box])

  const seen = useRef(view)
  useLayoutEffect(() => {
    const b = box.current
    if (!b || seen.current === view) return
    seen.current = view
    clearTimeout(timer.current)
    if (!spot.current || !free) return
    held.set(b, spot.current)
    stay(b)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => void stay(b))
    const watch = () => {
      ro.disconnect()
      for (const el of b.children) ro.observe(el)
    }
    watch()
    // Word by word draws itself afresh once its words have come.
    const mo = new MutationObserver(() => (watch(), stay(b)))
    mo.observe(b, { childList: true })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [view])
  useEffect(() => {
    if (!free && box.current) held.delete(box.current)
  }, [free, box])
}
