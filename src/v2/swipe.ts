import { useRef, useState, type DragEvent, type PointerEvent as RPE } from 'react'
import { haptic } from '../native/shell'

/** Whether a drag let go of counts as a swipe: far enough, or a flick still moving the way it went. */
export const swiped = (d: number, speed: number) => Math.abs(d) > 90 || (Math.abs(speed) > 0.5 && Math.abs(d) > 12 && Math.sign(speed) === Math.sign(d))

/**
 * A horizontal drag (the player artwork, the mini player): the element follows the finger, and past a third of its width or on a flick it
 * changes surah (left for the next, as pages turn in a list); otherwise it springs back.
 * The finger writes to the element's own style: kept in state, each move drew the whole app again.
 * `onSwipe` returns true when what the element shows has changed, and the new one then comes in from its side.
 */
export function useSwipe(onSwipe: (dir: number) => boolean | void, pull = 1) {
  /** Which way it is being pulled: 0 at rest. Changes once in a drag, not with every move. */
  const [dir, setDir] = useState(0)
  const st = useRef<{ x: number; y: number; id: number; on: boolean; el: HTMLElement; seen: [number, number][] } | null>(null)
  const rest = (el?: HTMLElement) => {
    if (el) el.style.translate = ''
    setDir(0)
  }
  return {
    dir,
    handlers: {
      // A mouse pulling a link or a picture starts the browser's own drag, which ends ours and carries a square ghost of it.
      onDragStart: (e: DragEvent) => e.preventDefault(),
      onPointerDown: (e: RPE) => {
        if (e.isPrimary) st.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, el: e.currentTarget as HTMLElement, seen: [] }
      },
      onPointerMove: (e: RPE) => {
        const s = st.current
        if (!s || s.id !== e.pointerId) return
        // A mouse let go outside, before it had pulled far enough to be ours.
        if (!e.buttons) return void (st.current = null)
        const d = e.clientX - s.x
        if (!s.on && Math.abs(d) > 8 && Math.abs(d) > Math.abs(e.clientY - s.y)) {
          s.on = true
          s.el.setPointerCapture(e.pointerId)
        }
        if (!s.on) return
        s.seen = [...s.seen.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]]
        // Past 140 px it resists, from there on: scaled as a whole it jumped back by 56 px at that point.
        const over = Math.max(0, Math.abs(d) - 140)
        s.el.style.translate = `${(d - Math.sign(d) * over * 0.4) * pull}px 0`
        setDir(Math.sign(d))
      },
      onPointerUp: (e: RPE) => {
        const s = st.current
        if (!s || s.id !== e.pointerId) return
        st.current = null
        if (!s.on) return
        const d = e.clientX - s.x
        // The speed at the end, not the average: a finger that stopped before letting go did not flick.
        const [t, x] = s.seen.find(([at]) => e.timeStamp - at < 90) ?? [e.timeStamp, e.clientX]
        const speed = e.timeStamp - t > 8 ? (e.clientX - x) / (e.timeStamp - t) : 0
        rest(s.el)
        if (!swiped(d, speed)) return
        haptic('light')
        const from = -Math.sign(d) * Math.min(160, s.el.offsetWidth * 0.5)
        if (onSwipe(Math.sign(d)) && s.el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          s.el.animate([{ translate: `${from}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
      },
      onPointerCancel: () => {
        const s = st.current
        st.current = null
        if (s?.on) rest(s.el)
      },
    },
  }
}
