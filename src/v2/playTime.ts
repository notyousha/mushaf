import { useSyncExternalStore } from 'react'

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
export const usePlayTime = () => useSyncExternalStore(subscribe, playTime)

/** Pauses the recitation, for whatever else is about to sound or listen: a video, the live stream, the microphone. Set by the shell. */
export const quiet = { now: () => {} }

let ahead: HTMLAudioElement | null = null
/** Opens the way to a recording that is likely next (the finger is on it, or this surah is ending): its host, and its first seconds. */
export function warm(url: string | null | undefined) {
  if (!url || ahead?.src === url || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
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
