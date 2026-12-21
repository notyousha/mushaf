import { useEffect, useState } from 'react'
import { deleteDownload, dlKey, getManifest } from '../db/downloads'
import { OutOfSpaceError } from '../download/chunked'
import { CatalogSource } from '../sources/CatalogSource'
import { requestPersistence } from '../storage/quota'

/**
 * Saving one surah for offline listening, with the existing chunked IndexedDB downloader (the same one the current
 * app uses; the player engine already plays a saved copy first). Jobs live here, outside any screen, so a download
 * carries on when the player closes or changes surah.
 */
type Job = { p: number; err: string; ctl: AbortController }
const jobs = new Map<string, Job>()
const subs = new Set<() => void>()
let finished = 0
const ping = () => subs.forEach((f) => f())

export type Dl = { kind: 'checking' } | { kind: 'idle' } | { kind: 'saved' } | { kind: 'loading'; p: number } | { kind: 'failed'; err: string }

export function startDownload(reciterId: string, surah: number, url: string, bytes?: number) {
  const key = dlKey(reciterId, surah)
  if (jobs.get(key) && !jobs.get(key)!.err) return
  const job: Job = { p: 0, err: '', ctl: new AbortController() }
  jobs.set(key, job)
  ping()
  void requestPersistence()
  new CatalogSource(reciterId, new Map([[surah, url]]))
    .fetchSurah(
      surah,
      (l, t) => {
        job.p = t ? l / t : 0
        ping()
      },
      job.ctl.signal,
      bytes || undefined,
    )
    .then(
      () => {
        jobs.delete(key)
        finished++
        ping()
      },
      (e: unknown) => {
        if ((e as Error)?.name === 'AbortError') jobs.delete(key)
        else job.err = e instanceof OutOfSpaceError ? 'Not enough space on this device.' : `Could not save it: ${(e as Error)?.message ?? e}`
        finished++
        ping()
      },
    )
}

export const cancelDownload = (reciterId: string, surah: number) => jobs.get(dlKey(reciterId, surah))?.ctl.abort()

export async function removeDownload(reciterId: string, surah: number) {
  await deleteDownload(dlKey(reciterId, surah))
  finished++
  ping()
}

/** Re-renders on any download's progress; `finished` changes when one ends or is removed. */
export function useDownloads() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    subs.add(f)
    return () => void subs.delete(f)
  }, [])
  return finished
}

export function useDownload(reciterId: string, surah: number): Dl {
  const key = dlKey(reciterId, surah)
  const gen = useDownloads()
  const [saved, setSaved] = useState<boolean | null>(null)
  useEffect(() => {
    let on = true
    setSaved(null)
    getManifest(key).then(
      (m) => on && setSaved(m?.state === 'complete'),
      () => on && setSaved(false),
    )
    return () => {
      on = false
    }
  }, [key, gen])
  const job = jobs.get(key)
  if (job) return job.err ? { kind: 'failed', err: job.err } : { kind: 'loading', p: job.p }
  return saved === null ? { kind: 'checking' } : saved ? { kind: 'saved' } : { kind: 'idle' }
}
