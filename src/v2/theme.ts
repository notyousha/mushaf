import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'

/**
 * The 2.0 theme: Auto (the phone's setting), Light ("Mushaf paper") or Dark (night).
 * The resolved theme sits on <html data-v2-theme>, so tokens.css and the view-transition
 * layers (which hang off <html>) both see it. Changing it sweeps like dawn or dusk (transitions.css).
 */
export type ThemePref = 'auto' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = lsKey('v2-theme')
const DARK_Q = '(prefers-color-scheme: dark)'
const has = typeof window !== 'undefined' && typeof matchMedia !== 'undefined'

let pref: ThemePref = (() => {
  const v = has ? localStorage.getItem(KEY) : null
  return v === 'light' || v === 'dark' ? v : 'auto'
})()
const subs = new Set<() => void>()

export const resolve = (p: ThemePref, phoneDark: boolean): Theme => (p === 'auto' ? (phoneDark ? 'dark' : 'light') : p)
const phoneDark = () => has && matchMedia(DARK_Q).matches
export const currentTheme = (): Theme => resolve(pref, phoneDark())
export const themePref = (): ThemePref => pref

let shown: Theme = currentTheme()
const paint = () => {
  shown = currentTheme()
  if (has) document.documentElement.dataset.v2Theme = shown
}
paint()

const emit = () => subs.forEach((f) => f())

/** Applies a change, as a dawn (to light) or dusk (to dark) sweep where View Transitions exist and motion is allowed. */
const apply = (change: () => void) => {
  // `shown`, not currentTheme(): when the phone itself turns dark, the query has already changed.
  const before = shown
  change()
  const after = currentTheme()
  if (before === after || !has) return emit()
  const root = document.documentElement
  const vt = (document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } }).startViewTransition
  // WebKit photographs the live scene as blank, so the sweep opened with a flash (filmed, 22 Dec 2026): there the colours simply change.
  const webkit = typeof navigator !== 'undefined' && /Apple/.test(navigator.vendor)
  if (!vt || webkit || matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.nav) {
    paint()
    return emit()
  }
  const mine = (root.dataset.sweep = after === 'light' ? 'dawn' : 'dusk')
  const t = vt.call(document, () => {
    paint()
    emit()
  })
  t.finished.catch(() => {}).finally(() => {
    if (root.dataset.sweep === mine) delete root.dataset.sweep
  })
}

export function setThemePref(p: ThemePref) {
  apply(() => {
    pref = p
    if (p === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, p)
  })
}

/** The icon's tap: the opposite of what shows now, kept as an explicit choice. */
export const toggleTheme = () => setThemePref(currentTheme() === 'dark' ? 'light' : 'dark')

if (has) matchMedia(DARK_Q).addEventListener('change', () => pref === 'auto' && apply(() => {}))

const subscribe = (f: () => void) => {
  subs.add(f)
  return () => subs.delete(f)
}
export const useTheme = (): Theme => useSyncExternalStore(subscribe, currentTheme, () => 'dark')
export const useThemePref = (): ThemePref => useSyncExternalStore(subscribe, themePref, () => 'auto')
