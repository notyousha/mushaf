import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'

/** What has been listened to on this device: surahs left half heard, surahs heard to their end, and by whom. */
export type Kept = { r: string; s: number; t: number; d: number; at: number }
export type HeardOne = { r: string; s: number; at: number }
type State = { open: Kept[]; log: HeardOne[]; by: Record<string, number[]> }
const KEY = lsKey('v2-history')
const EMPTY: State = { open: [], log: [], by: {} }
let now: State = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<State> | null
    return { open: Array.isArray(v?.open) ? v.open : [], log: Array.isArray(v?.log) ? v.log : [], by: v?.by && typeof v.by === 'object' ? v.by : {} }
  } catch {
    return EMPTY
  }
})()
const subs = new Set<() => void>()
const save = (s: State) => {
  now = s
  localStorage.setItem(KEY, JSON.stringify(s))
  subs.forEach((f) => f())
}

/** Pure, for the test: a surah begun and not ended is kept once, the newest first, at most a dozen. */
export function keep(s: State, k: Kept): State {
  const rest = s.open.filter((x) => x.r !== k.r || x.s !== k.s)
  return { ...s, open: k.t > 30 && k.d - k.t > 20 ? [k, ...rest].slice(0, 12) : rest }
}
export function ended(s: State, r: string, n: number, at: number): State {
  const by = new Set(s.by[r] ?? [])
  by.add(n)
  return { open: s.open.filter((x) => x.r !== r || x.s !== n), log: [{ r, s: n, at }, ...s.log.filter((x) => x.s !== n)].slice(0, 30), by: { ...s.by, [r]: [...by].sort((a, b) => a - b) } }
}

let noted = 0
/** Called on every tick; written every ten seconds, and at once when paused. */
export function noteListening(r: string, s: number, t: number, d: number, atOnce = false) {
  if (!(d > 0) || (!atOnce && Math.abs(Date.now() - noted) < 10_000)) return
  noted = Date.now()
  save(keep(now, { r, s, t: Math.floor(t), d: Math.floor(d), at: noted }))
}
export const noteEnded = (r: string, s: number) => save(ended(now, r, s, Date.now()))
export const useHistory = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => now,
  )
