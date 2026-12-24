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

/** The size the letters come to rest at when let go at `want`. */
export function restAt(now: number, want: number) {
  for (let d = passed(now, want); d; d = passed(now, want)) now = SIZES[SIZES.indexOf(now) + d]
  return now
}

/**
 * Two fingers on the page do what the Text Size bar does: apart for larger ayahs, together for smaller ones and at last the
 * printed page. While the fingers are down the page is only stretched, which costs no layout: setting it anew at each size on
 * the way held the fingers up. It is set once, on letting go, and the two melt into each other. The word between the fingers
 * stays there. `begin`: whatever one finger had started is off.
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
    /** The page as it was before letting go, melting away. */
    let ghost: HTMLElement | null = null
    let want = 0
    let rest = 0
    let melt: Animation[] = []
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    const stretch = () => {
      if (!calm.matches) el.style.transform = `scale(${want / sizeOf(readerNow())})`
    }
    const still = () => {
      clearTimeout(rest)
      melt.forEach((a) => a.cancel())
      melt = []
      ghost?.remove()
      ghost = null
      Object.assign(el.style, { transform: '', willChange: '', transformOrigin: '' })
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
    /** A picture of the page as it stands, over it. Only what is on the screen: the pages above and below keep their height. */
    const leave = () => {
      const box = el.cloneNode(true) as HTMLElement
      const view = el.getBoundingClientRect()
      const copies = box.querySelectorAll<HTMLElement>('.tv-page')
      el.querySelectorAll('.tv-page').forEach((p, i) => {
        const r = p.getBoundingClientRect()
        if (r.bottom > view.top && r.top < view.bottom) return
        copies[i].replaceChildren()
        Object.assign(copies[i].style, { height: `${(p as HTMLElement).offsetHeight}px`, boxSizing: 'border-box' })
      })
      box.querySelectorAll('[data-k]').forEach((w) => w.removeAttribute('data-k'))
      box.setAttribute('aria-hidden', 'true')
      Object.assign(box.style, { position: 'absolute', margin: '0', left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px`, pointerEvents: 'none' })
      el.parentElement!.append(box)
      box.scrollTop = el.scrollTop
      return box
    }
    /** Let go: the page is set once in the size nearest, and glides there while the old one melts into it. */
    const settle = () => {
      const old = sizeOf(readerNow())
      const size = restAt(old, want)
      const moves = !calm.matches && 'animate' in el
      if (moves && size !== old) ghost = leave()
      el.style.transform = ''
      if (size !== old) {
        let p = readerNow()
        while (sizeOf(p) !== size) {
          const next = pinchStep(p, size > old ? 1 : -1)
          if (!next) break
          p = { ...p, ...next }
        }
        flushSync(() => setReader({ view: p.view, verseSize: p.verseSize }))
        if (p.view === 'page') el.scrollTop = 0
        else stay()
      }
      if (!moves) return still()
      const glide = { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' as const }
      melt = [el.animate({ transform: [`scale(${want / size})`, 'scale(1)'] }, glide)]
      if (ghost) {
        ghost.style.transform = ''
        melt.push(
          ghost.animate({ transform: [`scale(${want / old})`, `scale(${size / old})`] }, glide),
          ghost.animate({ opacity: [1, 0] }, { duration: 220, easing: 'ease-out', fill: 'both' }),
          el.animate({ opacity: [0, 1] }, { duration: 220, easing: 'ease-out' }),
        )
      }
      rest = window.setTimeout(still, 340)
    }
    const move = (e: Event) => {
      const t = (e as TouchEvent).touches
      if (!from || t.length !== 2) return
      if (e.cancelable) e.preventDefault()
      const was = restAt(sizeOf(readerNow()), want)
      want = give((from.size * apart(t)) / from.gap)
      if (restAt(sizeOf(readerNow()), want) !== was) haptic('selection')
      stretch()
    }
    const drop = () => {
      from = null
      for (const t of held) for (const k of ['touchmove', 'touchend', 'touchcancel']) t.removeEventListener(k, k === 'touchmove' ? move : end)
      held = []
    }
    const end = () => {
      if (!from) return
      drop()
      settle()
    }
    const start = (e: TouchEvent) => {
      end()
      if (e.touches.length !== 2) return
      if (e.cancelable) e.preventDefault()
      off.current()
      // Caught while still gliding: on from the size it has reached.
      const at = Number(/^matrix\(([\d.]+)/.exec(getComputedStyle(el).transform)?.[1] ?? 1)
      still()
      const [a, b] = [e.touches[0], e.touches[1]]
      const [x, y] = [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2]
      from = { gap: apart(e.touches), size: sizeOf(readerNow()) * at }
      want = from.size
      word = find(x, y)
      const box = el.getBoundingClientRect()
      if (!calm.matches) Object.assign(el.style, { willChange: 'transform', transformOrigin: `${x - box.left}px ${y - box.top}px` })
      if (at !== 1) stretch()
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
      drop()
      still()
      el.removeEventListener('touchstart', start)
      el.removeEventListener('gesturestart', own)
    }
  }, [page])
}
