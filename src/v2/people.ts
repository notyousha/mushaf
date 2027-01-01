import imamData from '../../data/imams.json'
import voiceData from '../../data/voices.json'
import { surahMeta } from '../catalog/load'
import { yearRows, type Place } from '../catalog/mosques'
import { foldArabic, foldLatin, searchSurahs } from '../catalog/search'
import { addNames } from './words'
import type { Frame, Reciter, SurahMeta, SurahView } from '../catalog/types'

/**
 * People, for finding a reciter: every Haramain imam on the roster and every
 * studio reciter, one entry per human. A studio recording belongs to an imam
 * only when the English names match exactly, so Badr Al-Turki and Abdulaziz
 * Al-Turki stay two people.
 */

type RosterEntry = { name: string; nameEn: string; photo?: string; serves?: string[]; frames?: { card?: Frame; player?: Frame } }
const roster = imamData as Record<string, RosterEntry>
// Known before the catalogue has come, or the first lists drawn would hold their English names.
addNames(Object.values(roster).map((e) => [e.nameEn, e.name] as const))
const voices = voiceData as unknown as Record<string, Record<string, string[]>>

export const PLACES2: Place[] = ['makkah', 'madinah']
export const placeRoute = (p: Place) => (p === 'makkah' ? 'haram' : 'nabawi')

export type Season = { place: Place; year: number; ce: number | null }
export type Person = {
  id: string
  name: string
  nameEn: string
  photo: string | null
  frame: Frame | null
  /** Studio mushafs this person recorded. */
  studio: Reciter[]
  /** Ramadans this person led, newest first. */
  seasons: Season[]
}

export function buildPeople(reciters: Reciter[]): Person[] {
  const studio = reciters.filter((r) => !/^(haram|nabawi)-\d+$/.test(r.id))
  const out: Person[] = []
  const claimed = new Set<string>()
  for (const [id, e] of Object.entries(roster)) {
    const mine = studio.filter((r) => r.nameEn === e.nameEn)
    mine.forEach((r) => claimed.add(r.id))
    const seasons: Season[] = []
    for (const place of PLACES2)
      for (const row of yearRows(place)) {
        // Led the year, or read at least one surah of it where the year names its voices.
        const named = Object.values(voices[`${place}-${row.year}`] ?? {}).some((ids) => ids.includes(id))
        if (row.imams.includes(id) || named) seasons.push({ place, year: row.year, ce: row.ce })
      }
    seasons.sort((a, b) => b.year - a.year)
    const withPhoto = mine.find((r) => r.photo)
    out.push({
      id,
      name: e.name,
      nameEn: e.nameEn,
      photo: e.photo ?? withPhoto?.photo ?? null,
      frame: e.frames?.card ?? withPhoto?.frames?.card ?? null,
      studio: mine,
      seasons,
    })
  }
  // Studio-only people, grouped by name (two Husary mushafs are one Husary).
  for (const r of studio) {
    if (claimed.has(r.id)) continue
    const same = studio.filter((x) => x.nameEn === r.nameEn && !claimed.has(x.id))
    same.forEach((x) => claimed.add(x.id))
    const withPhoto = same.find((x) => x.photo)
    out.push({ id: r.id, name: r.name, nameEn: r.nameEn, photo: withPhoto?.photo ?? null, frame: withPhoto?.frames?.card ?? null, studio: same, seasons: [] })
  }
  return out
}

/** The mosques he serves or served in, for putting the reciters of Makkah or Madinah first. */
export const servedIn = (p: Pick<Person, 'id' | 'seasons'>): Place[] => (roster[p.id]?.serves as Place[] | undefined) ?? [...new Set(p.seasons.map((x) => x.place))]

export const ORDERS = [
  ['name', 'By name'],
  ['makkah', 'Makkah first'],
  ['madinah', 'Madinah first'],
  ['recent', 'Played lately'],
  ['most', 'Most surahs'],
] as const
export type Order = (typeof ORDERS)[number][0]
export const countOf = (p: Person) => Math.max(...p.studio.map((r) => r.surahs.filter((s) => s.url).length))

/** The reciters in the order chosen, in named groups where a mosque comes first. `played`: recording ids, the last one first. */
export function inOrder(people: Person[], order: Order, played: string[]): { title: string; people: Person[] }[] {
  const all = [...people].sort((a, b) => a.nameEn.localeCompare(b.nameEn))
  if (order === 'makkah' || order === 'madinah') {
    const other = order === 'makkah' ? 'madinah' : 'makkah'
    const here = all.filter((p) => servedIn(p).includes(order))
    const there = all.filter((p) => !here.includes(p) && servedIn(p).includes(other))
    const rest = all.filter((p) => !here.includes(p) && !there.includes(p))
    const name = { makkah: 'Makkah', madinah: 'Madinah' }
    return [{ title: name[order], people: here }, { title: name[other], people: there }, { title: 'Other reciters', people: rest }].filter((x) => x.people.length)
  }
  if (order === 'recent') {
    const at = (p: Person) => ((i) => (i < 0 ? Infinity : i))(played.findIndex((id) => p.studio.some((r) => r.id === id)))
    all.sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)))
  }
  if (order === 'most') all.sort((a, b) => countOf(b) - countOf(a))
  return [{ title: '', people: all }]
}

/** Who recited a surah in a given Ramadan, by roster id, where the year records it. */
export const voicesOf = (place: Place, year: number, surah: number): string[] => voices[`${place}-${year}`]?.[String(surah)] ?? []
export const imamName = (id: string) => roster[id]?.nameEn ?? null

// ——— Search ———

const PLACE_WORDS: Record<string, Place> = {}
for (const w of ['makkah', 'makka', 'mecca', 'mekka', 'makah', 'meccah', 'haram', 'مكة', 'مكه', 'الحرام', 'الحرم']) PLACE_WORDS[w] = 'makkah'
for (const w of ['madinah', 'madina', 'medina', 'medinah', 'madinah', 'nabawi', 'nabawy', 'المدينة', 'المدينه', 'النبوي'])
  PLACE_WORDS[w] = 'madinah'
const STOP = new Set(['ramadan', 'ramzan', 'ramadhan', 'رمضان', 'taraweeh', 'tarawih', 'تراويح', 'in', 'from', 'year', 'the', 'masjid', 'al', 'mosque'])

const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
const isArabic = (s: string) => /[؀-ۿ]/.test(s)

export type RamadanHit = Season & { imams: string[] }
export type Results = {
  people: Person[]
  ramadans: RamadanHit[]
  surahs: SurahMeta[]
  /** A surah and a mosque but no year: every Ramadan of that surah there. */
  timeMachine: { surah: number; place: Place } | null
}

/** Other common spellings of a first name or surname that folding does not reach. */
const ALSO: Record<string, string[]> = {
  'abu-zaid': ['Osama Abu Zaid', 'Osamah Abu Zayd', 'Usama Abu Zeid'],
  tunaiji: ['Khalifa Tunaji', 'Khalifah Taniji'],
  maasrawi: ['Ahmed Eissa Al-Masrawi', 'Ahmed Al-Maasarawi', 'Ahmad El Maasaraawi'],
}

function matchesPerson(p: Person, q: string): number {
  if (isArabic(q)) {
    const f = foldArabic(q)
    return foldArabic(p.name).includes(f) || p.studio.some((r) => foldArabic(r.name).includes(f)) ? 1 : 0
  }
  const f = foldLatin(q)
  if (f.length < 2) return 0
  const whole = foldLatin(p.nameEn)
  if (!whole.includes(f)) return ALSO[p.id]?.some((n) => foldLatin(n).includes(f)) ? 1 : 0
  // A surname match ranks first: "ghamdi" before a first name that happens to contain it.
  const last = foldLatin(p.nameEn.split(/\s+/).pop() ?? '')
  return last.includes(f) ? 2 : 1
}

export function searchAll(query: string, people: Person[]): Results {
  const empty: Results = { people: [], ramadans: [], surahs: [], timeMachine: null }
  const words = digits(query.trim().toLowerCase()).split(/[\s,]+/).filter(Boolean)
  if (!words.length) return empty

  const places = new Set<Place>()
  const hijri = new Set<number>()
  const ce = new Set<number>()
  const rest: string[] = []
  for (const w of words) {
    const bare = w.replace(/^(al-|al|el-)(?=[a-z])/, '')
    if (PLACE_WORDS[w] || PLACE_WORDS[bare]) places.add(PLACE_WORDS[w] ?? PLACE_WORDS[bare])
    else if (/^\d{4}$/.test(w) && +w >= 1400 && +w <= 1500) hijri.add(+w)
    else if (/^\d{4}$/.test(w) && +w >= 1950 && +w <= 2100) ce.add(+w)
    else if (!STOP.has(w)) rest.push(w)
  }
  const text = rest.join(' ')

  let found: Person[] = []
  if (text) {
    found = people
      .map((p) => ({ p, s: matchesPerson(p, text) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || b.p.seasons.length - a.p.seasons.length)
      .map((x) => x.p)
  }

  let surahs: SurahMeta[] = []
  if (text && !found.length) {
    const views = surahMeta.map((m) => ({ ...m, released: true, verified: true, url: null, fallbackUrl: null, bytes: 0, voice: null, voiceEn: null, voicePhoto: null, voiceId: null }) as SurahView)
    surahs = searchSurahs(views, text)
      .slice(0, 8)
      .map((v) => surahMeta.find((m) => m.surah === v.surah)!)
  }

  const hasYear = hijri.size > 0 || ce.size > 0
  const ramadans: RamadanHit[] = []
  if (hasYear || found.length || places.size) {
    const leader = found[0]
    for (const place of PLACES2) {
      if (places.size && !places.has(place)) continue
      for (const row of yearRows(place)) {
        if (hasYear && !hijri.has(row.year) && !(row.ce !== null && ce.has(row.ce))) continue
        if (leader && !row.imams.includes(leader.id)) continue
        if (!hasYear && !leader && surahs.length) continue // a surah and a mosque: the time machine says it better
        ramadans.push({ place, year: row.year, ce: row.ce, imams: row.imams })
      }
    }
    ramadans.sort((a, b) => b.year - a.year || a.place.localeCompare(b.place))
  }

  const timeMachine = surahs.length && !hasYear && places.size === 1 ? { surah: surahs[0].surah, place: [...places][0] } : null
  // A name that is only a mosque word or a year leaves no people to show.
  return { people: found, ramadans: text && !found.length && !surahs.length ? [] : ramadans, surahs, timeMachine }
}
