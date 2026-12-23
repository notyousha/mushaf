import { useRef, useState, type DragEvent, type PointerEvent as RPE } from 'react'
import { haptic } from '../native/shell'

/**
 * A horizontal drag (the player artwork, the mini player): the element follows the finger, and past a third of its width or on a flick it
 * changes surah (left for the next, as pages turn in a list); otherwise it springs back.
 */
export function useSwipe(onSwipe: (dir: number) => void) {
  const [dx, setDx] = useState(0)
  const st = useRef<{ x: number; y: number; t: number; id: number; on: boolean } | null>(null)
  const end = (x: number) => {
    const s = st.current
    st.current = null
    if (!s?.on) return setDx(0)
    const d = x - s.x
    const v = d / Math.max(1, performance.now() - s.t)
    setDx(0)
    if (Math.abs(d) > 90 || Math.abs(v) > 0.6) {
      haptic('light')
      onSwipe(Math.sign(d))
    }
  }
  return {
    dx,
    handlers: {
      // A mouse pulling a link or a picture starts the browser's own drag, which ends ours and carries a square ghost of it.
      onDragStart: (e: DragEvent) => e.preventDefault(),
      onPointerDown: (e: RPE) => {
        st.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, on: false }
      },
      onPointerMove: (e: RPE) => {
        const s = st.current
        if (!s || s.id !== e.pointerId) return
        const d = e.clientX - s.x
        if (!s.on && Math.abs(d) > 8 && Math.abs(d) > Math.abs(e.clientY - s.y)) {
          s.on = true
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }
        if (s.on) setDx(d * (Math.abs(d) > 140 ? 0.6 : 1))
      },
      onPointerUp: (e: RPE) => end(e.clientX),
      onPointerCancel: () => {
        st.current = null
        setDx(0)
      },
    },
  }
}
