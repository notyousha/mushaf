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
const MEMORY_KEY = lsKey('v2-page-memory')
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

/**
 * The days the reader opened the Quran here: a page read in order or recited, an exam question answered, a surah
 * heard to its end. As "2026-12-22", oldest first. Days before this was kept come from the pages' own records.
 */
const DAYS_KEY = lsKey('v2-days')
export function activeDays(): string[] {
  const days = new Set(read<string[]>(DAYS_KEY, []))
  for (const m of Object.values(pageMemory())) days.add(new Date(m.at).toLocaleDateString('en-CA'))
  return [...days].sort()
}
export function markToday() {
  const days = read<string[]>(DAYS_KEY, [])
  if (days.includes(today())) return
  localStorage.setItem(DAYS_KEY, JSON.stringify([...days, today()].slice(-800)))
  changed()
}
const before = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10)
}
/** Days in a row up to now (today still counts as open until it ends), and the longest run there has been. */
export function dayStreak(days: string[], now = today()): { now: number; best: number } {
  const has = new Set(days)
  let run = 0
  for (let d = has.has(now) ? now : before(now, 1); has.has(d); d = before(d, 1)) run++
  let best = 0
  for (const d of has) {
    if (has.has(before(d, 1))) continue
    let n = 1
    while (has.has(before(d, -n))) n++
    best = Math.max(best, n)
  }
  return { now: run, best }
}
/** The last `n` days, oldest first, and whether each was active. */
export const lastDays = (days: string[], n: number, now = today()) => {
  const has = new Set(days)
  return Array.from({ length: n }, (_, i) => before(now, n - 1 - i)).map((day) => ({ day, on: has.has(day) }))
}

export const finishedPages = (): number[] => read<number[]>(FINISHED_KEY, [])
export const todayPages = (): number[] => {
  const t = read<{ date: string; pages: number[] }>(TODAY_KEY, { date: '', pages: [] })
  return t.date === today() ? t.pages : []
}

/** The last time each page was recited to its end, and whether that time was without a slip. */
export type PageMemory = Record<string, { at: number; clean: boolean }>
export const pageMemory = (): PageMemory => read<PageMemory>(MEMORY_KEY, {})
const DAY = 86_400_000
/** How well a page is held, 0 to 1: a clean recitation counts fully and fades over about three weeks. */
export const strengthOf = (m: PageMemory[string] | undefined, now = Date.now()) =>
  !m ? 0 : m.clean ? Math.max(0.15, Math.exp(-(now - m.at) / (21 * DAY))) : 0.1
/** Pages held cleanly but not recited for three days or more, longest-waiting first. */
export const duePages = (now = Date.now()): number[] =>
  Object.entries(pageMemory())
    .filter(([, m]) => m.clean && now - m.at >= 3 * DAY)
    .sort((a, b) => a[1].at - b[1].at)
    .map(([p]) => Number(p))

/** A page recited to its last word. */
export function recordFinished(page: number, clean = false) {
  markToday()
  const mem = pageMemory()
  mem[page] = { at: Date.now(), clean }
  localStorage.setItem(MEMORY_KEY, JSON.stringify(mem))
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

/**
 * The khatm: how far the reader has come reading in order. A page counts only when it follows on from the last
 * (one or two pages on, for a spread), so jumping to a surah does not move it.
 */
const KHATM_KEY = lsKey('v2-khatm')
export const khatm = (): number => Number(localStorage.getItem(KHATM_KEY)) || 0
export function readInOrder(page: number) {
  const k = khatm()
  if (k === 0 ? page !== 1 : page <= k || page > k + 2) return
  localStorage.setItem(KHATM_KEY, String(page))
  markToday()
  changed()
}
export function resetKhatm() {
  localStorage.removeItem(KHATM_KEY)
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
    JSON.stringify([dailyGoal(), todayPages().length, finishedPages().length, weakAyahs().slice(0, 3), duePages(), khatm()]),
  )
  const [goal, today, finished, weak, due, kh] = JSON.parse(snap) as [number, number, number, Weak[], number[], number]
  return { goal, today, finished, weak, due, khatm: kh }
}
