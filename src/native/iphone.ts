import { loadLayout, pageForKey } from '../mushaf/data'
import { surahMeta } from '../catalog/load'
import { lsKey, lsPut } from '../storage/ns'
import { LAST_AYAH_KEY, LAST_READ_KEY, PLACED } from '../v2/stopped'
import { activeDays } from '../v2/practice'
import { send } from './shell'

/** What the iPhone app does outside the page: the daily reminder, and the widget's place in the Quran. */
const KEY = lsKey('v2-reminder')

/** An iPhone app from before the reminder never shows the setting for it. */
export const canRemind = () => typeof window !== 'undefined' && !!window.MushafNative?.ready && !!window.MushafNative.remind

/** Asks the iPhone for a reminder at this minute of the day, or for none. False: the reader has notifications off. */
export const remindIphone = (minute: number | null) =>
  new Promise<boolean>((done) => {
    window.MushafNative!.remind = (allowed) => {
      allowed && minute !== null ? lsPut(KEY, String(minute)) : localStorage.removeItem(KEY)
      done(allowed)
    }
    send('remind', minute ?? -1)
  })

/** Where the reader is: the page, and the ayah to go on from, or the first to begin on that page. Null before they have read. */
export async function placeNow(): Promise<{ page: number; surah: number; ayah: number; name: string; nameAr: string; days: string[] } | null> {
  const page = Number(localStorage.getItem(LAST_READ_KEY))
  if (!(page >= 1 && page <= 604)) return null
  let ref = localStorage.getItem(LAST_AYAH_KEY)
  if (!ref || (await pageForKey(`${ref}:1`)) !== page) {
    const words = (await loadLayout()).pages[page - 1].flatMap((l) => l.w.map((w) => w[1])).filter((k): k is string => !!k)
    ref = words.find((k) => k.endsWith(':1')) ?? words[0]
  }
  const [surah, ayah] = ref.split(':').map(Number)
  const meta = surahMeta[surah - 1]
  return { page, surah, ayah, name: meta.nameEn, nameAr: meta.name, days: activeDays().slice(-31) }
}

/** The widget is looked at once the app is left, so that is when it is told; and as the app opens, for one just added. */
export function tellPlace() {
  let told = ''
  const tell = () =>
    void placeNow().then((p) => {
      const now = JSON.stringify(p)
      if (!p || now === told) return
      told = now
      send('place', p)
    }, () => {})
  const left = () => document.visibilityState === 'hidden' && tell()
  addEventListener(PLACED, tell)
  document.addEventListener('visibilitychange', left)
  const first = setTimeout(tell, 4000)
  return () => {
    removeEventListener(PLACED, tell)
    document.removeEventListener('visibilitychange', left)
    clearTimeout(first)
  }
}
