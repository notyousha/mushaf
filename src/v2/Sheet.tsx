import { useEffect, useRef, type ReactNode } from 'react'
import { Glass } from './glass'

const SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)' // iOS sheet curve, for the exit; entry uses --spring-sheet in CSS
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A bottom sheet that leaves the way it came. Drag it down and it follows the
 * finger 1:1 (rubber-banding upwards); let go and Apple's momentum projection
 * decides: past a third of its height, it closes, otherwise it springs home.
 */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const el = useRef<HTMLDivElement | null>(null)
  const scrim = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ y0: number; last: number; t: number; v: number; dy: number } | null>(null)
  const closing = useRef(false)

  const close = (from = 0, v = 0) => {
    if (closing.current) return
    closing.current = true
    const s = el.current
    if (!s || reduced()) return onClose()
    const h = s.offsetHeight
    // Faster flicks leave faster, never slower than the finger.
    const ms = Math.max(160, Math.min(380, ((h - from) / Math.max(v, 0.6)) * 1.1))
    scrim.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' })
    s.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${h + 24}px)` }], { duration: ms, easing: SHEET_EASE, fill: 'forwards' }).onfinish = onClose
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  return (
    <div ref={scrim} className="sh-scrim" onClick={() => close()}>
      <Glass
        radius={34}
        elRef={el}
        className="sh-sheet"
        role="dialog"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, a, input')) return
          // A long sheet scrolls its body instead; it is dragged down by the grabber and the Done row.
          const body = (e.target as HTMLElement).closest('.sh-sheet-body')
          if (body && body.scrollHeight > body.clientHeight) return
          drag.current = { y0: e.clientY, last: e.clientY, t: performance.now(), v: 0, dy: 0 }
          e.currentTarget.setPointerCapture(e.pointerId)
          e.currentTarget.style.animation = 'none'
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const now = performance.now()
          d.v = (e.clientY - d.last) / Math.max(1, now - d.t) // px per ms
          d.last = e.clientY
          d.t = now
          const raw = e.clientY - d.y0
          // Upwards there is nothing more: resist instead of stopping hard.
          d.dy = raw >= 0 ? raw : (raw * 0.55 * 300) / (300 + 0.55 * -raw)
          e.currentTarget.style.transform = `translateY(${d.dy}px)`
        }}
        onPointerUp={(e) => {
          const d = drag.current
          drag.current = null
          if (!d) return
          const s = e.currentTarget
          const projected = d.dy + ((d.v * 1000) / 1000) * (0.998 / (1 - 0.998))
          if (projected > s.offsetHeight / 3) return close(d.dy, Math.max(d.v, 0))
          s.style.transform = ''
          if (d.dy) s.animate([{ transform: `translateY(${d.dy}px)` }, { transform: 'translateY(0)' }], { duration: 380, easing: SHEET_EASE })
        }}
        onPointerCancel={(e) => {
          drag.current = null
          e.currentTarget.style.transform = ''
        }}
      >
        <span className="sh-grab" aria-hidden="true" />
        <div className="sh-sheet-body">{children}</div>
        <button className="sh-sheet-close press" onClick={() => close()}>
          Done
        </button>
      </Glass>
    </div>
  )
}
