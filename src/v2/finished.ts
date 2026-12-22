import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'
import { markToday } from './practice'

/** Surahs listened to their end on this device. Each lights its star in the studio's sky. */
const KEY = lsKey('v2-finished-surahs')
const read = (): ReadonlySet<number> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 114) : [])
  } catch {
    return new Set()
  }
}
let now = read()
const subs = new Set<() => void>()
export const useFinished = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => now,
  )

/** Counts what is really heard: a jump forward adds nothing. */
export function createListenMeter(done: (surah: number) => void = finish) {
  let surah = 0
  let last = 0
  let heard = 0
  return {
    tick(n: number, t: number) {
      if (n !== surah) (surah = n), (heard = 0), (last = t)
      const d = t - last
      // Playback reports about four times a second; at double speed that is still under two seconds.
      if (d > 0 && d < 2) heard += d
      last = t
    },
    /** The recording reached its end: finished, if nine tenths of it was heard. */
    end(n: number, length: number) {
      if (n === surah && length > 0 && heard >= length * 0.9) done(n)
      heard = 0
    },
  }
}
export function finish(n: number) {
  markToday()
  if (now.has(n)) return
  now = new Set([...now, n])
  localStorage.setItem(KEY, JSON.stringify([...now].sort((a, b) => a - b)))
  subs.forEach((f) => f())
}
