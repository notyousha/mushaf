import { useEffect, useState } from 'react'
import { NS, lsKey, lsPut } from '../storage/ns'
import { requestPersistence } from '../storage/quota'
import { PAGES, printFonts, printPage } from './qf'

/** When every page's words were last fetched: they may be kept a week, so they are fetched again well before. */
const WHEN = lsKey('v2-print-words')
const THREE_DAYS = 3 * 86400e3
/** The service worker's name for the fonts (cn() in vite.config.ts). */
const FONTS = NS === 'mushaf' ? 'qf-fonts' : `${NS}-qf-fonts`

const canKeep = () => typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller && typeof caches !== 'undefined'
async function missing(): Promise<string[]> {
  const have = new Set((await (await caches.open(FONTS)).keys()).map((r) => r.url))
  return printFonts().filter((u) => !have.has(u))
}

/**
 * Brings the whole King Fahd mushaf to the phone behind the app, about 45 MB once, two files at a time: the service
 * worker keeps what passes through it. What is left goes on at the next launch.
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
      const lane = async () => {
        while (live && navigator.onLine && i < list.length) await one(list[i++])
      }
      await Promise.all([lane(), lane()])
      return live && i >= list.length
    }
    let busy = false
    const go = async () => {
      if (busy || !live || !navigator.onLine || !canKeep()) return
      busy = true
      try {
        // The words first: they are small, and a font without them draws nothing.
        if (!(Date.now() - Number(localStorage.getItem(WHEN) ?? 0) < THREE_DAYS)) {
          const all = await each(Array.from({ length: PAGES.v4 }, (_, i) => i + 1), async (n) => {
            for (let at: number | null = 1; at; ) at = ((await (await get(printPage(n, at))).json()) as { pagination: { next_page: number | null } }).pagination.next_page
          })
          if (all) lsPut(WHEN, String(Date.now()))
        }
        const list = await missing()
        if (list.length) void requestPersistence()
        await each(list, async (u) => (await get(u)).arrayBuffer())
      } catch {
        /* No connection, or no room: the next launch goes on from here. */
      }
      busy = false
    }
    const timer = setTimeout(go, 12000)
    addEventListener('online', go)
    return () => {
      live = false
      clearTimeout(timer)
      removeEventListener('online', go)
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
