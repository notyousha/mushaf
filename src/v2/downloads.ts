import { seekTable } from '../player/exact'
import { saveTrouble } from './trouble'
import { useEffect, useState } from 'react'
import type { Reciter } from '../catalog/types'
import { deleteAudio, listDownloaded, type SavedEntry } from '../db/audio'
import { rightFile } from '../catalog/otherFile'
import { dlKey, getManifest } from '../db/downloads'
import { OutOfSpaceError } from '../download/chunked'
import { DownloadQueue, type Job } from '../download/queue'
import { loadSurahTimings } from '../mushaf/data'
import { CatalogSource } from '../sources/CatalogSource'
import { lsKey, lsPut } from '../storage/ns'
import { getQuota, requestPersistence } from '../storage/quota'

/**
 * Saving recitations for offline listening: one surah, or a whole mushaf or Ramadan. The chunked IndexedDB downloader
 * does the work (the player already plays a saved copy first) and the queue lives here, outside any screen, so it
 * carries on wherever the reader goes. What is waiting is remembered, so closing the app only pauses it.
 */
const subs = new Set<() => void>()
let finished = 0
const ping = () => subs.forEach((f) => f())
/** Surahs refused for want of space: the queue drops them all at once, so the reason is kept here. */
const full = new Set<string>()

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((ok, no) => {
    const id = setTimeout(ok, ms)
    signal.addEventListener('abort', () => (clearTimeout(id), no(new DOMException('aborted', 'AbortError'))), { once: true })
  })
const online = async (signal: AbortSignal) => {
  while (!navigator.onLine) await sleep(1000, signal)
}

/**
 * A lost connection is waited out, not counted as a failure: a phone drops its signal many times in a 2 GB download, and
 * giving up on each surah in turn is how "Download all" used to end with a hundred failures. What is already on disk stays.
 */
export async function untilSaved<T>(run: () => Promise<T>, signal: AbortSignal, wait = 5000): Promise<T> {
  for (let tries = 0; ; ) {
    await online(signal)
    try {
      return await run()
    } catch (e) {
      const said = String((e as Error)?.message ?? e)
      // The server's own answer (missing, refused) will not change by asking again; nor will a full disk.
      if (signal.aborted || e instanceof OutOfSpaceError || /^HTTP 4|^Refusing|not released/.test(said)) throw e
      if (navigator.onLine && ++tries >= 6) throw e
      await sleep(wait * Math.max(1, tries), signal)
    }
  }
}

const q = new DownloadQueue({
  concurrency: 2,
  fetcher: async (job, onProgress, signal) => {
    try {
      return await untilSaved(() => new CatalogSource(job.reciterId, new Map([[job.surah, job.url]])).fetchSurah(job.surah, onProgress, signal, job.bytes || undefined), signal)
    } catch (e) {
      if (e instanceof OutOfSpaceError) full.add(dlKey(job.reciterId, job.surah))
      throw e
    }
  },
  save: async () => {
    finished++
  },
})

// ——— Remembered across closing the app ———
const KEY = lsKey('v2-dl-queue')
type Kept = { jobs: [string, number][]; paused: boolean }
// Read as the app opens, before anything new can be queued over it.
const kept: Kept = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '') as Kept
    return Array.isArray(v.jobs) ? v : { jobs: [], paused: false }
  } catch {
    return { jobs: [], paused: false }
  }
})()
const sizes = new Map<string, number>()
let known = ''
let restored = false
let lock: { release: () => Promise<void> } | null = null
let locking = false
/** The screen stays on while a download runs in front of the reader: a sleeping phone stops the app, and with it the download. */
async function keepAwake() {
  const want = q.state().active.length > 0 && document.visibilityState === 'visible'
  if (locking || want === !!lock) return
  locking = true
  try {
    if (want) lock = await (navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock!.request('screen')
    else {
      await lock?.release()
      lock = null
    }
  } catch {
    lock = null // not offered here, or battery saver: the download still runs while the app is open
  }
  locking = false
}
q.subscribe((s) => {
  const jobs = [...s.active, ...s.pending]
  const line: Kept = { jobs: [...new Set(jobs)].map((k) => [k.slice(0, k.lastIndexOf(':')), Number(k.slice(k.lastIndexOf(':') + 1))]), paused: s.paused }
  const next = JSON.stringify(line)
  if (next !== known) {
    known = next
    lsPut(KEY, next)
    void keepAwake()
  }
  ping()
})
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    // The browser drops the lock itself when the app is hidden.
    lock = null
    void keepAwake()
  })

const onMobileData = () => (navigator as Navigator & { connection?: { type?: string } }).connection?.type === 'cellular'

/** Once the catalogue is known: carry on with what was waiting. On mobile data it waits for the reader to say so. */
export function restoreDownloads(byId: Map<string, Reciter>) {
  if (restored) return
  restored = true
  const jobs = kept.jobs.flatMap(([id, n]) => jobOf(byId.get(id), n) ?? [])
  if (!jobs.length) return
  if (kept.paused || onMobileData()) q.pauseAll()
  jobs.forEach(add)
}

function jobOf(r: Reciter | undefined, surah: number): Job | null {
  const s = r?.surahs.find((x) => x.surah === surah)
  return r && s?.url ? { reciterId: r.id, surah, url: s.url, bytes: s.bytes || undefined } : null
}
function add(job: Job) {
  const key = dlKey(job.reciterId, job.surah)
  full.delete(key)
  sizes.set(key, job.bytes ?? 0)
  // Where each moment of a file of varying bitrate is, so a seek in the saved copy lands on it too.
  void seekTable(job.reciterId, job.surah).catch(() => {})
  q.enqueue(job)
}

export function startDownload(reciterId: string, surah: number, url: string, bytes?: number) {
  void requestPersistence()
  if (q.isPaused && !q.state().pending.length) q.resumeAll()
  add({ reciterId, surah, url, bytes })
  // The ayah timings too, so the page can follow the recitation with no internet.
  void loadSurahTimings(reciterId, surah).catch(() => {})
}
export const cancelDownload = (reciterId: string, surah: number) => q.cancel(reciterId, surah)

export type Bulk = { ok: true } | { ok: false; need: number; free: number }
/** Every surah of a recording that is not on the device yet (or only `only`), if there is room for them. */
export async function saveAll(r: Reciter, only?: (surah: number) => boolean): Promise<Bulk> {
  void requestPersistence()
  const have = new Map((await listDownloaded()).filter((x) => x.reciterId === r.id).map((x) => [x.surah, x]))
  const jobs = r.surahs.flatMap((s) => (s.url && (!only || only(s.surah)) && (!have.has(s.surah) || have.get(s.surah)!.partial) ? (jobOf(r, s.surah) ?? []) : []))
  const need = jobs.reduce((n, j) => n + (j.bytes ?? 0) - (have.get(j.surah)?.bytes ?? 0), 0)
  const { free, quota } = await getQuota()
  if (quota && need > free) return { ok: false, need, free }
  if (q.isPaused) q.resumeAll()
  jobs.forEach(add)
  if (jobs[0]) void loadSurahTimings(r.id, jobs[0].surah).catch(() => {})
  return { ok: true }
}
export const pauseDownloads = () => q.pauseAll()
export const resumeDownloads = () => q.resumeAll()
/** Stop one recording's downloads; what is already saved stays. */
export const stopAll = (reciterId: string) => {
  const s = q.state()
  for (const k of [...s.pending, ...s.active]) if (k.startsWith(`${reciterId}:`)) q.cancel(reciterId, Number(k.slice(reciterId.length + 1)))
}
/** Whether a surah is downloading or waiting its turn. */
export const queued = (reciterId: string, surah: number) => {
  const s = q.state()
  return [...s.pending, ...s.active].includes(`${reciterId}:${surah}`)
}
export const downloading = () => q.state().active.length > 0

export async function removeDownload(reciterId: string, surah: number) {
  // Also the copies saved whole by earlier versions, and imported files.
  await deleteAudio(reciterId, surah)
  finished++
  ping()
}

/** Re-renders on any download's progress; the number changes when one ends or is removed. */
export function useDownloads() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    subs.add(f)
    return () => void subs.delete(f)
  }, [])
  return finished
}

/** The queue as a screen shows it, for one recording or for all of them. */
export function useQueue(reciterId?: string) {
  useDownloads()
  const s = q.state()
  const mine = (k: string) => !reciterId || k.startsWith(`${reciterId}:`)
  // While paused, what was running is back in the line, and both lists can hold it for a moment.
  const left = [...new Set([...s.active, ...s.pending])].filter(mine)
  return {
    left,
    /** Bytes still to come, less what the running ones have fetched. */
    bytes: left.reduce((n, k) => n + (sizes.get(k) ?? 0) * (1 - (s.progress[k] ?? 0)), 0),
    progress: s.progress,
    failed: Object.keys(s.failed).filter(mine),
    paused: s.paused,
    full: [...full].some(mine),
  }
}

/** The surahs of one recording that are on this device. Null while looking. */
export function useSaved(reciterId: string): Map<number, SavedEntry> | null {
  const gen = useDownloads()
  const [saved, setSaved] = useState<Map<number, SavedEntry> | null>(null)
  useEffect(() => {
    let on = true
    listDownloaded().then(
      (l) => on && setSaved(new Map(l.filter((x) => x.reciterId === reciterId && !x.partial).map((x) => [x.surah, x]))),
      () => on && setSaved(new Map()),
    )
    return () => {
      on = false
    }
  }, [reciterId, gen])
  return saved
}

export type Dl = { kind: 'checking' } | { kind: 'idle' } | { kind: 'saved' } | { kind: 'loading'; p: number } | { kind: 'failed'; err: string }
export function useDownload(reciterId: string, surah: number): Dl {
  const key = dlKey(reciterId, surah)
  const gen = useDownloads()
  const [saved, setSaved] = useState<boolean | null>(null)
  useEffect(() => {
    let on = true
    setSaved(null)
    getManifest(key).then(
      (m) => on && setSaved(m?.state === 'complete' && rightFile(m)),
      () => on && setSaved(false),
    )
    return () => {
      on = false
    }
  }, [key, gen])
  const s = q.state()
  if (s.active.includes(key) || s.pending.includes(key)) return { kind: 'loading', p: s.progress[key] ?? 0 }
  if (full.has(key)) return { kind: 'failed', err: 'Not enough space on this device.' }
  if (s.failed[key]) return { kind: 'failed', err: saveTrouble() }
  return saved === null ? { kind: 'checking' } : saved ? { kind: 'saved' } : { kind: 'idle' }
}
