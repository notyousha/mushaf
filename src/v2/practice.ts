import { useSyncExternalStore } from 'react'
import { lsKey, lsPut } from '../storage/ns'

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
  lsPut(DAYS_KEY, JSON.stringify([...days, today()].slice(-800)))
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

/** A page recited to its last word; `clean` only when it was from memory. */
export function recordFinished(page: number, clean?: boolean) {
  markToday()
  if (clean !== undefined) lsPut(MEMORY_KEY, JSON.stringify({ ...pageMemory(), [page]: { at: Date.now(), clean } }))
  const all = finishedPages()
  if (!all.includes(page)) lsPut(FINISHED_KEY, JSON.stringify([...all, page]))
  const t = todayPages()
  if (!t.includes(page)) lsPut(TODAY_KEY, JSON.stringify({ date: today(), pages: [...t, page] }))
  changed()
}

export type Weak = { ref: string; n: number; page: number }
export const weakAyahs = (): Weak[] =>
  Object.entries(read<Record<string, { n: number; page: number }>>(WEAK_KEY, {}))
    .map(([ref, v]) => ({ ref, ...v }))
    .filter((v) => !corrected(saved()[v.ref]))
    .sort((a, b) => b.n - a.n)

/**
 * Every slip, by ayah: when, and on which words (`w` the word, `v` only its vowels). It is marked on the page until the
 * ayah has been read rightly three times since the last slip, alone or with its page; the slips stay as the history.
 */
const MISTAKES_KEY = lsKey('v2-mistakes')
export const TIMES = 3
/** `was`: the right readings it wiped out, given back should it prove no mistake. */
export type Slip = { at: number; w: number[]; v: number[]; was?: number[] }
/** `right`: the right readings since the last slip. `fixed`: each time the ayah was put right. */
export type Saved = { page: number; slips: Slip[]; right: number[]; fixed: number[] }
const lastOf = (xs: number[]) => xs[xs.length - 1] ?? 0
const lastSlip = (m: Saved) => m.slips[m.slips.length - 1]?.at ?? 0
export const corrected = (m?: Saved) => !!m && (m.right.length >= TIMES || (m.fixed.length > 0 && lastSlip(m) <= lastOf(m.fixed)))
/** Third right reading since the last slip, and not yet written down as put right: written down. */
const settled = (m: Saved): Saved => (m.right.length >= TIMES && lastOf(m.fixed) <= lastSlip(m) ? { ...m, fixed: [...m.fixed, m.right[TIMES - 1]] } : m)

const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
const list = (x: unknown) => (Array.isArray(x) ? (x as unknown[]) : [])
const isRef = (ref: string) => {
  const [, s, a] = /^(\d{1,3}):(\d{1,3})$/.exec(ref) ?? []
  return +s >= 1 && +s <= 114 && +a >= 1 && +a <= 286
}
/** What a phone or a file holds, as it should be; anything else in it is passed over. */
export function cleanMistakes(x: unknown): Record<string, Saved> {
  const times = (y: unknown) => list(y).filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0).sort((a, b) => a - b)
  const words = (y: unknown) => list(y).filter((n): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) < 300)
  const out: Record<string, Saved> = {}
  for (const [ref, v] of Object.entries(obj(x))) {
    const m = obj(v)
    const page = m.page as number
    if (!isRef(ref) || !Number.isInteger(page) || page < 1 || page > 604) continue
    const slips = list(m.slips)
      .map(obj)
      .filter((y) => times([y.at]).length)
      .map((y): Slip => ({ at: y.at as number, w: words(y.w), v: words(y.v), ...(list(y.was).length ? { was: times(y.was) } : {}) }))
      .sort((a, b) => a.at - b.at)
    out[ref] = { page, slips, right: times(m.right), fixed: times(m.fixed) }
  }
  return out
}
/** Two phones' records of the same reader. Readings on both count together, but only those since the last slip on either. */
export function joinMistakes(a: unknown, b: unknown): Record<string, Saved> {
  const out = cleanMistakes(a)
  const one = (xs: number[]) => [...new Set(xs)].sort((x, y) => x - y)
  for (const [ref, m] of Object.entries(cleanMistakes(b))) {
    const was = out[ref]
    if (!was) {
      out[ref] = m
      continue
    }
    const slips = [...new Map([...was.slips, ...m.slips].map((x) => [x.at, x])).values()].sort((x, y) => x.at - y.at).slice(-100)
    const last = slips[slips.length - 1]?.at ?? 0
    out[ref] = settled({ page: m.page, slips, right: one([...was.right, ...m.right]).filter((x) => x > last), fixed: one([...was.fixed, ...m.fixed]) })
  }
  return out
}
// Asked for at every word heard: read again only when it has changed.
let kept: [string | null, Record<string, Saved>] = [null, {}]
const saved = () => {
  const raw = localStorage.getItem(MISTAKES_KEY)
  if (raw !== kept[0]) kept = [raw, cleanMistakes(read<unknown>(MISTAKES_KEY, {}))]
  return kept[1]
}
const putSaved = (all: Record<string, Saved>) => {
  lsPut(MISTAKES_KEY, JSON.stringify(all))
  changed()
}
const standing = (m: Saved) => (x: Slip) => !corrected(m) && x.at > lastOf(m.fixed)
/** All of them, the latest slip first. Ayahs slipped on before slips were dated come with none. */
export const mistakes = (): (Saved & { ref: string })[] => {
  const all = { ...cleanMistakes(read<unknown>(WEAK_KEY, {})), ...saved() }
  return Object.entries(all)
    .map(([ref, m]) => ({ ref, ...m }))
    .sort((a, b) => lastSlip(b) - lastSlip(a))
}
/** The words of an ayah still to be mended, by number. */
export function toMend(m: Saved): Map<number, 'word' | 'vowel'> {
  const out = new Map<number, 'word' | 'vowel'>()
  for (const s of m.slips.filter(standing(m))) {
    for (const w of s.v) if (!out.has(w)) out.set(w, 'vowel')
    for (const w of s.w) out.set(w, 'word')
  }
  return out
}
/** The ayah was read rightly: how many times now, towards three; 0 where it has no mistake to mend. */
export function recordRight(ref: string): number {
  const m = mistakes().find((x) => x.ref === ref)
  if (!m || corrected(m)) return 0
  const right = [...m.right, Date.now()]
  putSaved({ ...saved(), [ref]: settled({ page: m.page, slips: m.slips, right, fixed: m.fixed }) })
  return right.length
}
/**
 * The reader says it was no mistake: these words, or all still to be mended, leave the record, only from slips after
 * `since`. Mistakes already put right stay in the history, and right readings the slip had wiped out count again.
 */
export function takeBack(ref: string, words?: number[], since = 0) {
  const all = { ...saved() }
  const m = all[ref]
  // One kept from before slips were dated has none to take back: the undo is for the mark just made, not for that one.
  if (words && !m?.slips.length) return
  const slips: Slip[] = []
  let back: number[] = []
  for (const x of m?.slips ?? []) {
    const left = (xs: number[]) => (words ? xs.filter((k) => !words.includes(k)) : [])
    const y = standing(m)(x) && x.at >= since ? { ...x, w: left(x.w), v: left(x.v) } : x
    const was = [...back, ...(y.was ?? [])]
    if (y.w.length || y.v.length) {
      slips.push(was.length ? { ...y, was } : y)
      back = []
    } else back = was
  }
  if (slips.length) return putSaved({ ...all, [ref]: settled({ ...m, slips, right: [...back, ...m.right] }) })
  delete all[ref]
  putSaved(all)
  forgetWeak(ref)
}

/** One reading of an ayah ("s:a") with slips in it. */
export function recordSlip(ref: string, page: number, w: number[] = [], v: number[] = []) {
  const m = saved()[ref]
  const slip: Slip = { at: Date.now(), w, v, ...(m?.right.length ? { was: m.right } : {}) }
  putSaved({ ...saved(), [ref]: { page, slips: [...(m?.slips ?? []), slip].slice(-100), right: [], fixed: m?.fixed ?? [] } })
  const all = read<Record<string, { n: number; page: number }>>(WEAK_KEY, {})
  all[ref] = { n: (all[ref]?.n ?? 0) + 1, page }
  lsPut(WEAK_KEY, JSON.stringify(all))
  changed()
}
export function forgetWeak(ref: string) {
  const all = read<Record<string, { n: number; page: number }>>(WEAK_KEY, {})
  delete all[ref]
  lsPut(WEAK_KEY, JSON.stringify(all))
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
  lsPut(KHATM_KEY, String(page))
  markToday()
  changed()
}
export function resetKhatm() {
  localStorage.removeItem(KHATM_KEY)
  changed()
}

export const dailyGoal = (): number => Number(localStorage.getItem(GOAL_KEY)) || 0
export function setDailyGoal(n: number) {
  lsPut(GOAL_KEY, String(n))
  changed()
}

/** Re-render on any change to the record. The snapshot is a string so React can compare it. */
export const usePractice = () => {
  const snap = useSyncExternalStore(subscribe, () =>
    JSON.stringify([dailyGoal(), todayPages().length, finishedPages().length, weakAyahs().slice(0, 3), duePages(), khatm(), localStorage.getItem(MISTAKES_KEY)]),
  )
  const [goal, today, finished, weak, due, kh] = JSON.parse(snap) as [number, number, number, Weak[], number[], number]
  return { goal, today, finished, weak, due, khatm: kh }
}
