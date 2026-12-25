import type { Place } from '../catalog/mosques'
import type { Reciter } from '../catalog/types'
import { addNames } from './words'

/** Photos are kept a year on the device, so a replaced one needs a new file name. */
const NEWER: Record<string, string> = { dosari: 'dosari-2' }
export const imamFile = (id: string) => `haramain/imams/${NEWER[id] ?? id}.webp`

/** The Haramain's daily prayers, one day at a time, read by the audio Worker from Haramain Recordings (worker/src/salah.js). */
export const WORKER = 'https://mushaf-audio.mushaftarteel.workers.dev'

/** Why nothing came, in the app's own words: the browser's ("Failed to fetch", "Load failed") are English, and say nothing to a reader. */
export const whyNot = () => (navigator.onLine === false ? 'You are offline.' : 'It could not be loaded. Check the connection and try again.')

export type Prayer = {
  date: string
  place: Place
  /** fajr, dhuhr, asr, maghrib, isha, jumuah, taraweeh, tahajjud, eid, or whatever else haramain.info names. */
  prayer: string
  imam: string
  /** haramain.info's id for the imam, where the recording came from its live feed. */
  imamId?: string | null
  /** A night in parts (Taraweeh, Tahajjud): which part, from 1, and its label ("1st 6 Rakah", "Witr"). */
  n?: number
  part?: string
  /** As the blog writes it: "Yasin 1-19 & 20-35". */
  passage: string
  /** The surahs recited, in order; the first names the recording in the player. */
  surahs: number[]
  /** On Quran.com's CDN (mirrors.quranicaudio.com), streamed from there. */
  url: string
}

/** A prayer posted as video only (Dhuhr and Asr are prayed silently). */
export type PrayerVideo = { date: string; place: Place; prayer: string; imam: string; imamId: string | null; yt: string }
export type Day = { date: string; prayers: Prayer[]; videos?: PrayerVideo[] }

export const PRAYER_NAME: Record<string, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
  jumuah: "Jumu'ah",
  taraweeh: 'Taraweeh',
  tahajjud: 'Tahajjud',
  eid: 'Eid',
  istisqa: 'Istisqa',
  eclipse: 'Eclipse prayer',
  janazah: 'Janazah',
}
export const prayerName = (p: string) => PRAYER_NAME[p] ?? p.charAt(0).toUpperCase() + p.slice(1)

/** The feed names most imams by surname alone, spelt as each poster likes. Said in Arabic the same way: the surname, no more. */
const SURNAMES: [RegExp, string][] = [
  [/sudais/i, 'السديس'],
  [/shuraim/i, 'الشريم'],
  [/juhan[iy]/i, 'الجهني'],
  [/mu'?a[iy]q[ai]?l[iy]/i, 'المعيقلي'],
  [/baleela/i, 'بليلة'],
  [/doss?ar[iy]/i, 'الدوسري'],
  [/turki/i, 'التركي'],
  [/shamsan/i, 'الشمسان'],
  [/ghazz?awi/i, 'غزاوي'],
  [/khayy?at/i, 'خياط'],
  [/humaid/i, 'ابن حميد'],
  [/ali.*hudh?a[iy]f[iy]/i, 'علي الحذيفي'],
  [/ahmad.*hudh?a[iy]f[iy]/i, 'أحمد الحذيفي'],
  [/hudh?a[iy]f[iy]/i, 'الحذيفي'],
  [/thuba[iy]t[iy]/i, 'الثبيتي'],
  [/buda[iy]r/i, 'البدير'],
  [/qaa?sim/i, 'القاسم'],
  [/bu'?a[iy]jaa?n/i, 'البعيجان'],
  [/muhann?a/i, 'المهنا'],
  [/qarafi/i, 'القرافي'],
  [/b[ua]rhaji/i, 'برهجي'],
  [/maghamsi/i, 'المغامسي'],
  [/a[ae]?l[e]? (ash-?)?sh[ae][iy]kh/i, 'آل الشيخ'],
]
export const imamInArabic = (name: string) => {
  const hit = SURNAMES.find(([re]) => re.test(name))
  return hit ? `الشيخ ${hit[1]}` : ''
}
const days = new Map<string, { at: number; p: Promise<Day> }>()
/**
 * One day ("YYYY-MM-DD"), or the newest posted when none is given. Failures are not kept, so a retry asks again.
 * The last few days are still being posted, so they are asked again after three minutes rather than kept.
 */
export function loadPrayers(date = ''): Promise<Day> {
  const hit = days.get(date)
  const settled = date && date < shiftDay(makkahToday(), -3)
  let p = hit && (settled || Date.now() - hit.at < 180e3) ? hit.p : undefined
  if (!p) {
    p = fetch(`${WORKER}/salah${date ? `?date=${date}` : ''}`).then(async (r) => {
      if (!r.ok) throw new Error(`The prayers could not be loaded (${r.status}).`)
      const day = (await r.json()) as Day
      addNames([...day.prayers, ...(day.videos ?? [])].map((x) => [x.imam, imamInArabic(x.imam)] as const))
      return day
    })
    p.catch(() => days.delete(date))
    days.set(date, { at: Date.now(), p })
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
    id: `salah-${p.place}-${p.prayer}-${p.date}${p.n && p.n > 1 ? `-${p.n}` : ''}`,
    name: p.imam,
    nameEn: p.imam,
    fullName: p.imam,
    mushaf: `${where} ${prayerName(p.prayer)}`,
    mushafEn: `${where} ${prayerName(p.prayer)}${p.part ? `, ${p.part}` : ''} · ${p.date}`,
    source: 'Haramain Recordings, audio on Quran.com (QuranicAudio)',
    photo: p.imamId ? imamFile(p.imamId) : null,
    released: 1,
    total: 1,
    surahs: [{ surah: p.surahs[0], url: p.url, fallbackUrl: null, bytes: 0, verified: false }],
  }
}

/** Today in Makkah, where the day's prayers are dated: Saudi time is UTC+3 all year, so the day turns at 21:00 UTC. */
export const makkahToday = (now = Date.now()) => new Date(now + 3 * 3600e3).toISOString().slice(0, 10)
export const shiftDay = (d: string, by: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + by * 86400e3).toISOString().slice(0, 10)
