import { useEffect, useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { haptic } from '../native/shell'
import { VERSE_SIZES, readerNow, setReader, type ReaderPrefs } from './readerPrefs'

/** How far the fingers part, or close, for one step of the text size. */
const STEP = 1.2

/** One step of the Text Size bar: the printed page, then its sizes. Null at either end. */
export function pinchStep({ view, verseSize }: Pick<ReaderPrefs, 'view' | 'verseSize'>, d: 1 | -1): Partial<ReaderPrefs> | null {
  if (view === 'page') return d > 0 ? { view: 'verses', verseSize: VERSE_SIZES[0] } : null
  const n = VERSE_SIZES.indexOf(verseSize) + d
  if (n < 0) return { view: 'page' }
  return n < VERSE_SIZES.length ? { verseSize: VERSE_SIZES[n] } : null
}

const apart = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)

/**
 * Two fingers on the page do what the Text Size bar does: apart for larger ayahs, together for smaller ones and at last the
 * printed page. The word between the fingers stays there. `begin`: whatever one finger had started is off.
 */
export function usePinch(page: RefObject<HTMLElement | null>, begin: () => void) {
  const off = useRef(begin)
  off.current = begin
  useEffect(() => {
    const el = page.current
    if (!el) return
    let base = 0
    let held: EventTarget[] = []
    /** The word between the fingers as they came down, and the height it stays at to the end. */
    let word: { k: string; y: number } | null = null
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    const stretch = (k: number, glide = true) => {
      if (calm.matches) return
      el.style.transition = glide ? 'transform 140ms ease-out' : 'none'
      el.style.transform = k === 1 ? '' : `scale(${k})`
    }
    const middle = (r: DOMRect) => r.top + r.height / 2
    const find = (x: number, y: number) => {
      // The space between two lines belongs to no word: the nearest one, up or down.
      for (const dy of [0, 14, -14, 28, -28, 44, -44])
        for (const dx of [0, 24, -24]) {
          const w = document.elementFromPoint(x + dx, y + dy)?.closest<HTMLElement>('[data-k]')
          if (w?.dataset.k && el.contains(w)) return { k: w.dataset.k, y: middle(w.getBoundingClientRect()) }
        }
      return null
    }
    const stay = () => {
      const now = word && readerNow().view !== 'page' && el.querySelector(`[data-k="${word.k}"]`)
      if (!word || !now) return
      el.scrollTop += middle(now.getBoundingClientRect()) - word.y
      // The reader chose this place: TranslationView holds its page's top only until then.
      el.dispatchEvent(new Event('touchmove'))
    }
    const step = (d: 1 | -1) => {
      const was = readerNow()
      const next = pinchStep(was, d)
      if (!next) return false
      stretch(1, false)
      flushSync(() => setReader(next))
      haptic('selection')
      if (next.view === 'page') el.scrollTop = 0
      else {
        stay()
        requestAnimationFrame(() => {
          // Measured at rest, not in the middle of the stretch.
          const { transform, transition } = el.style
          stretch(1, false)
          stay()
          Object.assign(el.style, { transform, transition })
        })
      }
      // The letters go on from the size they had been stretched to.
      if (next.verseSize && was.view !== 'page') {
        stretch(was.verseSize / next.verseSize, false)
        void el.offsetWidth
      }
      stretch(1)
      return true
    }
    const move = (e: Event) => {
      const t = (e as TouchEvent).touches
      if (!base || t.length !== 2) return
      if (e.cancelable) e.preventDefault()
      const r = apart(t) / base
      const [x, y] = [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2]
      if ((r >= STEP || r <= 1 / STEP) && step(r > 1 ? 1 : -1)) {
        base = apart(t)
        return
      }
      const b = el.getBoundingClientRect()
      if (!el.style.transform) el.style.transformOrigin = `${x - b.left}px ${y - b.top}px`
      // Past the last size it gives only a little.
      stretch(1 + Math.max(-0.12, Math.min(0.12, (r - 1) * 0.4)))
    }
    const end = () => {
      if (!base) return
      base = 0
      stretch(1)
      for (const t of held) for (const k of ['touchmove', 'touchend', 'touchcancel']) t.removeEventListener(k, k === 'touchmove' ? move : end)
      held = []
    }
    const start = (e: TouchEvent) => {
      end()
      if (e.touches.length !== 2) return
      if (e.cancelable) e.preventDefault()
      off.current()
      base = apart(e.touches)
      word = find((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2)
      // On what was touched, not on the page: a word taken away by the new size still gets its finger's events.
      held = [...new Set([e.touches[0].target, e.touches[1].target])]
      for (const t of held) {
        t.addEventListener('touchmove', move, { passive: false })
        t.addEventListener('touchend', end)
        t.addEventListener('touchcancel', end)
      }
    }
    // Safari's own pinch would enlarge the whole app instead.
    const own = (e: Event) => e.preventDefault()
    el.addEventListener('touchstart', start, { passive: false })
    el.addEventListener('gesturestart', own)
    return () => {
      end()
      el.removeEventListener('touchstart', start)
      el.removeEventListener('gesturestart', own)
    }
  }, [page])
}
