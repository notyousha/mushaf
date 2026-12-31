import { useEffect, useState } from 'react'
import data from '../../data/haramain.json'
import roster from '../../data/imams.json'
import { addNames } from './words'
import { surahMeta } from '../catalog/load'
import { lsKey, lsPut } from '../storage/ns'
import type { Place } from '../catalog/mosques'
import { WORKER, whyNot, imamFile, makkahToday, prayerName, recentPrayers, shiftDay, type Prayer, type Published } from './salah'

/**
 * The Haramain today, from haramain.info (Haramain Recordings): who leads each
 * prayer, and the live streams. Read through the audio Worker's /haramain route
 * (worker/src/haramain.js), as their API sends no CORS headers. The recordings are not theirs, which they declined:
 * those are the Presidency's own (salah.ts).
 */

export type City = 'mk' | 'md'
export const CITY_PLACE: Record<City, Place> = { mk: 'makkah', md: 'madinah' }
export const CITY_NAME: Record<City, string> = { mk: 'Makkah', md: 'Madinah' }
export const MOSQUE_NAME: Record<City, string> = { mk: 'Masjid Al Haram', md: 'Masjid An Nabawi' }
export const MOSQUE_AR: Record<City, string> = { mk: 'المسجد الحرام', md: 'المسجد النبوي' }
/** The Saudi Broadcasting Authority's channels: the Quran channel from Makkah, the Sunnah channel from Madinah. */
export const CHANNEL: Record<City, string> = { mk: 'UCos52azQNBgW63_9uDJoPDA', md: 'UCROKYPep-UuODNwyipe6JMw' }
export const AUDIO_BASE = 'https://mirrors.quranicaudio.com/haramain/'

export type Part = { im: string | null; u: string; l: string | null; t: number }
export type Rec = { id: string; c: City; p: string; d: string; im: string[]; s: [number, string][]; parts: Part[]; yt: string | null; /** The Presidency's video, and its imam's name. */ mp4?: string; who?: string }
export type Video = { yt: string; c: City; d: string; pa: string | null; mu: string | null; who: string; pub: string }
export type Week = { c: City; from: string; to: string; at: string } & Record<Five, string[]> & { jumuah?: string[] }
export type Feed = { recs: Rec[]; videos: Video[]; weeks: Week[]; streams?: Partial<Record<City, { id: string; live: boolean } | null>>; held?: boolean; at?: string }

// ——— People ———

export type Imam = {
  roster: string | null
  title: string
  short: string
  fullName: string
  nameAr: string
  mosque: City
  current: boolean
  bio: string[]
  source: { url: string; name: string } | null
  facts: [string, string][]
}
export type Muadhin = { title: string; short: string; fullName: string; nameAr: string; mosque: City }
export const IMAMS = data.imams as unknown as Record<string, Imam>
export const MUADHINS = data.muadhins as unknown as Record<string, Muadhin>
// Their names for the Arabic menus: as the app's own lists have them, the full name otherwise.
const known = roster as Record<string, { name: string } | undefined>
addNames(
  [...Object.values(IMAMS), ...Object.values(MUADHINS).map((m) => ({ ...m, roster: null }))].flatMap((x) => {
    const ar = known[x.roster ?? '']?.name ?? x.nameAr
    return [[x.title, ar], [x.short, ar], [x.fullName, x.nameAr]] as const
  }),
)
export const imamPhoto = (id: string, big = false) => import.meta.env.BASE_URL + imamFile(id, big)
export const muadhinPhoto = (id: string) => `${import.meta.env.BASE_URL}haramain/muadhins/${id}-3.webp`
/** The haramain.info profile of one of the app's own people (data/imams.json or a studio reciter), if it has one. */
export const profileOf = (personId: string) => Object.keys(IMAMS).find((k) => IMAMS[k].roster === personId) ?? null
/** Recordings filed under another id than the man's own. Listed, not guessed: 'ghamdi-saad' (Saad) and
 *  'turki-abdulaziz' (Abdulaziz) are other men than the Haramain's Khalid Al-Ghamdi and Badr Al-Turki. */
const SAME_MAN: Record<string, string> = { 'burhaji-nabawi': 'burhaji', 'juhany-hafs': 'juhany', 'qdc-sudais': 'sudais' }
/** profileOf for a recording id. */
export const profileOfReciter = (id: string) => profileOf(SAME_MAN[id] ?? id)
export const shortName = (slug: string | null | undefined) => (slug ? (IMAMS[slug]?.short ?? slug.replace(/-/g, ' ')) : '')

// ——— Prayer times (Umm al-Qura, worked out on the device, as haramain.info does) ———

export const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type Five = (typeof FIVE)[number]
const COORD: Record<City, [number, number]> = { mk: [21.4225, 39.8262], md: [24.4672, 39.6111] }
/** haramain.info's minute offsets for Fajr, Dhuhr, Asr, Maghrib, Isha, which bring the sums to the mosques' own times. */
const OFFSET: Record<City, number[]> = { mk: [0.3, 1, -0.15, 1, 0], md: [0.3, 0.9, -0.15, 0.95, -0.05] }
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const fix = (a: number, b: number) => a - b * Math.floor(a / b)

function sun(jd: number): [decl: number, eqt: number] {
  const D = jd - 2451545
  const g = fix(357.529 + 0.98560028 * D, 360)
  const q = fix(280.459 + 0.98564736 * D, 360)
  const L = fix(q + 1.915 * Math.sin(rad(g)) + 0.02 * Math.sin(rad(2 * g)), 360)
  const e = 23.439 - 3.6e-7 * D
  const ra = deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15
  return [deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), q / 15 - fix(ra, 24)]
}

let hijri: Intl.DateTimeFormat | undefined
const hijriDays = new Map<string, readonly [number, number, number]>()
/** Hijri [year, month, day] of a Gregorian day, by the Umm al-Qura calendar. Making the calendar is slow, so it is made once and each day kept. */
export function hijriOf(date: string): readonly [number, number, number] {
  const had = hijriDays.get(date)
  if (had) return had
  hijri ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
  const parts = hijri.formatToParts(new Date(`${date}T12:00:00Z`))
  const n = (t: string) => Number(parts.find((x) => x.type === t)?.value)
  const day = [n('year'), n('month'), n('day')] as const
  hijriDays.set(date, day)
  return day
}
/** Written here: Chrome on Android has the calendar without its names, and wrote "16 July 1448 BC". */
const HIJRI_MONTHS = ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah']
/** "12 Rajab 1448". */
export const hijriLabel = (date: string) => {
  const [y, m, d] = hijriOf(date)
  return `${d} ${HIJRI_MONTHS[m - 1]} ${y}`
}

const memoTimes = new Map<string, Record<Five | 'sunrise', number>>()
/** The day's times in minutes after midnight, Saudi time (UTC+3). Isha is 90 minutes after Maghrib, 120 in Ramadan. */
export function prayerTimes(date: string, c: City): Record<Five | 'sunrise', number> {
  const key = c + date
  const hit = memoTimes.get(key)
  if (hit) return hit
  const [lat, lng] = COORD[c]
  let [y, m] = date.split('-').map(Number)
  const d = Number(date.slice(8))
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const A = Math.floor(y / 100)
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + (2 - A + Math.floor(A / 4)) - 1524.5 - lng / 360
  const noon = (t: number) => fix(12 - sun(jd + t)[1], 24)
  const at = (angle: number, t: number, before: boolean) => {
    const decl = sun(jd + t)[0]
    const cos = (-Math.sin(rad(angle)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat)))
    const T = deg(Math.acos(Math.max(-1, Math.min(1, cos)))) / 15
    return noon(t) + (before ? -T : T)
  }
  const asr = (t: number) => at(-deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(lat - sun(jd + t)[0])))))), t, false)
  let r = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18 }
  for (let i = 0; i < 2; i++)
    r = { fajr: at(18.5, r.fajr / 24, true), sunrise: at(0.833, r.sunrise / 24, true), dhuhr: noon(r.dhuhr / 24), asr: asr(r.asr / 24), sunset: at(0.833, r.sunset / 24, false) }
  const local = (h: number) => (h + 3 - lng / 15) * 60
  const o = OFFSET[c]
  const isha = hijriOf(date)[1] === 9 ? 120 : 90
  const out = {
    fajr: Math.ceil(local(r.fajr) + o[0]),
    sunrise: Math.floor(local(r.sunrise)),
    dhuhr: Math.ceil(local(r.dhuhr) + o[1]),
    asr: Math.ceil(local(r.asr) + o[2]),
    maghrib: Math.ceil(local(r.sunset) + o[3]),
    isha: Math.ceil(local(r.sunset) + isha + o[4]),
  }
  memoTimes.set(key, out)
  return out
}

export const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
/** "1 h 59 min", "35 min". */
export const until = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.max(1, min)} min`)
/** The Saudi date and the minute of the Saudi day. */
export function saudiNow(now = Date.now()): { date: string; minute: number } {
  const t = new Date(now + 3 * 3600e3)
  return { date: makkahToday(now), minute: t.getUTCHours() * 60 + t.getUTCMinutes() + t.getUTCSeconds() / 60 }
}
export const isFriday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() === 5

// ——— The schedule and today's strip ———

/** The week's schedule that covers the date: the newest-published where two cover it. */
export function weekFor(weeks: Week[], c: City, date: string): Week | null {
  return weeks.filter((w) => w.c === c && w.from <= date && date <= w.to).sort((a, b) => b.at.localeCompare(a.at))[0] ?? null
}
/** Who is down to lead a prayer: the first named, the second only when there is no first. */
export const scheduled = (w: Week | null, p: Five | 'jumuah'): string | null => w?.[p]?.[0] || w?.[p]?.[1] || null
/** Friday's Dhuhr is Jumu'ah, whose imam is announced by himself: the week's Dhuhr imam is not the one to name. */
const kindOf = (p: Five, date: string) => (p === 'dhuhr' && isFriday(date) ? 'jumuah' : p)

/** A recording (audio, or video only for the silent Dhuhr and Asr) of one mosque's prayer on one day; Friday's Dhuhr is Jumu'ah. */
export const recOf = (recs: Rec[], c: City, date: string, p: Five) =>
  recs.find((r) => r.c === c && r.d === date && (r.p === p || (p === 'dhuhr' && r.p === 'jumuah')) && (r.parts.length > 0 || !!r.mp4)) ?? null

export type Slot = {
  p: Five
  name: string
  time: number
  state: 'past' | 'next' | 'later'
  imam: string | null
  /** Who stands in if he cannot, where the week's schedule names one. */
  spare: string | null
  rec: Rec | null
  /** How much of the time from this prayer to the next has gone, 0 to 1. */
  fill: number
  /** Minutes until it, for the next prayer. */
  wait: number
}

/**
 * The strip under the hero: the five prayers of the Saudi day, the one coming next, and who leads each. A
 * posted recording names its imam; otherwise the week's schedule does.
 */
export function todayStrip(feed: Pick<Feed, 'recs' | 'weeks'> | null, c: City, now = Date.now()): { date: string; minute: number; slots: Slot[]; next: { p: Five; name: string; wait: number; imam: string | null } } {
  const { date, minute } = saudiNow(now)
  const t = prayerTimes(date, c)
  const week = weekFor(feed?.weeks ?? [], c, date)
  const nextIdx = FIVE.findIndex((p) => t[p] > minute)
  const slots = FIVE.map((p, i): Slot => {
    const rec = feed ? recOf(feed.recs, c, date, p) : null
    const end = i < 4 ? t[FIVE[i + 1]] : 24 * 60 + prayerTimes(shiftDay(date, 1), c).fajr
    return {
      p,
      name: p === 'dhuhr' && isFriday(date) ? "Jumu'ah" : prayerName(p),
      time: t[p],
      state: i === nextIdx ? 'next' : minute >= t[p] ? 'past' : 'later',
      imam: rec?.im[0] ?? scheduled(week, kindOf(p, date)),
      spare: rec || !week?.[kindOf(p, date)]?.[0] ? null : (week[kindOf(p, date)]?.[1] ?? null),
      rec,
      fill: Math.max(0, Math.min(1, (minute - t[p]) / (end - t[p]))),
      wait: Math.ceil(t[p] - minute),
    }
  })
  const next =
    nextIdx >= 0
      ? { p: FIVE[nextIdx], name: slots[nextIdx].name, wait: slots[nextIdx].wait, imam: slots[nextIdx].imam }
      : { p: 'fajr' as Five, name: 'Fajr', wait: Math.ceil(24 * 60 + prayerTimes(shiftDay(date, 1), c).fajr - minute), imam: scheduled(weekFor(feed?.weeks ?? [], c, shiftDay(date, 1)), 'fajr') }
  return { date, minute, slots, next }
}

/** A prayer recorded every day, prayed today and not posted yet: Home says so, rather than leave an older one looking like the last. */
export function awaited(slots: Slot[]): Slot | null {
  const last = slots.filter((s) => s.state === 'past' && ['fajr', 'maghrib', 'isha'].includes(s.p)).at(-1)
  return last && !(last.rec && recPrayers(last.rec).length) ? last : null
}

/** The same strip for the day before (-1) or after (1): what was prayed, or who is due. */
export function dayStrip(feed: Pick<Feed, 'recs' | 'weeks'> | null, c: City, off: -1 | 0 | 1, now = Date.now()): { date: string; slots: Slot[] } {
  const { date, slots } = todayStrip(feed, c, now + off * 86_400_000)
  return { date, slots: off ? slots.map((s) => ({ ...s, state: off < 0 ? 'past' : 'later' })) : slots }
}

/** Which night of Ramadan it is in a city, 1 to 30, or null outside it. The night comes before its day, so it begins at Maghrib. */
export function ramadanNight(c: City, now = Date.now()): number | null {
  const { date, minute } = saudiNow(now)
  const of = minute >= prayerTimes(date, c).maghrib ? shiftDay(date, 1) : date
  const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).formatToParts(new Date(`${of}T12:00:00Z`))
  const get = (k: string) => Number(parts.find((x) => x.type === k)?.value)
  return get('month') === 9 ? get('day') : null
}

/** The light over the mosque now, from its own prayer times. */
export function skyOf(date: string, minute: number, c: City): 'night' | 'dawn' | 'day' | 'dusk' {
  const t = prayerTimes(date, c)
  if (minute < t.fajr || minute >= t.isha) return 'night'
  return minute < t.sunrise + 30 ? 'dawn' : minute < t.maghrib - 30 ? 'day' : 'dusk'
}

/** Seconds until a time of the Saudi day given in minutes. */
export const secondsTo = (time: number, now = Date.now()) => time * 60 - ((Math.floor(now / 1000) + 3 * 3600) % 86_400)

/** A Saudi clock time on this device's own clock, or null where they are the same. */
export function localTime(time: number, offset = new Date().getTimezoneOffset()): string | null {
  return offset === -180 ? null : hhmm((time - 180 - offset + 2 * 1440) % 1440)
}

// ——— Recordings as the player's prayers ———

const surahName = (n: number) => surahMeta.find((m) => m.surah === n)?.nameEn ?? `Surah ${n}`
export const passageOf = (s: Rec['s']) => s.map(([n, a]) => `${surahName(n)}${a ? ` ${a}` : ''}`).join(', ')

/**
 * A recording's parts as prayers the player can play, as the Worker's /salah does: a khutbah, or a recording
 * with no surah named, has no surah to name it by and is left out.
 */
export function recPrayers(r: Rec): Prayer[] {
  if (r.mp4) return [{ date: r.d, place: CITY_PLACE[r.c], prayer: r.p, imam: r.who ?? '', imamId: r.im[0] ?? null, n: Number(r.id), passage: '', surahs: [0], url: r.mp4 }]
  if (!r.s.length) return []
  const parts = r.parts.filter((x) => !/khutbah/i.test(x.l ?? ''))
  return parts.map((x, i) => ({
    date: r.d,
    place: CITY_PLACE[r.c],
    prayer: r.p,
    imam: IMAMS[x.im ?? r.im[0]]?.title ?? shortName(x.im ?? r.im[0]),
    imamId: x.im ?? r.im[0] ?? null,
    passage: parts.length > 1 ? `${x.l ?? `Part ${i + 1}`} · ${passageOf(r.s)}` : passageOf(r.s),
    surahs: [...new Set(r.s.map(([n]) => n))],
    url: AUDIO_BASE + x.u,
    ...(parts.length > 1 ? { n: i + 1, part: x.l ?? `Part ${i + 1}` } : {}),
  }))
}

const ORDER = ['fajr', 'eid', 'dhuhr', 'jumuah', 'asr', 'maghrib', 'isha', 'taraweeh', 'tahajjud']
const rank = (p: string) => (ORDER.includes(p) ? ORDER.indexOf(p) : ORDER.length)
/** Newest first: by day, then later prayers first. */
export const byNewest = (a: Rec, b: Rec) => b.d.localeCompare(a.d) || rank(b.p) - rank(a.p)

/** The newest recording of a mosque that can be played. */
export const latestOf = (feed: Pick<Feed, 'recs'> | null, c: City) => feed?.recs.filter((r) => r.c === c && recPrayers(r).length).sort(byNewest)[0] ?? null

/** Who led what, day by day, newest first: the "Earlier this week" table. */
export function weekTable(feed: Feed | null, c: City, today: string): { date: string; cells: { p: Five; name: string; rec: Rec | null }[] }[] {
  if (!feed) return []
  const days = [...new Set(feed.recs.filter((r) => r.c === c && r.d < today).map((r) => r.d))].sort().reverse()
  return days.map((d) => ({ date: d, cells: FIVE.map((p) => ({ p, name: p === 'dhuhr' && isFriday(d) ? "Jumu'ah" : prayerName(p), rec: recOf(feed.recs, c, d, p) })) }))
}

/** A recording led by one imam, newest first. */
export const recsBy = (feed: Feed | null, slug: string) => feed?.recs.filter((r) => r.im.includes(slug) || r.parts.some((x) => x.im === slug)).sort(byNewest) ?? []
/** The embed for a mosque's live stream: the video haramain.info found live, else the channel's live stream. */
export function liveEmbed(feed: Feed | null, c: City): string {
  const s = feed?.streams?.[c]
  return s?.live && s.id ? `https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&playsinline=1` : `https://www.youtube-nocookie.com/embed/live_stream?channel=${CHANNEL[c]}&autoplay=1&playsinline=1`
}

// ——— Keeping it fresh ———

/**
 * Calls `load` every three minutes while the page is in front, and as soon as it comes back to the front if
 * the last call was more than a minute and a half ago: how haramain.info's own site keeps itself current.
 */
export function whenFresh(load: () => unknown): () => void {
  let last = Date.now()
  const run = () => {
    if (document.hidden) return
    last = Date.now()
    void load()
  }
  const timer = setInterval(run, 180e3)
  const vis = () => !document.hidden && Date.now() - last > 90e3 && run()
  document.addEventListener('visibilitychange', vis)
  addEventListener('online', run)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', vis)
    removeEventListener('online', run)
  }
}

const LAST = lsKey('v2-haramain-last')
export type Known = Pick<Feed, 'recs' | 'weeks'>
/** What Home's first frame needs of the feed, kept on the device: each mosque's newest recording, and who leads. */
export function remember(feed: Feed) {
  try {
    const recs = (['mk', 'md'] as const).flatMap((c) => latestOf(feed, c) ?? [])
    lsPut(LAST, JSON.stringify({ recs, weeks: feed.weeks }))
  } catch {
    // Full or private storage: the feed is only awaited, as before.
  }
}
export function remembered(): Known | null {
  try {
    const x = JSON.parse(localStorage.getItem(LAST) ?? 'null') as Known | null
    // A copy kept from before names haramain.info's recordings.
    return Array.isArray(x?.recs) && Array.isArray(x.weeks) ? { ...x, recs: x.recs.filter((r: Rec) => r.mp4) } : null
  } catch {
    return null
  }
}

/** A prayer the Presidency published, as the Haramain screens know a recording. */
export const recFrom = (x: Published): Rec => ({ id: x.id, c: x.place === 'makkah' ? 'mk' : 'md', p: x.prayer, d: x.date, im: x.im ? [x.im] : [], s: [], parts: [], yt: null, mp4: x.url, who: x.imam })

let cached: { feed: Feed; at: number } | null = null
let inflight: Promise<Feed> | null = null
const listeners = new Set<() => void>()
/** The feed, shared by every Haramain screen; asked again when the cached copy is over 90 seconds old. */
export function loadFeed(force = false): Promise<Feed> {
  if (cached && !force && Date.now() - cached.at < 90e3) return Promise.resolve(cached.feed)
  inflight ??= Promise.all([fetch(`${WORKER}/haramain`), recentPrayers().catch(() => null)])
    .then(async ([r, recent]) => {
      if (!r.ok) throw new Error(`haramain.info could not be reached (${r.status}).`)
      const feed = (await r.json()) as Feed
      feed.videos = []
      feed.recs = recent?.map(recFrom) ?? cached?.feed.recs.filter((x) => x.mp4) ?? []
      cached = { feed, at: Date.now() }
      remember(feed)
      listeners.forEach((f) => f())
      return feed
    })
    .finally(() => (inflight = null))
  return inflight
}

/** The feed for a screen, kept current while it is open; a failure keeps the last copy and says so. */
export function useHaramain(): { feed: Feed | null; error: string; retry: () => void } {
  const [feed, setFeed] = useState<Feed | null>(cached?.feed ?? null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    const load = () =>
      loadFeed().then(
        (f) => live && (setFeed(f), setError('')),
        () => live && setError(whyNot()),
      )
    const on = () => cached && live && setFeed(cached.feed)
    listeners.add(on)
    void load()
    const stop = whenFresh(load)
    return () => {
      live = false
      listeners.delete(on)
      stop()
    }
  }, [])
  return {
    feed,
    error,
    retry: () => {
      setError('')
      loadFeed(true).then(setFeed, () => setError(whyNot()))
    },
  }
}

/** The clock, ticking on each minute, for the strip's countdowns. */
export function useMinute(): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      setNow(Date.now())
      t = setTimeout(tick, 60e3 - (Date.now() % 60e3) + 40)
    }
    t = setTimeout(tick, 60e3 - (Date.now() % 60e3) + 40)
    const vis = () => !document.hidden && setNow(Date.now())
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])
  return now
}

