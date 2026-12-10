import type { Place } from '../catalog/mosques'
import type { Reciter } from '../catalog/types'

/** The Haramain's daily prayers, one day at a time, read by the audio Worker from Haramain Recordings (worker/src/salah.js). */
const WORKER = 'https://mushaf-audio.mushaftarteel.workers.dev'

export type Prayer = {
  date: string
  place: Place
  prayer: 'fajr' | 'maghrib' | 'isha' | 'jumuah'
  imam: string
  /** As the blog writes it: "Yasin 1-19 & 20-35". */
  passage: string
  /** The surahs recited, in order; the first names the recording in the player. */
  surahs: number[]
  /** On Quran.com's CDN (mirrors.quranicaudio.com), streamed from there. */
  url: string
}

export const PRAYER_NAME: Record<Prayer['prayer'], string> = { fajr: 'Fajr', maghrib: 'Maghrib', isha: 'Isha', jumuah: "Jumu'ah" }

const days = new Map<string, Promise<{ date: string; prayers: Prayer[] }>>()
/** One day ("YYYY-MM-DD"), or the newest posted when none is given. Failures are not kept, so a retry asks again. */
export function loadPrayers(date = ''): Promise<{ date: string; prayers: Prayer[] }> {
  let p = days.get(date)
  if (!p) {
    p = fetch(`${WORKER}/salah${date ? `?date=${date}` : ''}`).then(async (r) => {
      if (!r.ok) throw new Error(`The prayers could not be loaded (${r.status}).`)
      return r.json()
    })
    p.catch(() => days.delete(date))
    days.set(date, p)
  }
  return p
}

const months = new Map<string, Promise<Record<string, number>>>()
/** How many playable prayers each day of a month ("YYYY-MM") has, for the calendar. */
export function loadMonth(ym: string): Promise<Record<string, number>> {
  let p = months.get(ym)
  if (!p) {
    p = fetch(`${WORKER}/salah?month=${ym}`).then(async (r) => {
      if (!r.ok) throw new Error(`The calendar could not be loaded (${r.status}).`)
      return (await r.json()).days
    })
    p.catch(() => months.delete(ym))
    months.set(ym, p)
  }
  return p
}

/** The archive's first month: Haramain Recordings began posting in September 2006. */
export const FIRST_MONTH = '2006-09'

export const isPrayer = (id: string) => id.startsWith('salah-')

/** A prayer as the player knows a recording: one surah, the first recited, so the player and lock screen can name it. */
export function prayerReciter(p: Prayer): Reciter {
  const where = p.place === 'makkah' ? 'Makkah' : 'Madinah'
  return {
    id: `salah-${p.place}-${p.prayer}-${p.date}`,
    name: p.imam,
    nameEn: p.imam,
    fullName: p.imam,
    mushaf: `${where} ${PRAYER_NAME[p.prayer]}`,
    mushafEn: `${where} ${PRAYER_NAME[p.prayer]} · ${p.date}`,
    source: 'Haramain Recordings, audio on Quran.com (QuranicAudio)',
    photo: null,
    released: 1,
    total: 1,
    surahs: [{ surah: p.surahs[0], url: p.url, fallbackUrl: null, bytes: 0, verified: false }],
  }
}

/** Today in Makkah, where the day's prayers are dated. */
export const makkahToday = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)
export const shiftDay = (d: string, by: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + by * 86400e3).toISOString().slice(0, 10)
