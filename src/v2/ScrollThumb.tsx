import { useEffect, useRef } from 'react'
import { haptic } from '../native/shell'

/** Clear of the top bar and of the dock. */
const TOP = 72
const BOTTOM = 112
const H = 52

/**
 * iOS's grabbable scroll indicator. On a long page a thin bar shows on the trailing
 * edge while it scrolls; press it and it swells into a glass capsule that you drag to
 * fly through the page, then it fades once the page is still.
 *
 * Positions are written straight to the element on each scroll, so a scroll never
 * re-renders React.
 */
export function ScrollThumb() {
  const thumb = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const t = thumb.current
    const root = document.scrollingElement as HTMLElement | null
    if (!t || !root) return
    let idle = 0
    let drag: { y: number; top: number } | null = null
    // offsetTop includes the notch's safe area, which a constant here would not.
    const travel = () => Math.max(1, innerHeight - t.offsetTop - BOTTOM - H)
    const max = () => root.scrollHeight - innerHeight
    const place = () => {
      const m = max()
      // Only pages several screens long earn one, as on iOS.
      const long = m > innerHeight * 2
      t.classList.toggle('long', long)
      if (long) t.style.translate = `0 ${(Math.min(Math.max(root.scrollTop / m, 0), 1) * travel()).toFixed(1)}px`
      return long
    }
    const rest = () => {
      clearTimeout(idle)
      idle = window.setTimeout(() => t.classList.remove('show'), 1300)
    }
    const onScroll = () => {
      if (!place()) return
      t.classList.add('show')
      if (!drag) rest()
    }
    const down = (e: PointerEvent) => {
      if (!t.classList.contains('show')) return
      e.preventDefault()
      t.setPointerCapture(e.pointerId)
      drag = { y: e.clientY, top: root.scrollTop }
      clearTimeout(idle)
      t.classList.add('grab')
      haptic('light')
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      root.scrollTop = drag.top + ((e.clientY - drag.y) / travel()) * max()
    }
    const up = () => {
      if (!drag) return
      drag = null
      t.classList.remove('grab')
      rest()
    }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', place)
    t.addEventListener('pointerdown', down)
    t.addEventListener('pointermove', move)
    t.addEventListener('pointerup', up)
    t.addEventListener('pointercancel', up)
    return () => {
      clearTimeout(idle)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', place)
    }
  }, [])

  return <div ref={thumb} className="sthumb" style={{ top: `calc(env(safe-area-inset-top) + ${TOP}px)`, height: H }} aria-hidden="true" />
}
