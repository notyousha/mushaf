import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'

/**
 * The reader's practice record, kept on this device only: pages finished
 * (ever and today), the ayahs they slip on, and their daily goal. Nothing
 * here leaves the phone.
 */
const FINISHED_KEY = lsKey('v2-finished-pages')
const TODAY_KEY = lsKey('v2-today')
const WEAK_KEY = lsKey('v2-weak-ayahs')
const GOAL_KEY = lsKey('v2-daily-goal')
/** Hands a "test me" request from Home to the Hifz page it opens. */
export const TEST_KEY = lsKey('v2-test-me')

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((f) => f())
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
const today = () => new Date().toLocaleDateString('en-CA')

export const finishedPages = (): number[] => read<number[]>(FINISHED_KEY, [])
export const todayPages = (): number[] => {
  const t = read<{ date: string; pages: number[] }>(TODAY_KEY, { date: '', pages: [] })
  return t.date === today() ? t.pages : []
}

/** A page recited to its last word. */
export function recordFinished(page: number) {
  const all = finishedPages()
  if (!all.includes(page)) localStorage.setItem(FINISHED_KEY, JSON.stringify([...all, page]))
  const t = todayPages()
  if (!t.includes(page)) localStorage.setItem(TODAY_KEY, JSON.stringify({ date: today(), pages: [...t, page] }))
  changed()
}

export type Weak = { ref: string; n: number; page: number }
export const weakAyahs = (): Weak[] =>
  Object.entries(read<Record<string, { n: number; page: number }>>(WEAK_KEY, {}))
    .map(([ref, v]) => ({ ref, ...v }))
    .sort((a, b) => b.n - a.n)

/** One slip in an ayah ("s:a"), counted once per session by the caller. */
export function recordSlip(ref: string, page: number) {
  const all = read<Record<string, { n: number; page: number }>>(WEAK_KEY, {})
  all[ref] = { n: (all[ref]?.n ?? 0) + 1, page }
  localStorage.setItem(WEAK_KEY, JSON.stringify(all))
  changed()
}
export function forgetWeak(ref: string) {
  const all = read<Record<string, { n: number; page: number }>>(WEAK_KEY, {})
  delete all[ref]
  localStorage.setItem(WEAK_KEY, JSON.stringify(all))
  changed()
}

export const dailyGoal = (): number => Number(localStorage.getItem(GOAL_KEY)) || 0
export function setDailyGoal(n: number) {
  localStorage.setItem(GOAL_KEY, String(n))
  changed()
}

/** Re-render on any change to the record. The snapshot is a string so React can compare it. */
export const usePractice = () => {
  const snap = useSyncExternalStore(subscribe, () =>
    JSON.stringify([dailyGoal(), todayPages().length, finishedPages().length, weakAyahs().slice(0, 3)]),
  )
  const [goal, today, finished, weak] = JSON.parse(snap) as [number, number, number, Weak[]]
  return { goal, today, finished, weak }
}
