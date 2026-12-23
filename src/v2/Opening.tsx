import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'

import { loadOpeningSound, openingSound, soundsOn } from './sounds'
import { veilEdge } from './theme'

/**
 * The opening, once per launch: the logo's book swings open on its spine and gold light runs round the ribbon. The
 * Arabic name rises beneath; on a wide screen the book first settles into the English one as its M. Under three seconds, over the loading app; a tap ends
 * it; Reduce Motion gets the finished name and a short fade. The beats are in opening.css and scripts/make-opening-sound.py.
 */
const KEY = 'v2-opened'
const file = (name: string) => `${import.meta.env.BASE_URL}${name}`
const ART = ['mauiza-mark.webp', 'mauiza-word.webp', 'mauiza-arabic.webp'].map(file)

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
const CALM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** As opening.css: the phone's opening is the book and the Arabic name, and shorter. */
const WIDE = typeof matchMedia !== 'undefined' && matchMedia('(min-width: 900px)').matches
const LENGTH = CALM ? 1100 : WIDE ? 2900 : 2500
/** When the book began to open; a later mount carries on from there. */
let startedAt: number | null = null
/** The pictures drawn and ready, so the book never opens half painted; after a moment it goes on without them. */
const ready = FIRST
  ? Promise.race([
      Promise.all(ART.map((src) => Object.assign(new Image(), { src }).decode?.().catch(() => {}))),
      new Promise((r) => setTimeout(r, 900)),
    ])
  : null
if (FIRST && soundsOn()) loadOpeningSound(file('opening.mp3'))

export function Opening() {
  const [on, setOn] = useState(() => FIRST && (startedAt === null || performance.now() - startedAt < LENGTH))
  const [from, setFrom] = useState(startedAt)
  const [out, setOut] = useState(false)
  // The page's own first-frame ground (index.html #boot) steps aside once this is mounted (the veil, or the app itself).
  useLayoutEffect(() => document.getElementById('boot')?.remove(), [])
  useEffect(() => {
    if (!on) return
    veilEdge(true)
    let gone = false
    let end = 0
    void ready?.then(() => {
      if (gone) return
      if (startedAt === null) {
        startedAt = performance.now()
        if (!CALM) openingSound(startedAt)
      }
      setFrom(startedAt)
      end = window.setTimeout(() => setOn(false), Math.max(0, LENGTH - (performance.now() - startedAt)))
    })
    return () => {
      gone = true
      veilEdge(false)
      clearTimeout(end)
    }
  }, [on])
  if (!on) return null
  const skip = () => {
    openingSound(startedAt ?? performance.now(), true)
    setOut(true)
    setTimeout(() => setOn(false), 260)
  }
  return (
    <div className={`op${out ? ' out' : ''}`} aria-hidden="true" onClick={out ? undefined : skip} style={from === null ? undefined : ({ '--t': `${Math.round(from - performance.now())}ms`, '--mark': `url(${ART[0]})`, '--word': `url(${ART[1]})` } as CSSProperties)}>
      {from !== null && (
        <div className="op-name">
          <i className="op-al" />
          <i className="op-rest" />
          <div className="op-book">
            <i className="op-glow" />
            <i className="op-half" />
            <i className="op-half right" />
            <i className="op-whole" />
            <i className="op-seam" />
            <span className="op-shine">
              <i />
            </span>
          </div>
          <img className="op-ar" src={ART[2]} alt="" />
        </div>
      )}
    </div>
  )
}
