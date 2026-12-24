import { useSyncExternalStore } from 'react'
import { loadPosition, savePosition, type Position } from '../db/prefs'
import { lsKey, lsPut } from '../storage/ns'
import type { Saved } from './practice'

/** The reader's first name, on this device only. */
const NAME_KEY = lsKey('v2-name')
const subs = new Set<() => void>()
export const useMyName = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => localStorage.getItem(NAME_KEY) ?? '',
  )
export function setMyName(name: string) {
  const v = name.trim().slice(0, 40)
  if (v) lsPut(NAME_KEY, v)
  else localStorage.removeItem(NAME_KEY)
  subs.forEach((f) => f())
}
/** The first letter as it is written, with any vowel sign that belongs to it. */
export const initialOf = (name: string) => (/^\P{M}\p{M}*/u.exec(name.trim())?.[0] ?? '').toLocaleUpperCase()

/**
 * A backup of what this device knows of the reader, as a file they keep. Restoring joins the two: what was recited,
 * heard and marked on either is kept, and a setting already made here stays.
 */
type Json = Record<string, unknown>
const object = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {})
const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const upTo = (max: number) => (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= max
const isPage = upTo(604)
const isSurah = upTo(114)
const isTime = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n < 1e14
/** One of each, by `id`; of two alike the later one, newest first. */
function latest<T extends { at: number }>(all: T[], id: (x: T) => unknown): T[] {
  const out = new Map<unknown, T>()
  for (const x of [...all].sort((a, b) => b.at - a.at)) if (!out.has(id(x))) out.set(id(x), x)
  return [...out.values()]
}
const numbers = (ok: (n: unknown) => n is number) => (a: unknown, b: unknown) => [...new Set([...array(a), ...array(b)].filter(ok))].sort((x, y) => x - y)

const JOIN: Record<string, (here: unknown, there: unknown) => unknown> = {
  'v2-finished-pages': numbers(isPage),
  'v2-finished-surahs': numbers(isSurah),
  'v2-days': (a, b) => [...new Set([...array(a), ...array(b)].filter((d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d)))].sort().slice(-800),
  'v2-khatm': (a, b) => Math.max(0, ...[a, b].filter(isPage)),
  'v2-page-memory': (a, b) => {
    const out: Record<string, { at: number; clean: boolean }> = {}
    for (const side of [a, b])
      for (const [p, v] of Object.entries(object(side))) {
        const m = object(v)
        if (isPage(Number(p)) && isTime(m.at) && !(out[p]?.at >= m.at)) out[p] = { at: m.at, clean: m.clean === true }
      }
    return out
  },
  'v2-mistakes': (a, b) => {
    const out: Record<string, Saved> = {}
    const times = (x: unknown) => array(x).filter(isTime) as number[]
    const words = (x: unknown) => array(x).filter((n) => Number.isInteger(n) && (n as number) > 0 && (n as number) < 300) as number[]
    for (const side of [a, b])
      for (const [ref, v] of Object.entries(object(side))) {
        const m = object(v)
        if (!/^\d+:\d+$/.test(ref) || !isPage(m.page)) continue
        const was = out[ref]
        const slips = new Map((was?.slips ?? []).map((x) => [x.at, x]))
        for (const y of array(m.slips).map(object)) if (isTime(y.at)) slips.set(y.at, { at: y.at, w: words(y.w), v: words(y.v) })
        const all = [...slips.values()].sort((x, y) => x.at - y.at).slice(-100)
        const last = all[all.length - 1]?.at ?? 0
        const one = (xs: number[]) => [...new Set(xs)].sort((x, y) => x - y)
        // Readings on both devices count together, but only those since the last slip on either.
        out[ref] = { page: m.page, slips: all, right: one([...(was?.right ?? []), ...times(m.right)]).filter((x) => x > last), fixed: one([...(was?.fixed ?? []), ...times(m.fixed)]) }
      }
    return out
  },
  'v2-weak-ayahs': (a, b) => {
    const out: Record<string, { n: number; page: number }> = {}
    for (const side of [a, b])
      for (const [ref, v] of Object.entries(object(side))) {
        const w = object(v)
        if (/^\d+:\d+$/.test(ref) && isPage(w.page) && isTime(w.n) && !(out[ref]?.n >= w.n)) out[ref] = { n: w.n, page: w.page }
      }
    return out
  },
  'v2-bookmarks': (a, b) =>
    latest(
      [...array(a), ...array(b)].map(object).filter((x) => isPage(x.page) && isTime(x.at)).map((x) => ({ page: x.page as number, note: String(x.note ?? ''), at: x.at as number })),
      (x) => x.page,
    ),
  'v2-exams': (a, b) =>
    latest(
      [...array(a), ...array(b)]
        .map(object)
        .filter((x) => isTime(x.at) && isTime(x.score) && isTime(x.count))
        .map((x) => ({ at: x.at as number, range: String(x.range ?? ''), count: x.count as number, score: x.score as number })),
      (x) => x.at,
    ).slice(0, 100),
  'v2-history': (a, b) => {
    const [x, y] = [object(a), object(b)]
    const rows = (k: string) =>
      [...array(x[k]), ...array(y[k])].map(object).filter((r) => typeof r.r === 'string' && isSurah(r.s) && isTime(r.at)) as unknown as { r: string; s: number; t: number; d: number; at: number }[]
    const by: Record<string, number[]> = {}
    for (const side of [x, y]) for (const [r, list] of Object.entries(object(side.by))) by[r] = numbers(isSurah)(by[r], list)
    return {
      open: latest(rows('open').filter((r) => isTime(r.t) && isTime(r.d)), (r) => `${r.r}:${r.s}`).slice(0, 12),
      log: latest(rows('log'), (r) => r.s).slice(0, 30),
      by,
    }
  },
}
/** Kept as they are here, and taken from the file where this device has none. */
const PLAIN =
  'v2-name v2-last-read v2-last-practice v2-recent-pages v2-recent-played v2-streak v2-daily-goal v2-reader v2-script v2-theme v2-accent v2-glass-hue v2-lang v2-photos v2-paper v2-mistake-colours v2-sounds v2-haptics v2-home-hidden'.split(
    ' ',
  )

const parsed = (v: string | null | undefined): unknown => {
  try {
    return JSON.parse(v ?? 'null')
  } catch {
    return null
  }
}
/** Pure, for the test: what is stored under `key` after a restore, or null to leave it alone. */
export function joined(key: string, here: string | null, there: unknown): string | null {
  if (typeof there !== 'string' || there.length > 1e6) return null
  if (JOIN[key]) return JSON.stringify(JOIN[key](parsed(here), parsed(there)))
  return PLAIN.includes(key) && here === null ? there : null
}

const MARK = 'al-mauiza-backup'
export async function backupFile(): Promise<File> {
  const data: Record<string, string> = {}
  for (const k of [...Object.keys(JOIN), ...PLAIN]) {
    const v = localStorage.getItem(lsKey(k))
    if (v !== null) data[k] = v
  }
  const made = new Date()
  const text = JSON.stringify({ kind: MARK, version: 1, made: made.toISOString(), data, position: await loadPosition() })
  return new File([text], `al-mauiza-backup-${made.toLocaleDateString('en-CA')}.json`, { type: 'application/json' })
}
/** True when handed over; false when the reader closed the share sheet. */
export async function saveBackup(): Promise<boolean> {
  const file = await backupFile()
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      // Refused by the browser: saved as a download instead.
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60e3)
  return true
}
/** Throws where the file is not one of ours; nothing is written until all of it has been read. */
export async function restoreBackup(file: File): Promise<void> {
  if (file.size > 5e6) throw new Error('not a backup')
  const v = object(parsed(await file.text()))
  if (v.kind !== MARK || v.version !== 1) throw new Error('not a backup')
  const next = Object.entries(object(v.data)).flatMap(([k, there]) => {
    const s = joined(k, localStorage.getItem(lsKey(k)), there)
    return s === null ? [] : [[lsKey(k), s]]
  })
  for (const [k, s] of next) localStorage.setItem(k, s)
  const p = object(v.position) as Partial<Position>
  if (typeof p.reciterId === 'string' && isSurah(p.surah) && isTime(p.seconds) && !(await loadPosition())) await savePosition(p.reciterId, p.surah, p.seconds)
}
