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
  const vt = (document as Document & { startViewTransition?: (f: () => void | Promise<void>) => { finished: Promise<void> } }).startViewTransition
  const now = () => {
    paint()
    emit()
  }
  if (!vt || matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.nav) return now()
  const sweep = (stills: Still[]) => {
    if (root.dataset.nav) return now()
    const mine = (root.dataset.sweep = after === 'light' ? 'dawn' : 'dusk')
    const t = vt.call(document, async () => {
      now()
      // The scene recolours in an effect of that render; then its picture is taken again.
      if (stills.length) await new Promise((r) => setTimeout(r)).then(() => Promise.all(stills.map((x) => x.take()))).catch(() => {})
    })
    return t.finished
      .catch(() => {})
      .finally(() => {
        if (root.dataset.sweep === mine) delete root.dataset.sweep
      })
  }
  // WebKit photographs the live scene as blank, a flash as the sweep opens (filmed, 22 Dec 2026): a picture of it stands in meanwhile.
  if (!/Apple/.test(navigator.vendor)) return void sweep([])
  const stills = [...document.querySelectorAll<HTMLCanvasElement>('.hr-canvas')].map(stillOf)
  void Promise.all(stills.map((x) => x.take()))
    .then(() => sweep(stills), now)
    .finally(() => stills.forEach((x) => x.done()))
}

type Still = { take: () => Promise<void>; done: () => void }
/** A picture laid exactly over a live canvas, which hides until `done`. */
function stillOf(canvas: HTMLCanvasElement): Still {
  const img = new Image()
  img.alt = ''
  img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
  const copy = document.createElement('canvas')
  // A little over half the sharpness: it shows for a second, moving, and is quick to encode.
  copy.width = Math.max(1, Math.round(canvas.width * 0.6))
  copy.height = Math.max(1, Math.round(canvas.height * 0.6))
  const c = copy.getContext('2d')
  return {
    take: async () => {
      if (!c) throw new Error('no 2d canvas')
      c.clearRect(0, 0, copy.width, copy.height)
      c.drawImage(canvas, 0, 0, copy.width, copy.height)
      const blob = await new Promise<Blob | null>((r) => copy.toBlob(r))
      if (!blob) throw new Error('no picture')
      const old = img.src
      img.src = URL.createObjectURL(blob)
      await img.decode()
      if (old) URL.revokeObjectURL(old)
      if (!img.isConnected) canvas.after(img)
      canvas.style.visibility = 'hidden'
    },
    done: () => {
      canvas.style.visibility = ''
      img.remove()
      URL.revokeObjectURL(img.src)
    },
  }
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
