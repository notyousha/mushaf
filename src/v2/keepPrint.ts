import { useEffect, useState } from 'react'
import { NS, lsKey, lsPut } from '../storage/ns'
import { requestPersistence } from '../storage/quota'
import { PAGES, printFonts, printPage } from './qf'

/** When every page's words were last fetched: they may be kept a week, so they are fetched again well before. */
const WHEN = lsKey('v2-print-words')
const THREE_DAYS = 3 * 86400e3
/** The service worker's name for the fonts (cn() in vite.config.ts). */
const FONTS = NS === 'mushaf' ? 'qf-fonts' : `${NS}-qf-fonts`
const WORDS = NS === 'mushaf' ? 'qf-week' : `${NS}-qf-week`

const canKeep = () => typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller && typeof caches !== 'undefined'
async function missing(): Promise<string[]> {
  const have = new Set((await (await caches.open(FONTS)).keys()).map((r) => r.url))
  return printFonts().filter((u) => !have.has(u))
}

/** Every King Fahd page can be drawn from this phone: all the fonts, and all the words, which are kept a week. */
export async function printWhole(): Promise<boolean> {
  // No cache to ask: each page is tried by itself.
  if (typeof caches === 'undefined') return true
  if (!(Date.now() - Number(localStorage.getItem(WHEN) ?? 0) < 7 * 86400e3)) return false
  if ((await missing()).length) return false
  const have = new Set((await (await caches.open(WORDS)).keys()).map((r) => r.url))
  return Array.from({ length: PAGES.v4 }, (_, i) => printPage(i + 1)).every((u) => have.has(u))
}

/** printWhole for the reader, asked again whenever the internet goes; null until it is known. */
export function usePrintWhole() {
  const [whole, setWhole] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    const look = () => void printWhole().then((w) => live && setWhole(w), () => live && setWhole(false))
    look()
    addEventListener('offline', look)
    return () => {
      live = false
      removeEventListener('offline', look)
    }
  }, [])
  return whole
}

/**
 * Brings the whole King Fahd mushaf to the phone behind the app, about 45 MB once, four files at a time: the service
 * worker keeps what passes through it. What is left is tried again a minute later, and at the next launch.
 */
export function useKeepPrint() {
  useEffect(() => {
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
    let live = true
    const get = async (url: string) => {
      const r = await fetch(url)
      if (!r.ok) throw new Error(`${r.status}`)
      return r
    }
    const each = async <T,>(list: T[], one: (x: T) => Promise<unknown>) => {
      let i = 0
      let missed = 0
      // One file lost must not end the rest; many in a row, and there is no connection.
      const lane = async () => {
        while (live && navigator.onLine && missed < 8 && i < list.length) await one(list[i++]).catch(() => void missed++)
      }
      await Promise.all([lane(), lane(), lane(), lane()])
      return live && i >= list.length && !missed
    }
    let busy = false
    let timer = 0
    const go = async () => {
      if (busy || !live || !navigator.onLine || !canKeep()) return
      busy = true
      let all = true
      try {
        // The words first: they are small, and a font without them draws nothing.
        if (!(Date.now() - Number(localStorage.getItem(WHEN) ?? 0) < THREE_DAYS)) {
          all = await each(Array.from({ length: PAGES.v4 }, (_, i) => i + 1), async (n) => {
            for (let at: number | null = 1; at; ) at = ((await (await get(printPage(n, at))).json()) as { pagination: { next_page: number | null } }).pagination.next_page
          })
          if (all) lsPut(WHEN, String(Date.now()))
        }
        const list = await missing()
        if (list.length) void requestPersistence()
        all = (await each(list, async (u) => (await get(u)).arrayBuffer())) && all
      } catch {
        // No room, or no cache to be had: the next launch goes on from here.
      }
      busy = false
      if (!all && live) timer = window.setTimeout(go, 60000)
    }
    timer = window.setTimeout(go, 6000)
    addEventListener('online', go)
    // The very first launch: the worker that keeps them takes over only once it is installed.
    navigator.serviceWorker?.addEventListener('controllerchange', go)
    return () => {
      live = false
      clearTimeout(timer)
      removeEventListener('online', go)
      navigator.serviceWorker?.removeEventListener('controllerchange', go)
    }
  }, [])
}

/** How many of the 604 printed pages are on this phone, while Settings shows it. */
export function usePrintKept() {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => {
    if (typeof caches === 'undefined') return
    const look = () => void missing().then((m) => setN(Math.min(PAGES.v4, PAGES.v4 + 1 - m.length)), () => {})
    look()
    const timer = setInterval(look, 3000)
    return () => clearInterval(timer)
  }, [])
  return n
}
