import { useSyncExternalStore } from 'react'
import { directUrl, learnNode } from '../player/directHost'

/**
 * Where the recording is, about four times a second. Kept outside the shell's state so a tick redraws only what shows
 * it (the player's bar, the ring on the mini player), not every screen.
 */
export type PlayTime = { t: number; d: number }
let now: PlayTime = { t: 0, d: 0 }
const subs = new Set<() => void>()
export const playTime = () => now
export function setPlayTime(t: number, d: number) {
  if (t === now.t && (d === now.d || (d !== d && now.d !== now.d))) return
  now = { t, d }
  subs.forEach((f) => f())
}
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f))
/** Called at every tick, drawing nothing. */
export const onPlayTime = subscribe
export const usePlayTime = () => useSyncExternalStore(subscribe, playTime)
/** The seconds alone, and only while `wanted`: otherwise not a number (nought would be a place), and its ticks redraw nothing. */
export const useSecondsWhile = (wanted: boolean) => useSyncExternalStore(subscribe, () => (wanted ? now.t : NaN))
/** How long the recording is, for what does not show where it has got to. */
export const usePlayLength = () => useSyncExternalStore(subscribe, () => now.d)

/** Pauses the recitation, for whatever else is about to sound or listen: a video, the live stream, the microphone; `mute` lets it run on unheard. Set by the shell. */
export const quiet = { now: () => {}, mute: (_: boolean) => {} }

const saving = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
let ahead: HTMLAudioElement | null = null
/** Opens the way to a recording that is likely next (the finger is on it, or this surah is ending): its host, and its first seconds. */
export function warm(from: string | null | undefined) {
  const url = from && (directUrl(from) ?? from)
  if (!url || ahead?.src === url || saving()) return
  ahead ??= new Audio()
  ahead.preload = 'auto'
  ahead.src = url
}
/** Lets the warmed one go once the player has its own, so the two do not both download. */
export function cool() {
  if (!ahead?.src) return
  ahead.removeAttribute('src')
  ahead.load()
}

const near = new Set<string>()
/**
 * Connects to the hosts of the recordings on screen before any is chosen: the handshake is most of the wait for the
 * first sound (0.1 to 0.9 s, measured 23 December 2026). A browser drops an unused connection by itself.
 */
export function connect(root: ParentNode = document) {
  if (saving()) return
  const urls = [...root.querySelectorAll<HTMLElement>('[data-warm]')].slice(0, 40).map((x) => x.dataset.warm!)
  for (const url of urls.slice(0, 2)) learnNode(url)
  for (const o of new Set(urls.map((u) => new URL(directUrl(u) ?? u, location.href).origin))) {
    if (near.has(o) || near.size >= 6 || o === location.origin) continue
    near.add(o)
    const link = Object.assign(document.createElement('link'), { rel: 'preconnect', href: o })
    document.head.append(link)
    // A browser lets an idle connection go after a while, so a later screen asks again.
    setTimeout(() => (link.remove(), near.delete(o)), 30_000)
  }
}
