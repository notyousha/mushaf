import { useEffect, useLayoutEffect, useRef, type PointerEvent as RPE, type RefObject } from 'react'
import { haptic } from '../native/shell'
import { slid } from './nav'

/**
 * Where a page let go of settles: 1 on to the next, -1 back to the previous, 0 stays. The next page of a mushaf lies
 * to the left, so a drag to the right brings it in. A flick counts by its speed, a slow drag by its distance.
 */
export function settleTo(dx: number, speed: number, width: number): 1 | -1 | 0 {
  const flick = Math.abs(speed) > 0.35 && Math.sign(speed) === Math.sign(dx) && Math.abs(dx) > 12
  const back = Math.abs(speed) > 0.35 && Math.sign(speed) !== Math.sign(dx)
  if (back || (!flick && Math.abs(dx) < Math.min(width * 0.28, 140))) return 0
  return dx > 0 ? 1 : -1
}

const GLIDE = 'cubic-bezier(0.22, 0.75, 0.25, 1)'
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Turning the printed page with a finger. The pages either side are already drawn, out of sight (`.pg-side`, with
 * `data-side`: how many turns away), so they come in under the finger itself. Swiped fast, the finger runs through
 * pages already drawn and the screen follows once it rests: changing it at every turn held the next swipe up.
 * Everything here writes to the pages' own style: a render, or a variable they inherit, would restyle every word each frame.
 */
export function usePageTurn(root: RefObject<HTMLElement | null>, turn: (d: number) => void, shown: unknown[], drawn: unknown[], onAhead: (by: number) => void, onAim?: (by: number) => void) {
  const drag = useRef<{ x: number; y: number; id: number; on: boolean; from: number; carry: number; dx: number; seen: [number, number][] } | null>(null)
  const run = useRef<{ stop: Animation[]; done: () => void } | null>(null)
  const pages = () => [...(root.current?.querySelectorAll<HTMLElement>(':scope > .qf:not(.pg-held), :scope > .own') ?? [])]

  /** Turns made that the screen has not followed yet. */
  const ahead = useRef(0)
  const idle = useRef(0)
  const wide = () => root.current?.clientWidth ?? 1
  /** Only the page in front and its neighbours are kept painted. */
  const near = () => {
    for (const p of pages()) p.toggleAttribute('data-by', Math.abs(Number(p.dataset.side ?? 0) - ahead.current) <= 1)
  }

  /** Lays each page out of sight a full width away from the one it will take the place of. */
  const place = () => {
    const el = root.current
    if (!el) return
    const all = pages()
    const here = all.filter((p) => !p.dataset.side)
    for (const p of here) for (const k of ['left', 'top', 'width', 'height'] as const) p.style[k] = ''
    const at = here.map((p) => [p.offsetLeft, p.offsetTop, p.offsetWidth, p.offsetHeight, Number(p.dataset.n) % 2])
    for (const p of all) {
      if (!p.dataset.side || !at.length) continue
      const [x, y, w, h] = (at.length > 1 && at.find((a) => a[4] === Number(p.dataset.n) % 2)) || at[0]
      p.style.left = `${x - Number(p.dataset.side) * el.clientWidth}px`
      p.style.top = `${y}px`
      p.style.width = `${w}px`
      p.style.height = `${h}px`
    }
  }
  const still = useRef(0)
  const move = (dx: number) => {
    clearTimeout(still.current)
    // Whatever was missed: a finger on the glass is never quite still, so a page part of the way for this long has none on it.
    if (dx)
      still.current = window.setTimeout(() => {
        if (run.current || !root.current?.hasAttribute('data-turning')) return
        const s = drag.current
        drag.current = null
        if (s?.on) glide(ahead.current * wide() + s.dx, ahead.current * wide(), 0, landed)
        else landed()
      }, 3000)
    for (const p of pages()) p.style.translate = dx ? `${dx}px 0` : ''
  }
  const rest = () => {
    run.current?.stop.forEach((a) => a.cancel())
    run.current = null
    clearTimeout(idle.current)
    ahead.current = 0
    move(0)
    root.current?.removeAttribute('data-turning')
  }
  /** The screen follows to the page the finger has reached. */
  const follow = () => {
    clearTimeout(idle.current)
    const by = ahead.current
    if (!by) return
    slid()
    turn(by)
    // The page did not change after all: never leave it off the screen.
    idle.current = window.setTimeout(() => {
      if (drag.current?.on || !root.current?.hasAttribute('data-turning')) return
      rest()
      onAhead(0)
    }, 700)
  }
  const landed = () => {
    move(ahead.current * wide())
    run.current?.stop.forEach((a) => a.cancel())
    run.current = null
    if (!ahead.current) return rest()
    clearTimeout(idle.current)
    idle.current = window.setTimeout(follow, 220)
  }
  /** The page left behind by a jump, as a picture of itself, until it has slid away. */
  const left = useRef<{ box: HTMLElement; d: number } | null>(null)
  /** Another page is shown (or the same one in another print): it takes its place in the very frame it is drawn. */
  useLayoutEffect(() => {
    // The page the finger had reached is now this one: a swipe under way goes on over it.
    const s = drag.current?.on ? drag.current : null
    rest()
    place()
    if (s) {
      root.current?.setAttribute('data-turning', '')
      near()
      move(s.dx)
    }
    const l = left.current
    const width = root.current?.clientWidth ?? 0
    if (!l) return
    left.current = null
    const how = { duration: 460, easing: GLIDE }
    for (const p of pages()) if (!p.dataset.side) p.animate([{ translate: `${-l.d * width}px 0` }, { translate: '0 0' }], how)
    l.box.animate([{ translate: '0 0' }, { translate: `${l.d * width}px 0` }], { ...how, fill: 'forwards' }).onfinish = () => l.box.remove()
  }, shown)
  // Pages drawn further on, while the last one is still gliding in.
  useLayoutEffect(() => {
    place()
    near()
  }, drawn)
  useEffect(
    () => () => {
      left.current?.box.remove()
      clearTimeout(idle.current)
      clearTimeout(still.current)
    },
    [],
  )
  useEffect(() => {
    if (!root.current || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(place)
    ro.observe(root.current)
    return () => ro.disconnect()
  }, [])

  // A page part of the way with no finger on it: the only finger now down is a new one, or the app was put away.
  useEffect(() => {
    const lost = (e: Event) => {
      const s = drag.current
      if (!s?.on || (e.type === 'touchstart' ? (e as TouchEvent).touches.length > 1 : !document.hidden)) return
      drag.current = null
      glide(ahead.current * wide() + s.dx, ahead.current * wide(), 0, landed)
    }
    addEventListener('touchstart', lost, { capture: true, passive: true })
    document.addEventListener('visibilitychange', lost)
    return () => {
      removeEventListener('touchstart', lost, { capture: true })
      document.removeEventListener('visibilitychange', lost)
    }
  }, [])

  const glide = (from: number, to: number, speed: number, then: () => void) => {
    const all = pages().filter((p) => p.hasAttribute('data-by'))
    if (!all.length || !all[0].animate || calm()) return then()
    const ms = Math.min(360, Math.max(170, Math.abs(to - from) / Math.max(0.9, Math.abs(speed)) + 60))
    const stop = all.map((p) => p.animate([{ translate: `${from}px 0` }, { translate: `${to}px 0` }], { duration: ms, easing: GLIDE, fill: 'forwards' }))
    let over = false
    const done = () => {
      if (over || run.current?.stop !== stop) return
      over = true
      then()
    }
    run.current = { stop, done }
    stop[0].onfinish = done
    // Its end may never be told: the page it ran on can be gone by then.
    setTimeout(done, ms + 200)
  }
  /** Whether there is a page drawn on that side to bring in. */
  const has = (d: number) => !!root.current?.querySelector(`:scope > [data-side="${d}"]`)

  return {
    /** Goes to a page further off (the picker, an arrow key, the voice): this one slides out and that one in, as in a swipe. */
    jump(d: 1 | -1, go: () => void) {
      const el = root.current
      const here = pages().filter((p) => !p.dataset.side)
      if (el && here.length && 'animate' in here[0] && !calm()) {
        rest()
        el.querySelectorAll(':scope > .qf-left').forEach((x) => x.remove())
        const box = document.createElement('div')
        box.className = 'qf-left'
        box.setAttribute('aria-hidden', 'true')
        for (const p of here) {
          const copy = p.cloneNode(true) as HTMLElement
          Object.assign(copy.style, { position: 'absolute', margin: '0', left: `${p.offsetLeft}px`, top: `${p.offsetTop}px`, width: `${p.offsetWidth}px`, height: `${p.offsetHeight}px` })
          copy.querySelectorAll('[data-k]').forEach((w) => w.removeAttribute('data-k'))
          box.append(copy)
        }
        el.append(box)
        left.current = { box, d }
        // The page did not change after all: the picture never stays over it.
        setTimeout(() => {
          if (left.current?.box !== box) return
          left.current = null
          box.remove()
        }, 1500)
      }
      go()
    },
    down(e: RPE) {
      // A second finger, or the edge of a palm: the swipe stays the first one's. Forgotten here, its page stood still part of the way.
      if (!e.isPrimary) return
      // The end of the last touch never came: its page goes back to its place.
      if (drag.current?.on) this.cancel()
      const s = (drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, from: 0, carry: 0, dx: 0, seen: [] })
      // Swiped fast, the page the finger came down on is taken away under it, and the iPhone then tells only that page that the
      // finger has gone: this one stood still part of the way (owner, 26 December). So it is asked too, as in pinch.ts.
      const on = e.pointerType === 'mouse' ? null : (e.target as Element | null)
      const gone = (t: Event) => {
        const { touches, targetTouches, changedTouches } = t as TouchEvent
        // Its own fingers only: with another still down elsewhere (a thumb on the edge) this one's end was passed over, and is told once.
        if ((targetTouches ?? touches).length) return
        for (const k of ['touchend', 'touchcancel']) on?.removeEventListener(k, gone)
        // After the pointer's own end, which knows best.
        setTimeout(() => {
          if (drag.current !== s) return
          if (t.type === 'touchend' && changedTouches[0]) this.up({ pointerId: s.id, clientX: changedTouches[0].clientX, timeStamp: t.timeStamp })
          else this.cancel()
          drag.current = null
        }, 60)
      }
      for (const k of ['touchend', 'touchcancel']) on?.addEventListener?.(k, gone)
    },
    move(e: RPE) {
      const s = drag.current
      if (!s || s.id !== e.pointerId) return
      const x = e.clientX - s.x
      if (!s.on) {
        if (Math.abs(x) < 9 || Math.abs(x) < Math.abs(e.clientY - s.y) * 1.2 || !pages().length) return
        s.on = true
        // From here, not from the first touch: the page would jump the nine pixels it took to be sure.
        s.from = x
        clearTimeout(idle.current)
        // A page still gliding in is caught where it is.
        const p = run.current && pages().find((q) => q.hasAttribute('data-by'))
        if (p) s.carry = (parseFloat(getComputedStyle(p).translate) || 0) - ahead.current * wide()
        run.current?.stop.forEach((a) => a.cancel())
        run.current = null
        if (!ahead.current) place()
        near()
        root.current!.setAttribute('data-turning', '')
        root.current!.setPointerCapture?.(e.pointerId)
      }
      const d = x - s.from + s.carry
      s.dx = !d || has(ahead.current + Math.sign(d)) ? d : d * 0.22
      s.seen = [...s.seen.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]]
      move(ahead.current * wide() + s.dx)
    },
    /** True when the release has been dealt with here. */
    up(e: Pick<RPE, 'pointerId' | 'clientX' | 'timeStamp'>): boolean {
      const s = drag.current
      if (s && s.id !== e.pointerId) return s.on
      drag.current = null
      if (!s?.on) return false
      const [t, x] = s.seen[0] ?? [e.timeStamp, e.clientX]
      const speed = e.timeStamp - t > 8 ? (e.clientX - x) / (e.timeStamp - t) : 0
      const width = wide()
      const to = settleTo(e.clientX - s.x, speed, width)
      const from = ahead.current * width + s.dx
      if (to && !has(ahead.current + to)) {
        // The pages beside it are not drawn yet, or the book ends here: the caller turns it, if there is one.
        if (!ahead.current) {
          rest()
          return false
        }
        ahead.current += to
        onAim?.(ahead.current)
        follow()
        return true
      }
      if (to) haptic('light')
      ahead.current += to
      near()
      glide(from, ahead.current * width, speed, landed)
      if (to) onAim?.(ahead.current)
      // After the glide has begun: it runs without the app, which has this time to draw the page after next.
      if (to) requestAnimationFrame(() => requestAnimationFrame(() => ahead.current && onAhead(ahead.current)))
      return true
    },
    /** `now`: two fingers are on the page. The turns already made are made at once, not in the middle of the zoom. */
    cancel(now = false) {
      const s = drag.current
      drag.current = null
      if (now && (s?.on || run.current || ahead.current)) {
        run.current?.stop.forEach((a) => a.cancel())
        run.current = null
        if (!ahead.current) return rest()
        move(ahead.current * wide())
        return follow()
      }
      if (s?.on) glide(ahead.current * wide() + s.dx, ahead.current * wide(), 0, landed)
    },
  }
}
