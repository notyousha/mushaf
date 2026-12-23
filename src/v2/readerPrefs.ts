import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'

/** How the reader likes the page: shared by the Mushaf, Recite, Hifz, Exam and Settings. Kept on this device. */
export type ReaderPrefs = {
  /** The printed page, its ayahs in large type, ayahs with their translation, or word by word with each word's meaning. */
  view: 'page' | 'verses' | 'translation' | 'words'
  /** Dim everything but the line (or ayah) being read. */
  focus: boolean
  /** Type size of the ayah view, px. */
  verseSize: number
  /** A translation shown under each ayah in the ayah view; empty for none. */
  meaning: string
  /** The surah's name on the printed page: in the ornate band, or plain. */
  band: boolean
}
export const VERSE_SIZES = [26, 30, 34, 40, 48]
/** The mushaf page's colour: read by PageScreen when it opens. */
export const PAPER_KEY = lsKey('v2-paper')
export const PAPERS = [
  { id: 'white', label: 'White', bg: '#ffffff', ink: '#141210', dim: false },
  { id: 'cream', label: 'Cream', bg: '#f7f5f0', ink: '#1e1912', dim: false },
  { id: 'gold', label: 'Gold', bg: '#eedfbb', ink: '#2b2012', dim: false },
  { id: 'grey', label: 'Grey', bg: '#2c2d31', ink: '#e8e4dc', dim: true },
  { id: 'dark', label: 'Dark', bg: '#17181b', ink: '#ece6db', dim: true },
  { id: 'black', label: 'Black', bg: '#000000', ink: '#e3ded4', dim: true },
] as const
export type PaperId = (typeof PAPERS)[number]['id']

const KEY = lsKey('v2-reader')
const DEFAULTS: ReaderPrefs = { view: 'page', focus: false, verseSize: 34, meaning: '', band: true }
const read = (): ReaderPrefs => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ReaderPrefs>
    return {
      view: v.view === 'verses' || v.view === 'translation' || v.view === 'words' ? v.view : 'page',
      focus: v.focus === true,
      verseSize: VERSE_SIZES.includes(v.verseSize ?? 0) ? v.verseSize! : DEFAULTS.verseSize,
      meaning: typeof v.meaning === 'string' ? v.meaning : '',
      band: v.band !== false,
    }
  } catch {
    return DEFAULTS
  }
}
let now = read()
const subs = new Set<() => void>()
export function setReader(p: Partial<ReaderPrefs>) {
  now = { ...now, ...p }
  localStorage.setItem(KEY, JSON.stringify(now))
  subs.forEach((f) => f())
}
export const useReader = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => now,
  )
