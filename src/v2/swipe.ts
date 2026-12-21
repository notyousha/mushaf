import { useRef, useState, type PointerEvent as RPE } from 'react'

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
    if (Math.abs(d) > 90 || Math.abs(v) > 0.6) onSwipe(Math.sign(d))
  }
  return {
    dx,
    handlers: {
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

/** Previous or next surah by this reciter; disabled, with the reason in its label, past either end of what he released. */
function SurahArrow({ dir, to, onGo }: { dir: 'prev' | 'next'; to: { surah: number; name: string } | null; onGo: (surah: number) => void }) {
  const label = to ? `${dir === 'prev' ? 'Previous' : 'Next'} surah: ${to.name}` : dir === 'prev' ? 'No earlier surah from this reciter' : 'No later surah from this reciter'
  return (
    <button className="pl-surah press" disabled={!to} onClick={() => to && onGo(to.surah)} aria-label={label} title={label}>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={dir === 'next' ? { transform: 'scaleX(-1)' } : undefined}>
        <path d="M6 5h2v14H6zM20 5v14L9.5 12z" />
      </svg>
    </button>
  )
}
