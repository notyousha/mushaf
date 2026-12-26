import { useEffect, useRef, type ReactNode } from 'react'
import { useBackCloses } from './backCloses'
import { useDialogFocus } from './dialogFocus'
import { Glass } from './glass'
import { t } from './words'

const SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)' // iOS sheet curve, for the exit; entry uses --spring-sheet in CSS
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A bottom sheet that leaves the way it came. Drag it down and it follows the
 * finger 1:1 (rubber-banding upwards); let go and Apple's momentum projection
 * decides: past a third of its height, it closes, otherwise it springs home.
 */
export function Sheet({ label, onClose, done, children }: { label: string; onClose: () => void; done?: string; children: ReactNode }) {
  const el = useRef<HTMLDivElement | null>(null)
  const scrim = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ y0: number; last: number; t: number; v: number; dy: number; from: number } | null>(null)
  const closing = useRef(false)
  useDialogFocus(el)

  const close = (from = 0, v = 0) => {
    if (closing.current) return
    closing.current = true
    const s = el.current
    if (!s || reduced()) return onClose()
    const h = s.offsetHeight
    // Faster flicks leave faster, never slower than the finger.
    const ms = Math.max(160, Math.min(380, ((h - from) / Math.max(v, 0.6)) * 1.1))
    scrim.current?.animate({ backgroundColor: 'transparent' }, { duration: ms, fill: 'forwards' })
    s.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${h + 24}px)` }], { duration: ms, easing: SHEET_EASE, fill: 'forwards' }).onfinish = onClose
  }

  useBackCloses(true, () => close())

  /** Let go of short of closing: it springs back up. */
  const home = (s: HTMLElement, from: number) => {
    s.style.transform = ''
    if (from && !reduced()) s.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], { duration: 380, easing: SHEET_EASE })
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
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, a, input, textarea, summary, [data-scroll]')) return
          // A long sheet scrolls its body instead; it is dragged down by the grabber and the Done row.
          const body = (e.target as HTMLElement).closest('.sh-sheet-body')
          if (body && body.scrollHeight > body.clientHeight) return
          if (closing.current || !e.isPrimary) return
          const s = e.currentTarget
          // Caught while it still rises or springs home: held where it is, not snapped to its place.
          const at = new DOMMatrixReadOnly(getComputedStyle(s).transform).m42
          s.style.animation = 'none'
          s.getAnimations().forEach((a) => a.cancel())
          s.style.transform = at ? `translateY(${at}px)` : ''
          drag.current = { y0: e.clientY - at, last: e.clientY, t: performance.now(), v: 0, dy: at, from: at }
          s.setPointerCapture(e.pointerId)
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
          // Held still before letting go: the last speed seen is not the finger's any more.
          if (performance.now() - d.t > 80) d.v = 0
          const projected = d.dy + ((d.v * 1000) / 1000) * (0.998 / (1 - 0.998))
          if (d.dy > d.from && projected > s.offsetHeight / 3) return close(d.dy, Math.max(d.v, 0))
          home(s, d.dy)
        }}
        onPointerCancel={(e) => {
          const d = drag.current
          drag.current = null
          if (d) home(e.currentTarget, d.dy)
        }}
      >
        <span className="sh-grab" aria-hidden="true" />
        <div className="sh-sheet-body">{children}</div>
        <button className="sh-sheet-close press" onClick={() => close()}>
          {done ?? t('Done')}
        </button>
      </Glass>
    </div>
  )
}
