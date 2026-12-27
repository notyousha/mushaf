import { useSyncExternalStore } from 'react'
import { beneathPicture, isNativeShell } from '../native/shell'
import { lsKey, lsPut } from '../storage/ns'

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
let paper: string | null = null
let veiled = false
const paint = () => {
  shown = currentTheme()
  if (has) {
    document.documentElement.dataset.v2Theme = shown
    // "only": some Android browsers darken a page that merely says light, and leave the Quran's own letters dark on it.
    document.documentElement.style.colorScheme = shown === 'dark' ? 'dark' : 'only light'
  }
  tint()
}
/** What the phone draws behind its clock: the screen's own ground, or the paper while a page is open. */
function tint() {
  if (!has) return
  document.documentElement.style.background = paper ?? ''
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', veiled ? (shown === 'dark' ? '#050506' : '#f7f1e4') : paper ?? (shown === 'dark' ? '#0a0c10' : '#f4eee2'))
}
/** The opening's ground runs up behind the phone's clock while it shows. */
export function veilEdge(on: boolean) {
  veiled = on
  tint()
}
export function tintEdge(colour: string | null) {
  paper = colour
  tint()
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
  const vt = (document as Document & { startViewTransition?: (f: () => void | Promise<void>) => { ready: Promise<void>; finished: Promise<void> } }).startViewTransition
  const now = () => {
    paint()
    emit()
  }
  // In the iPhone app Apple's glass changes at once and the page's sweep came after it, a flicker: one picture fades over both.
  if (isNativeShell()) return beneathPicture(now)
  if (!vt || matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.nav) return now()
  const sweep = (swap?: () => void) => {
    if (root.dataset.nav) return now()
    const mine = (root.dataset.sweep = after === 'light' ? 'dawn' : 'dusk')
    // At once, not after a wait: WebKit goes on showing the page meanwhile, so the new theme flashed up before its own sweep.
    const t = vt.call(document, () => {
      now()
      swap?.()
    })
    // Cut short by the next one, it rejects `ready`: expected, not an error.
    t.ready.catch(() => {})
    return t.finished
      .catch(() => {})
      .finally(() => {
        if (root.dataset.sweep === mine) delete root.dataset.sweep
      })
  }
  // WebKit photographs the live scene as blank, a flash as the sweep opens (filmed, 22 Dec 2026): two pictures of it, one in
  // each theme, stand in meanwhile.
  if (!/Apple/.test(navigator.vendor) || !liveScenes.size) return void sweep()
  const stills: { host: HTMLElement; was: HTMLImageElement; next: HTMLImageElement }[] = []
  const prepare = async (show: LiveScene) => {
    const [was, next] = [show(before === 'light'), show(after === 'light')]
    if (was && next) stills.push({ host: was.host, was: await imageOf(was.picture), next: await imageOf(next.picture) })
  }
  void Promise.all([...liveScenes].map(prepare))
    .then(
      () => {
        for (const { host, was, next } of stills) {
          next.style.opacity = '0'
          host.append(was, next)
          host.dataset.held = ''
        }
        return sweep(() => {
          for (const { was, next } of stills) {
            next.style.opacity = ''
            was.remove()
          }
        })
      },
      now,
    )
    .finally(() => {
      for (const { host, was, next } of stills) {
        delete host.dataset.held
        for (const i of [was, next]) {
          i.remove()
          URL.revokeObjectURL(i.src)
        }
      }
    })
}

type LiveScene = (light: boolean) => { host: HTMLElement; picture: HTMLCanvasElement } | null
/** The live scenes on the page, each able to give a picture of itself in either theme (HaramainScene). */
export const liveScenes = new Set<LiveScene>()
async function imageOf(c: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r))
  if (!blob) throw new Error('no picture')
  const img = new Image()
  img.alt = ''
  img.className = 'hr-held'
  img.src = URL.createObjectURL(blob)
  await img.decode()
  return img
}

export function setThemePref(p: ThemePref) {
  apply(() => {
    pref = p
    if (p === 'auto') localStorage.removeItem(KEY)
    else lsPut(KEY, p)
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
