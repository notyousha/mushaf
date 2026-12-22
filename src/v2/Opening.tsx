import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'

import { openingSound } from './sounds'

/**
 * The opening: once per launch, gold points drift in from a scattered field and gather into a ring (the
 * Haramain scene's own language), the Al Mauiza wordmark warms up inside it like a neon sign, then the whole veil lifts
 * away. About 2.5 s; a tap skips it; Reduce Motion gets a short fade. Purely visual: the app loads beneath.
 */
const KEY = 'v2-opened'
const DOTS = 56

// Decided once, when the app loads, not when the component mounts: the shell mounts its tree more than once
// while starting, and a second mount used to read the flag the first had just written and drop the veil
// a moment after it appeared, which was the flicker on every launch.
const FIRST = (() => {
  try {
    // Not under automation (the CI screenshots), which would capture the veil instead of the page.
    const first = !navigator.webdriver && !sessionStorage.getItem(KEY)
    sessionStorage.setItem(KEY, '1')
    return first
  } catch {
    return false
  }
})()
/** When the veil first showed; a later mount carries on from there. */
let shownAt: number | null = null
const LENGTH = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 800 : 2900

export function Opening() {
  const [on, setOn] = useState(() => FIRST && (shownAt === null || performance.now() - shownAt < LENGTH))
  // The page's own first-frame ground (index.html #boot) steps aside once this is mounted (the veil, or the app itself).
  useLayoutEffect(() => document.getElementById('boot')?.remove(), [])
  useEffect(() => {
    if (!on) return
    if (shownAt === null) {
      shownAt = performance.now()
      openingSound(shownAt + 1200)
    }
    const t = setTimeout(() => setOn(false), Math.max(0, LENGTH - (performance.now() - shownAt)))
    return () => clearTimeout(t)
  }, [on])
  if (!on) return null
  return (
    <div className="op" aria-hidden="true" onClick={() => (openingSound(performance.now() + 500, true), setOn(false))}>
      <div className="op-ring">
        {Array.from({ length: DOTS }, (_, i) => {
          const a = (i / DOTS) * Math.PI * 2
          // Each point starts somewhere in a wide field (fixed per index, so every launch looks alike).
          const sx = Math.sin(i * 12.9898) * 180
          const sy = Math.cos(i * 78.233) * 260
          return <i key={i} style={{ '--x': `${Math.cos(a) * 92}px`, '--y': `${Math.sin(a) * 92}px`, '--sx': `${sx}px`, '--sy': `${sy}px`, '--d': `${(i % 14) * 22}ms` } as CSSProperties} />
        })}
        {/* The wordmark as a mask over a gold fill, so it can light up like neon in either theme. */}
        <span className="op-mark" style={{ '--mark': `url(${import.meta.env.BASE_URL}wordmark-cairo.png)` } as CSSProperties} />
      </div>
      <p className="op-name">Al Mauiza · Al Quran</p>
    </div>
  )
}
