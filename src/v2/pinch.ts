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
/** Apple's own curve for things that settle: it sets off gently and comes to rest long. */
const SETTLE = 'cubic-bezier(0.32, 0.72, 0, 1)'
/** How far, and how slowly, the words drift outwards while the printed page is built. */
const DRIFT = 0.1
const DRIFT_MS = 500
/** Fingers that rest this long are given their size as if they had let go. */
const LULL_MS = 400
const middle = (r: DOMRect) => r.top + r.height / 2

/** The size the letters come to rest at when let go at `want`. */
export function restAt(now: number, want: number) {
  for (let d = passed(now, want); d; d = passed(now, want)) now = SIZES[SIZES.indexOf(now) + d]
  return now
}

/**
 * Two fingers on the page do what the Text Size bar does: apart for larger ayahs, together for smaller ones and at last the
 * printed page. While the fingers are down the page is only stretched, which costs no layout: setting it anew at each size on
 * the way held the fingers up. It is set on letting go, or when the fingers rest, and every word flies from where it stood to its new place. The word
 * between the fingers stays there. `begin`: whatever one finger had started is off.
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
    let want = 0
    let glide: Animation | null = null
    let flights: Animation[] = []
    /** Where the fingers came down: what the page is stretched from. */
    let hub = { x: 0, y: 0 }
    let landing = 0
    let lull: ReturnType<typeof setTimeout> | undefined
    /** The fingers' distance as last seen, and whether the page has come to rest under them. */
    let gap = 0
    let resting = false
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    // Set outright, never through a transition: begun anew at each move of the fingers, on an iPhone saving its battery every other
    // frame showed the size it had begun from, and the page shook.
    const stretch = () => {
      if (!calm.matches) el.style.transform = `scale(${want / sizeOf(readerNow())})`
      clearTimeout(lull)
      lull = setTimeout(rest, LULL_MS)
    }
    /** How far the page is stretched at this moment, on its way there. */
    const scaleNow = () => Number(/^matrix\(([\d.]+)/.exec(getComputedStyle(el).transform)?.[1] ?? 1)
    const still = () => {
      glide?.cancel()
      glide = null
      Object.assign(el.style, { transform: '', willChange: '', transformOrigin: '', maskImage: '', transition: '', overflow: '' })
    }
    /** The words of the view being read, not of the printed page kept beneath it. */
    const words = () => el.querySelectorAll<HTMLElement>('[data-k]:not(.pg-held *)')
    /** Every word on the screen: its middle and its width. */
    const places = () => {
      const view = el.getBoundingClientRect()
      const at = new Map<string, { x: number; y: number; w: number }>()
      for (const w of words()) {
        const b = w.getBoundingClientRect()
        if (b.width && b.bottom > view.top && b.top < view.bottom && b.right > view.left && b.left < view.right) at.set(w.dataset.k!, { x: b.left + b.width / 2, y: middle(b), w: b.width })
      }
      return at
    }
    /** What stands between the words (ayah numbers, names, translations), where it is on the screen. */
    const others = (box: Element, view: DOMRect, into: Element[] = []) => {
      for (const c of box.children) {
        const b = c.getBoundingClientRect()
        if (c.hasAttribute('data-k') || c.matches('.pg-held') || b.bottom < view.top || b.top > view.bottom) continue
        if (c.querySelector('[data-k]')) others(c, view, into)
        else into.push(c)
      }
      return into
    }
    /** The words fly from where they stood; what was not there before appears. Only where from is said: a word hidden in Hifz stays hidden. */
    const fly = (was: ReturnType<typeof places>) => {
      const moves: [Element, Keyframe][] = []
      const now = places()
      const view = el.getBoundingClientRect()
      const lines = new Map<Element, boolean>()
      for (const w of words()) {
        const line = w.closest('.qf-line')
        if (line) lines.set(line, !!lines.get(line) || was.has(w.dataset.k!))
      }
      for (const w of words()) {
        const from = was.get(w.dataset.k!)
        if (!from) {
          // A printed line none of them flies to comes up whole: a layer for each of its words was too much for a phone.
          if (now.has(w.dataset.k!) && lines.get(w.closest('.qf-line')!) !== false) moves.push([w, { opacity: 0 }])
          continue
        }
        const b = w.getBoundingClientRect()
        if (b.width) moves.push([w, { transform: `translate(${from.x - b.left - b.width / 2}px, ${from.y - middle(b)}px) scale(${from.w / b.width})` }])
      }
      for (const [line, flown] of lines) if (!flown) moves.push([line, { opacity: 0 }])
      for (const o of others(el, view)) moves.push([o, { opacity: 0 }])
      flights = moves.map(([w, k]) => w.animate([{ ...k, offset: 0 }], { duration: 560, easing: SETTLE }))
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
      // While a recitation plays, the word being recited is what the reader wants to land on.
      const said = el.dataset.said && readerNow().view !== 'page' && el.querySelector(`[data-k="${el.dataset.said}"]`)
      if (said) {
        const b = el.getBoundingClientRect()
        el.scrollTop += said.getBoundingClientRect().top - b.top - b.height * 0.32
        return
      }
      const now = word && readerNow().view !== 'page' && el.querySelector(`[data-k="${word.k}"]`)
      if (!word || !now) return
      el.scrollTop += middle(now.getBoundingClientRect()) - word.y
      // The reader chose this place: TranslationView holds its page's top only until then.
      el.dispatchEvent(new Event('touchmove'))
    }
    /** Let go: the page is set once, in the nearest size. */
    const settle = () => {
      word ??= find(hub.x, hub.y)
      const old = sizeOf(readerNow())
      const size = restAt(old, want)
      const moves = !calm.matches && 'animate' in el
      if (!moves || size === old || size !== SIZES[0]) return land(old, size, moves)
      // Building the printed page holds the app up for a tenth of a second. So the words set off first, on the graphics chip,
      // which goes on without the app, and fly on from where that has brought them.
      const s = scaleNow()
      el.style.transition = 'none'
      el.style.transform = `scale(${s})`
      glide = el.animate({ transform: [`scale(${s})`, `scale(${s * (1 + DRIFT)})`] }, { duration: DRIFT_MS, fill: 'forwards' })
      landing = requestAnimationFrame(() => (landing = requestAnimationFrame(() => {
        landing = 0
        const now = scaleNow()
        const since = performance.now()
        land(old, size, moves, () => Math.min(s * (1 + DRIFT), now + (s * DRIFT * (performance.now() - since)) / DRIFT_MS) / now)
      })))
    }
    /** `gone`: how much further the graphics chip has stretched the page meanwhile. */
    const land = (old: number, size: number, moves: boolean, gone?: () => number) => {
      const was = moves && size !== old ? places() : null
      if (was) flights.forEach((a) => a.cancel())
      const reached = scaleNow() * old
      glide?.cancel()
      Object.assign(el.style, { transition: 'none', transform: '' })
      if (size !== old) {
        let p = readerNow()
        while (sizeOf(p) !== size) {
          const next = pinchStep(p, size > old ? 1 : -1)
          if (!next) break
          p = { ...p, ...next }
        }
        // While it still scrolls: on the printed page, which does not, this would do nothing.
        if (p.view === 'page') el.scrollTop = 0
        flushSync(() => setReader({ view: p.view, verseSize: p.verseSize }))
        if (p.view !== 'page') stay()
      }
      if (was) {
        still()
        const k = gone?.() ?? 1
        for (const p of was.values()) Object.assign(p, { x: hub.x + (p.x - hub.x) * k, y: hub.y + (p.y - hub.y) * k, w: p.w * k })
        fly(was)
      } else if (moves) {
        glide = el.animate({ transform: [`scale(${reached / size})`, 'scale(1)'] }, { duration: 420, easing: SETTLE })
        glide.onfinish = still
      } else still()
    }
    /** The page made ready to be stretched from between the fingers. */
    const grip = () => {
      const { x, y } = hub
      // A page still running from the last flick stops here: it ran on under the zoom, and the printed page came up scrolled out of sight.
      if (readerNow().view !== 'page') el.style.overflow = 'hidden'
      const box = el.getBoundingClientRect()
      if (!calm.matches) Object.assign(el.style, { willChange: 'transform', transition: 'none', transformOrigin: `${x - box.left}px ${y - box.top}px` })
      // Made smaller, the long page shows where it is cut off: softly.
      if (!calm.matches && readerNow().view !== 'page') el.style.maskImage = 'linear-gradient(transparent, #000 12%, #000 88%, transparent)'
    }
    /** The fingers rest, or iOS never said that they were lifted: the words fly to their places now, and the page is not left stretched. */
    const rest = () => {
      if (!from) return
      word ??= find(hub.x, hub.y)
      const size = restAt(sizeOf(readerNow()), want)
      land(sizeOf(readerNow()), size, !calm.matches && 'animate' in el)
      from = { gap, size }
      want = size
      resting = true
    }
    const move = (e: Event) => {
      const t = (e as TouchEvent).touches
      if (!from || t.length !== 2) return
      if (e.cancelable) e.preventDefault()
      gap = apart(t)
      if (resting) {
        // A finger is never quite still.
        if (Math.abs(gap / from.gap - 1) < 0.04) return
        from.gap = gap
        resting = false
        glide?.cancel()
        grip()
      }
      const was = restAt(sizeOf(readerNow()), want)
      want = give((from.size * gap) / from.gap)
      if (restAt(sizeOf(readerNow()), want) !== was) haptic('selection')
      stretch()
    }
    const drop = () => {
      from = null
      clearTimeout(lull)
      for (const t of held) for (const k of ['touchmove', 'touchend', 'touchcancel']) t.removeEventListener(k, k === 'touchmove' ? move : end)
      held = []
    }
    const end = () => {
      if (!from) return
      drop()
      if (!resting) settle()
    }
    const start = (e: TouchEvent) => {
      end()
      if (e.touches.length !== 2) return
      if (e.cancelable) e.preventDefault()
      off.current()
      // Caught while still gliding: on from the size it has reached.
      const at = scaleNow()
      cancelAnimationFrame(landing)
      still()
      const [a, b] = [e.touches[0], e.touches[1]]
      const [x, y] = [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2]
      gap = apart(e.touches)
      resting = false
      from = { gap, size: sizeOf(readerNow()) * at }
      want = from.size
      word = find(x, y)
      hub = { x, y }
      grip()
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
      cancelAnimationFrame(landing)
      still()
      el.removeEventListener('touchstart', start)
      el.removeEventListener('gesturestart', own)
    }
  }, [page])
}
