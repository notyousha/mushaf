import { lsKey, lsPut } from '../storage/ns'

/**
 * Talking to a native shell, when there is one.
 *
 * Apple's Liquid Glass is native-only: no web view can reach `.glassEffect()`
 * or `UIGlassEffect`, and no CSS approximates its refraction honestly. The way
 * to have the real thing is to let a native tab bar own the bottom of the
 * screen and have the web content stand down — which is what this exists for.
 *
 * Running in a browser, `isNativeShell()` is false and the app draws its own
 * glass dock. Running inside a native wrapper that has declared itself, the
 * web dock hides, the app pads itself clear of the native bar, and the state
 * the native side needs — which tab is selected, what is playing — is pushed
 * across so its tab bar and bottom accessory can render it.
 *
 * The contract is deliberately tiny and one-way. Nothing here waits on the
 * native side, so the app is never blocked by a shell that is missing or a
 * version that has not caught up.
 */

export type NowPlaying = {
  surah: number
  title: string
  reciter: string
  artwork: string | null
  playing: boolean
  /** 0–1, for the accessory's progress line. */
  progress: number
}

type Bridge = {
  /** Set by the shell so the web side knows to stand down. */
  ready?: boolean
  /** Height in CSS pixels the native bar occupies at the bottom. */
  insetBottom?: number
  postMessage?: (message: string) => void
  /** The shell draws the bars, switches and sliders too (src/native/glass.ts). */
  glass?: boolean
  /** Its glass can take the place of the web's at once, when a screen has slid in (glass.ts, lent). */
  slides?: boolean
  /** It has clear glass that lets the finger through (glass.ts, 'lens'). */
  lens?: boolean
  /** The shell can show a note in Apple's own sheet. */
  sheets?: boolean
  /** The shell can show settings in Apple's own sheet, each choice in glass; the page puts a function here to hear what is pressed (src/v2/Choices.tsx). */
  choices?: ((row: number, i: number) => void) | boolean
  /** The shell can listen through Apple's online service; the page puts its own function here to be answered (src/v2/onlineEar.ts). */
  ear?: ((kind: string, value: unknown) => void) | boolean
  /** The shell can lay a picture of the screen over it while the theme changes beneath; it calls the function put here once it is up. */
  hold?: (() => void) | boolean
  /** The shell can remind the reader once a day; the page puts a function here to hear whether it may (src/native/iphone.ts). */
  remind?: ((allowed: boolean) => void) | boolean
  /** This is the app's own copy of the screens, shown for want of internet (src/storage/ownCopy.ts). */
  own?: boolean
}

declare global {
  interface Window {
    /** Injected by the native wrapper before the app boots. */
    MushafNative?: Bridge
    webkit?: { messageHandlers?: Record<string, { postMessage: (m: unknown) => void }> }
  }
}

const bridge = (): Bridge | null =>
  typeof window !== 'undefined' && window.MushafNative?.ready ? window.MushafNative : null

export const isNativeShell = () => bridge() !== null

/**
 * How much room the native chrome needs at the bottom.
 *
 * Published as a custom property rather than read at each call site, so the
 * layout answers to one number and a shell that resizes its bar only has to
 * set it again.
 */
export function applyNativeInsets() {
  if (typeof document === 'undefined') return
  const b = bridge()
  const root = document.documentElement
  root.classList.toggle('is-native', b !== null)
  root.style.setProperty('--native-bottom', b ? `${b.insetBottom ?? 88}px` : '0px')
  // As an app, two fingers are the reader's own text size: the system's zoom took the bars off their places and scrolled
  // past the page. In a browser's tab that zoom stays, for whoever needs it.
  const view = document.querySelector('meta[name=viewport]')
  if (view && !/user-scalable/.test(view.getAttribute('content') ?? '') && (b || window.matchMedia?.('(display-mode: standalone)').matches))
    view.setAttribute('content', `${view.getAttribute('content')}, maximum-scale=1, user-scalable=no`)
}

export function send(kind: string, payload: unknown) {
  const b = bridge()
  if (!b) return
  const message = JSON.stringify({ kind, payload })
  try {
    // Capacitor and a plain WKWebView expose different channels; try the
    // shell's own first so it can choose.
    if (b.postMessage) b.postMessage(message)
    else window.webkit?.messageHandlers?.mushaf?.postMessage(message)
  } catch {
    /* A shell that stops listening must never take the app down with it. */
  }
}

/** Which tab is selected, so the native tab bar can show it. */
export const publishTab = (tab: string) => send('tab', tab)

/** What is playing, for the tab bar's bottom accessory. */
export const publishNowPlaying = (now: NowPlaying | null) => send('nowPlaying', now)

/** A note in Apple's own sheet; `native-sheet` is told when it is put away. False where the shell has none. */
export function nativeSheet(note: { title: string; lines: string[]; button: string }): boolean {
  if (!bridge()?.sheets) return false
  send('sheet', note)
  return true
}

/** One group of a settings sheet. */
export type ChoiceRow = { kind: 'row' | 'list' | 'switch'; title: string; name: string; sub?: string; across: number; options: { text: string; label: string; on: boolean }[] }

/** Settings in Apple's own sheet; `native-choices` is told when it is put away. */
export const nativeChoices = {
  there: () => !!bridge()?.choices,
  show: (sheet: { title: string; done: string; rows: ChoiceRow[] } | null) => send('choices', sheet),
  /** Hears the presses, until the function it gives back is called. */
  answer(press: (row: number, i: number) => void) {
    const b = bridge()
    if (b) b.choices = press
    return () => {
      if (b) b.choices = true
    }
  },
}

/** Whether the tab bar has drawn itself in: a scroll down, under a recitation. */
export const publishTight = (tight: boolean) => send('tight', tight)

/** Whether the native chrome should stand aside: a full-screen surface such as the Mushaf page owns the screen. */
export const publishChrome = (hidden: boolean) => send('chrome', hidden)

/**
 * Apple's feedback kinds. The owner asked for them wherever they fit (23 December), so presses and slider steps
 * give the lightest one (src/v2/feel.ts), and Settings turns them all off.
 */
export type Haptic = 'selection' | 'light' | 'medium' | 'success' | 'warning' | 'error'

const PATTERN: Record<Haptic, number | number[]> = {
  // Under about 10 ms many Android motors do not turn at all.
  selection: 12,
  light: 15,
  medium: 24,
  success: [12, 70, 18],
  warning: [18, 90, 18],
  error: [22, 60, 22, 60, 22],
}

const OFF_KEY = lsKey('v2-haptics')
export const hapticsOn = () => localStorage.getItem(OFF_KEY) !== 'off'
export const setHaptics = (on: boolean) => (on ? localStorage.removeItem(OFF_KEY) : lsPut(OFF_KEY, 'off'))

let tick: HTMLLabelElement | null = null
let last = -Infinity

/**
 * The native shell plays the real Taptic pattern; Android vibrates. iOS Safari has no
 * Vibration API, but toggling a native `switch` checkbox plays the system tick (iOS 18+),
 * so a hidden one is flipped instead. It only sounds inside a tap, like the switch itself, and no longer from
 * iOS 26.5, where only a finger on a real switch does (src/v2/Switch.tsx).
 */
export function haptic(kind: Haptic) {
  if (!hapticsOn()) return
  // A fast drag passes steps quicker than a motor can stop: without a gap they run into one buzz.
  if (kind === 'selection') {
    const at = performance.now()
    if (at - last < 35) return
    last = at
  }
  if (bridge()) return send('haptic', kind)
  if (typeof navigator === 'undefined') return
  if (navigator.vibrate) {
    navigator.vibrate(PATTERN[kind])
    return
  }
  if (!('ontouchstart' in window)) return
  if (!tick) {
    tick = document.createElement('label')
    tick.setAttribute('aria-hidden', 'true')
    tick.style.cssText = 'position:fixed;left:-40px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    input.dataset.tick = ''
    tick.append(input)
    document.body.append(tick)
  }
  tick.click()
}

/** Changes the look of everything beneath a still picture of the screen, which the shell then fades away. */
export function beneathPicture(change: () => void) {
  const b = bridge()
  if (!b?.hold) return change()
  let done = false
  const go = () => {
    if (done) return
    done = true
    change()
  }
  b.hold = go
  send('hold', null)
  setTimeout(go, 250)
}
