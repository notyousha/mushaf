import type { Place } from '../catalog/mosques'
import type { Reciter } from '../catalog/types'
import { addNames } from './words'

/**
 * Photos are kept a year on the device, so a replaced one needs a new file name (scripts/imam-portraits.py).
 * `big` is the source at its full size, for one face alone on a page; a list of those would stutter.
 */
export const imamFile = (id: string, big = false) => `haramain/imams/${id === 'dosari' ? 'dosari-2' : `${id}-${big ? 'big' : '3'}`}.webp`

/** The audio Worker. */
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
  /** The surahs recited, in order; the first names the recording in the player. [0] where they are not named. */
  surahs: number[]
  /** On Quran.com's CDN (mirrors.quranicaudio.com), streamed from there. */
  url: string
}

/**
 * A prayer as the Presidency of Religious Affairs publishes it on haramain.prh.gov.sa: a video, seen or only heard,
 * played from there, that names the imam but not the surahs. Their list is copied a few times a day, a file a month, by scripts/prayers.mjs;
 * the newest come through the audio Worker.
 */
export type Published = { id: string; date: string; place: Place; prayer: string; im: string | null; imam: string; ar: string; photo: string | null; url: string }
export type Day = { date: string; prayers: Published[] }
// shortcut: the preview site keeps the list, as scheduled jobs run only there; move it when 2.0 is on master.
const LIST = 'https://notyousha.github.io/mushaf-preview/prayers/'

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
const PRAYER_AR: Record<string, string> = { fajr: 'صلاة الفجر', maghrib: 'صلاة المغرب', isha: 'صلاة العشاء', jumuah: 'صلاة الجمعة' }
export const prayerName = (p: string) => PRAYER_NAME[p] ?? p.charAt(0).toUpperCase() + p.slice(1)

const months = new Map<string, { at: number; p: Promise<Record<string, Published[]>> }>()
/** The last fortnight as the Worker reads it now, by day: the monthly files are hours behind. Without it, they do. */
const newest = (): Promise<Record<string, Published[]>> => fetch(`${WORKER}/prayers`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
/** A month's prayers by day; this month's is asked again after three minutes. A month with none is empty. */
function month(ym: string) {
  const hit = months.get(ym)
  if (hit && (ym < makkahToday().slice(0, 7) || Date.now() - hit.at < 180e3)) return hit.p
  const recent: Promise<Record<string, Published[]>> = ym >= monthBefore(makkahToday().slice(0, 7)) ? newest() : Promise.resolve({})
  const p = fetch(`${LIST}${ym}.json`).then(async (r) => {
    if (!r.ok && r.status !== 404) throw new Error(`The prayers could not be loaded (${r.status}).`)
    const list = (r.ok ? await r.json() : {}) as Record<string, Published[]>
    for (const [d, x] of Object.entries(await recent)) if (d.startsWith(ym)) list[d] = x
    addNames(Object.values(list).flat().map((x) => [x.imam, x.ar] as const))
    return list
  })
  p.catch(() => months.delete(ym))
  months.set(ym, { at: Date.now(), p })
  return p
}
const monthBefore = (ym: string) => shiftDay(`${ym}-01`, -1).slice(0, 7)

/** One day ("YYYY-MM-DD"), or the newest published when none is given. */
export async function loadPrayers(date = ''): Promise<Day> {
  if (date) return { date, prayers: (await month(date.slice(0, 7)))[date] ?? [] }
  const now = makkahToday().slice(0, 7)
  for (const ym of [now, monthBefore(now)]) {
    const list = await month(ym)
    const last = Object.keys(list).sort().pop()
    if (last) return { date: last, prayers: list[last] }
  }
  return { date: makkahToday(), prayers: [] }
}

/** How many prayers each day of a month ("YYYY-MM") has, for the calendar. */
export const loadMonth = async (ym: string): Promise<Record<string, number>> => Object.fromEntries(Object.entries(await month(ym)).map(([d, x]) => [d, x.length]))

/** The last nine days, for the Haramain screens. */
export async function recentPrayers(): Promise<Published[]> {
  const from = shiftDay(makkahToday(), -8)
  const lists = await Promise.all([...new Set([makkahToday().slice(0, 7), from.slice(0, 7)])].map(month))
  return lists.flatMap((l) => Object.values(l).flat()).filter((x) => x.date >= from)
}

/** Their archive's first month. */
export const FIRST_MONTH = '2018-08'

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
    // Its name in the player, where no surah gives one (buildView).
    ...(p.surahs[0] === 0 ? { mushaf: PRAYER_AR[p.prayer] ?? '', tagEn: prayerName(p.prayer) } : {}),
    source: 'Haramain Platform, Presidency of Religious Affairs',
    photo: p.imamId ? imamFile(p.imamId) : null,
    released: 1,
    total: 1,
    surahs: [{ surah: p.surahs[0], url: p.url, fallbackUrl: null, bytes: 0, verified: false }],
  }
}

/** Today in Makkah, where the day's prayers are dated: Saudi time is UTC+3 all year, so the day turns at 21:00 UTC. */
export const makkahToday = (now = Date.now()) => new Date(now + 3 * 3600e3).toISOString().slice(0, 10)
export const shiftDay = (d: string, by: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + by * 86400e3).toISOString().slice(0, 10)
