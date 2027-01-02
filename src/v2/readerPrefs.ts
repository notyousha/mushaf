import { useSyncExternalStore } from 'react'
import { lsKey, lsPut } from '../storage/ns'

/** How the reader likes the page: shared by the Mushaf, Recite, Hifz, Exam and Settings. Kept on this device. */
export type ReaderPrefs = {
  /** The printed page, its ayahs in large type, ayahs with their translation, or word by word with each word's meaning. */
  view: 'page' | 'verses' | 'translation' | 'words'
  /** Dim everything but the line (or ayah) being read. */
  focus: boolean
  /** Type size of the ayah view, px. This and `meaningSize` are those of the view that is open (`sizes`). */
  verseSize: number
  /** Type size of translations, tafsir and the words' meanings, px. */
  meaningSize: number
  /** A translation shown under each ayah in the ayah view; empty for none. */
  meaning: string
  /** The surah's name on the printed page: in the ornate band, or plain. */
  band: boolean
  /** The letters' colour: the paper's own, or one of its two others (`INKS`). */
  ink: InkId
  /** A coloured paper deepens towards its foot, or stays plain. */
  edges: 'plain' | 'tint'
  /** What marks the word being read: a piece of glass, or a glow. */
  cursor: 'glass' | 'glow'
  /** The cursor takes the glass's colour. */
  /** Recite and Hifz turn the page when the voice passes its end. */
  follow: boolean
  /** The bars leave by themselves while reading. */
  hide: boolean
  /** The phone stays lit while a page is open. */
  awake: boolean
  /** The bar above the page names the surah in Arabic. */
  arabic: boolean
  /** Room between the lines of the ayahs with their translation. */
  gap: 'close' | 'normal' | 'wide'
  /** Word by word: each word's meaning under it. */
  gloss: boolean
  /** The language of those meanings. There are none in Arabic. */
  glossLang: 'en' | 'ur'
  /** The recording button's colours (glass.css). */
  silk: SilkId
  /** Reading, Translation and Words each keep their own two sizes; one never changed has the sizes it was reached with. */
  sizes: Partial<Record<Tab, Sizes>>
}
export type Tab = 'page' | 'translation' | 'words'
type Sizes = { verseSize: number; meaningSize: number }
/** The tab of the reading card a view belongs to. */
export const tabOf = (view: ReaderPrefs['view']): Tab => (view === 'verses' ? 'page' : view)
export const SILKS = [
  { id: 'mauiza', label: 'Gold and white', fill: 'linear-gradient(120deg, #ffcc54 50%, #fff 50%)' },
  { id: 'emerald', label: 'Emerald and gold', fill: 'linear-gradient(120deg, #0f8a66, #f0cb6e)' },
  { id: 'gold', label: 'Gold', fill: 'linear-gradient(120deg, #a8721c, #f7dc97)' },
  { id: 'rose', label: 'Rose', fill: 'linear-gradient(120deg, #c84f7c, #ffc58a)' },
  { id: 'night', label: 'Night blue', fill: 'linear-gradient(120deg, #2457b8, #63d0cf)' },
] as const
export type SilkId = (typeof SILKS)[number]['id']
export const VERSE_SIZES = [26, 30, 34, 40, 48]
export const MEANING_SIZES = [17, 20, 24, 28, 34]
/** The mushaf page's colour: read by PageScreen when it opens. */
export const PAPER_KEY = lsKey('v2-paper')
export const PAPERS = [
  { id: 'white', label: 'White', bg: '#ffffff', ink: '#141210', dim: false },
  { id: 'cream', label: 'Cream', bg: '#f7f5f0', ink: '#1e1912', dim: false },
  { id: 'gold', label: 'Gold', bg: '#eedfbb', ink: '#2b2012', dim: false },
  { id: 'green', label: 'Green', bg: '#e4ecdf', ink: '#17201a', dim: false },
  { id: 'rose', label: 'Rose', bg: '#f2e3e2', ink: '#2a1718', dim: false },
  { id: 'blue', label: 'Blue', bg: '#e6edf5', ink: '#141c28', dim: false },
  { id: 'grey', label: 'Grey', bg: '#2c2d31', ink: '#e8e4dc', dim: true },
  { id: 'dark', label: 'Dark', bg: '#17181b', ink: '#ece6db', dim: true },
  { id: 'black', label: 'Black', bg: '#000000', ink: '#e3ded4', dim: true },
] as const
export type PaperId = (typeof PAPERS)[number]['id']
export const INKS = [
  { id: 'std', label: 'Standard', light: '', dark: '' },
  { id: 'soft', label: 'Soft', light: '#55514a', dark: '#bfbec6' },
  { id: 'warm', label: 'Warm', light: '#5a3b1c', dark: '#f0dfb4' },
] as const
export type InkId = (typeof INKS)[number]['id']
/** The reader's paper. Never chosen, or Automatic: cream by day, black where the app is dark. */
export const paperNow = (dark: boolean) => PAPERS.find((x) => x.id === localStorage.getItem(PAPER_KEY)) ?? PAPERS.find((x) => x.id === (dark ? 'black' : 'cream'))!
export const inkOn = (paper: (typeof PAPERS)[number], ink: InkId) => INKS.find((x) => x.id === ink)![paper.dim ? 'dark' : 'light'] || paper.ink

const KEY = lsKey('v2-reader')
const DEFAULTS: ReaderPrefs = { view: 'page', focus: true, verseSize: 34, meaningSize: 17, meaning: '', band: true, ink: 'std', edges: 'tint', cursor: 'glass', follow: true, hide: false, awake: true, arabic: false, gap: 'normal', gloss: true, glossLang: 'en', silk: 'mauiza', sizes: {} }
export const read = (): ReaderPrefs => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ReaderPrefs> & { v?: number }
    return {
      view: v.view === 'verses' || v.view === 'translation' || v.view === 'words' ? v.view : 'page',
      // On since 25 December 2026. Before that every change of any setting stored it as off, so an old "off" is no choice.
      focus: v.v !== 2 || v.focus !== false,
      verseSize: VERSE_SIZES.includes(v.verseSize ?? 0) ? v.verseSize! : DEFAULTS.verseSize,
      meaningSize: MEANING_SIZES.includes(v.meaningSize ?? 0) ? v.meaningSize! : DEFAULTS.meaningSize,
      meaning: typeof v.meaning === 'string' ? v.meaning : '',
      band: v.band !== false,
      ink: INKS.find((x) => x.id === v.ink)?.id ?? 'std',
      edges: v.edges === 'plain' ? 'plain' : 'tint',
      cursor: v.cursor === 'glow' ? 'glow' : 'glass',
      follow: v.follow !== false,
      hide: v.hide === true,
      awake: v.awake !== false,
      arabic: v.arabic === true,
      gap: v.gap === 'close' || v.gap === 'wide' ? v.gap : 'normal',
      gloss: v.gloss !== false,
      glossLang: v.glossLang === 'ur' ? 'ur' : 'en',
      silk: SILKS.find((x) => x.id === v.silk)?.id ?? 'mauiza',
      sizes: Object.fromEntries(Object.entries(v.sizes ?? {}).filter(([, x]) => x && VERSE_SIZES.includes(x.verseSize) && MEANING_SIZES.includes(x.meaningSize))),
    }
  } catch {
    return DEFAULTS
  }
}
let now = read()
/** One figure for the whole app: the tafsir opens in a sheet of its own, outside the page. */
const paint = () => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.setProperty('--tr-k', String(now.meaningSize / 17))
  root.dataset.gap = now.gap
  root.dataset.silk = now.silk
  root.toggleAttribute('data-no-gloss', !now.gloss)
}
paint()
const subs = new Set<() => void>()
export function setReader(p: Partial<ReaderPrefs>) {
  const was = now
  const tab = tabOf(p.view ?? was.view)
  now = { ...was, ...(tab !== tabOf(was.view) && was.sizes[tab]), ...p }
  // The tab that is left keeps its sizes too, so that a change in the next is not taken for its own.
  now.sizes = { ...was.sizes, [tabOf(was.view)]: { verseSize: was.verseSize, meaningSize: was.meaningSize }, [tab]: { verseSize: now.verseSize, meaningSize: now.meaningSize } }
  paint()
  lsPut(KEY, JSON.stringify({ ...now, v: 2 }))
  subs.forEach((f) => f())
}
export const readerNow = () => now
export const useReader = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => now,
  )
