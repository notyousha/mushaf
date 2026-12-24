import { useEffect, useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { haptic } from '../native/shell'
import { VERSE_SIZES, readerNow, setReader, type ReaderPrefs } from './readerPrefs'

/** The sizes a pinch goes through. The printed page counts as one step below the smallest ayahs. */
const SIZES = [VERSE_SIZES[0] / 1.2, ...VERSE_SIZES]
const sizeOf = (p: Pick<ReaderPrefs, 'view' | 'verseSize'>) => (p.view === 'page' ? SIZES[0] : p.verseSize)

/** One step of the Text Size bar: the printed page, then its sizes. Null at either end. */
export function pinchStep({ view, verseSize }: Pick<ReaderPrefs, 'view' | 'verseSize'>, d: 1 | -1): Partial<ReaderPrefs> | null {
  if (view === 'page') return d > 0 ? { view: 'verses', verseSize: VERSE_SIZES[0] } : null
  const n = VERSE_SIZES.indexOf(verseSize) + d
  if (n < 0) return { view: 'page' }
  return n < VERSE_SIZES.length ? { verseSize: VERSE_SIZES[n] } : null
}

/** Whether letters of `now` px, pulled to `want`, should give way to the next size: past the middle, and a little more. */
export function passed(now: number, want: number): 1 | -1 | 0 {
  const n = SIZES.indexOf(now)
  if (n < SIZES.length - 1 && want > Math.sqrt(now * SIZES[n + 1]) * 1.02) return 1
  if (n > 0 && want < Math.sqrt(now * SIZES[n - 1]) / 1.02) return -1
  return 0
}
/** Past the first or last size the letters give only a little. */
export const give = (want: number) => {
  const [least, most] = [SIZES[0], SIZES[SIZES.length - 1]]
  return want > most ? most * (1 + 0.1 * (1 - most / want)) : want < least ? least * (1 - 0.1 * (1 - want / least)) : want
}

const apart = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
const middle = (r: DOMRect) => r.top + r.height / 2

/**
 * Two fingers on the page do what the Text Size bar does: apart for larger ayahs, together for smaller ones and at last the
 * printed page. The letters are as large as the fingers ask at every moment: the page is stretched between two sizes, and where
 * the next one is due it is set anew and the two melt into each other. The word between the fingers stays there.
 * `begin`: whatever one finger had started is off.
 */
export function usePinch(page: RefObject<HTMLElement | null>, begin: () => void) {
  const off = useRef(begin)
  off.current = begin
  useEffect(() => {
    const el = page.current
    if (!el) return
    /** The fingers' distance at the start, and the letters' size then. */
    let from: { gap: number; size: number } | null = null
    let held: EventTarget[] = []
    /** The word between the fingers as they came down, and the height it stays at to the end. */
    let word: { k: string; y: number } | null = null
    /** The page as it was a size ago, melting away. */
    let ghost: { box: HTMLElement; size: number } | null = null
    let want = 0
    let rest = 0
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    const stretch = () => {
      if (calm.matches) return
      el.style.transform = `scale(${want / sizeOf(readerNow())})`
      if (ghost) ghost.box.style.transform = `scale(${want / ghost.size})`
    }
    /** Runs `fn` with the page unstretched, before anything is drawn. */
    const flat = (fn: () => void) => {
      const { transform, transition } = el.style
      Object.assign(el.style, { transform: 'none', transition: 'none' })
      fn()
      el.style.transform = transform
      void el.offsetWidth
      el.style.transition = transition
    }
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
    /** Leaves a picture of the page over it, to melt into the next size. */
    const leave = () => {
      ghost?.box.remove()
      ghost = null
      if (calm.matches || !('animate' in el) || !el.parentElement) return
      const box = el.cloneNode(true) as HTMLElement
      box.querySelectorAll('[data-k]').forEach((w) => w.removeAttribute('data-k'))
      box.setAttribute('aria-hidden', 'true')
      Object.assign(box.style, { position: 'absolute', margin: '0', left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px`, pointerEvents: 'none' })
      el.parentElement.append(box)
      box.scrollTop = el.scrollTop
      const mine = (ghost = { box, size: sizeOf(readerNow()) })
      box.animate({ opacity: [1, 0] }, { duration: 200, easing: 'ease-out', fill: 'forwards' }).onfinish = () => {
        box.remove()
        if (ghost === mine) ghost = null
      }
      el.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out' })
    }
    const step = (d: 1 | -1) => {
      const next = pinchStep(readerNow(), d)
      if (!next) return false
      leave()
      flat(() => {
        flushSync(() => setReader(next))
        if (next.view === 'page') el.scrollTop = 0
        else stay()
      })
      requestAnimationFrame(() => flat(stay))
      haptic('selection')
      return true
    }
    const move = (e: Event) => {
      const t = (e as TouchEvent).touches
      if (!from || t.length !== 2) return
      if (e.cancelable) e.preventDefault()
      want = give((from.size * apart(t)) / from.gap)
      for (let d = passed(sizeOf(readerNow()), want); d && step(d); ) d = passed(sizeOf(readerNow()), want)
      stretch()
    }
    const end = () => {
      if (!from) return
      from = null
      for (const t of held) for (const k of ['touchmove', 'touchend', 'touchcancel']) t.removeEventListener(k, k === 'touchmove' ? move : end)
      held = []
      // Let go: the letters settle to the size they are set in.
      if (calm.matches) return
      const glide = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)'
      el.style.transition = glide
      if (ghost) ghost.box.style.transition = glide
      want = sizeOf(readerNow())
      stretch()
      rest = window.setTimeout(() => Object.assign(el.style, { transform: '', transition: '', willChange: '', transformOrigin: '' }), 300)
    }
    const start = (e: TouchEvent) => {
      end()
      if (e.touches.length !== 2) return
      if (e.cancelable) e.preventDefault()
      off.current()
      clearTimeout(rest)
      Object.assign(el.style, { transform: '', transition: 'none' })
      const [a, b] = [e.touches[0], e.touches[1]]
      const [x, y] = [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2]
      from = { gap: apart(e.touches), size: sizeOf(readerNow()) }
      word = find(x, y)
      const box = el.getBoundingClientRect()
      if (!calm.matches) Object.assign(el.style, { willChange: 'transform', transformOrigin: `${x - box.left}px ${y - box.top}px` })
      // On what was touched, not on the page: a word taken away by the new size still gets its finger's events.
      held = [...new Set([a.target, b.target])]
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
      clearTimeout(rest)
      ghost?.box.remove()
      el.removeEventListener('touchstart', start)
      el.removeEventListener('gesturestart', own)
    }
  }, [page])
}
