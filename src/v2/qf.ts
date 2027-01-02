import { loadFace, paletteCrash, paletteNumber } from './qfWindows'
import { useSyncExternalStore } from 'react'
import { loadLayout } from '../mushaf/data'
import { lsKey, lsPut } from '../storage/ns'

/**
 * The King Fahd Complex's printed page, drawn with the Quran Foundation's page fonts.
 *
 * Kept on the phone since 24 December 2026, when the owner opened the Developer Console account their terms ask for:
 * the fonts for good, the words' places for a week at a time (vite.config.ts, keepPrint.ts). Credit is shown in the page
 * panel. A page that is not here and cannot be had shows as the app's own print (OwnPage.tsx).
 */

export type Script = 'kfgqpc' | 'tajweed' | 'indopak' | 'indopak16'
export const SCRIPTS: { id: Script; label: string }[] = [
  { id: 'kfgqpc', label: 'King Fahd' },
  { id: 'tajweed', label: 'Tajweed' },
  { id: 'indopak', label: 'IndoPak' },
  { id: 'indopak16', label: 'IndoPak, 16 lines' },
]
// 'amiri' may still be stored: the Classic page, removed at the owner's request. It reads as King Fahd.
const SCRIPT_KEY = lsKey('v2-script')
const listeners = new Set<() => void>()
export const scriptNow = (): Script => (SCRIPTS.find((s) => s.id === localStorage.getItem(SCRIPT_KEY))?.id ?? 'kfgqpc')
export function setScript(s: Script) {
  lsPut(SCRIPT_KEY, s)
  listeners.forEach((f) => f())
}
export const useScript = () =>
  useSyncExternalStore(
    (f) => (listeners.add(f), () => void listeners.delete(f)),
    scriptNow,
    () => 'kfgqpc' as Script,
  )

/** A connection that hangs is as good as none: after nine seconds the large ayahs show instead. */
const SOON = (): RequestInit => (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? { signal: AbortSignal.timeout(9000) } : {})
const API = 'https://api.qurancdn.com/api/qdc'
const FONTS = 'https://verses.quran.foundation/fonts/quran'
export type Edition = 'v4' | 'indopak' | 'indopak16'
/** QCF V4 (the 1441 AH Madani print, 15 lines, 604 pages) the IndoPak 15-line hafiz print (610 pages) and the IndoPak 16-line (548). */
export const PAGES: Record<Edition, number> = { v4: 604, indopak: 610, indopak16: 548 }
export const LINES: Record<Edition, number> = { v4: 15, indopak: 15, indopak16: 16 }
const MUSHAF: Record<Edition, number> = { v4: 19, indopak: 6, indopak16: 7 }
const FIELD: Record<Edition, string> = { v4: 'code_v2', indopak: 'text_indopak_nastaleeq', indopak16: 'text_indopak_nastaleeq' }
/** The IndoPak print a script stands for, or null: they count their own pages. */
export const indoOf = (s: Script): Edition | null => (s === 'indopak' || s === 'indopak16' ? s : null)

/** k: "s:a:w" (absent on an ayah-end marker); g: what the font draws; t: the word in Unicode, for screen readers and the zoom. */
export type QfWord = { k?: string; g: string; t: string }
export type QfRow = { kind: 'words'; words: QfWord[] } | { kind: 'name'; surah: number; bism?: boolean } | { kind: 'bismillah' } | { kind: 'blank' }
/** first, last: the word keys the page runs from and to; an ayah that ends here ends at word 999. */
export type QfPage = { ed: Edition; n: number; rows: QfRow[]; first: string; last: string }

type ApiWord = { position: number; char_type_name: string; line_number: number; page_number?: number; text_uthmani?: string; code_v2?: string; text_indopak_nastaleeq?: string }
type ApiVerse = { verse_key: string; words: ApiWord[] }

/** Lines with no words are heading slots: a surah's name, then its bismillah (not for 1 and 9). From the Quran Foundation's page-layout guide.
 *  `shares` (the 16-line print): one empty line holds the name and the bismillah both, and one at the foot is only empty (page 364). */
export function rowsOf(lines: Map<number, QfWord[]>, count: number, start = 1, shares = false): QfRow[] {
  const surahOf = (w: QfWord[]) => Number((w.find((x) => x.k) ?? w[0]).k?.split(':')[0] ?? 0)
  const rows: QfRow[] = []
  for (let line = start; line <= count; line++) {
    const words = lines.get(line)
    if (words) {
      rows.push({ kind: 'words', words })
      continue
    }
    let next = line + 1
    while (next <= count && !lines.has(next)) next++
    if (next > count) {
      // Bottom of the page: the name of the surah that starts overleaf, if there is one.
      const last = [...rows].reverse().find((r) => r.kind === 'words')
      const s = last && last.kind === 'words' ? surahOf(last.words) + 1 : 0
      rows.push(!shares && s >= 1 && s <= 114 ? { kind: 'name', surah: s } : { kind: 'blank' })
      continue
    }
    const s = surahOf(lines.get(next)!)
    if (shares && next === line + 1 && s !== 1 && s !== 9 && (line === start || lines.has(line - 1))) {
      rows.push({ kind: 'name', surah: s, bism: true })
      continue
    }
    rows.push(next === line + 1 && s !== 1 && s !== 9 ? { kind: 'bismillah' } : { kind: 'name', surah: s })
  }
  return rows
}

const pageUrl = (ed: Edition, n: number, at: number) => `${API}/verses/by_page/${n}?words=true&word_fields=${FIELD[ed]},line_number,text_uthmani&per_page=50&page=${at}&mushaf=${MUSHAF[ed]}`
const fontUrl = (n: number) => (paletteCrash ? `${FONTS}/hafs/v4/colrv1/ttf/p${n}.ttf` : `${FONTS}/hafs/v4/colrv1/woff2/p${n}.woff2`)
const NAMES_URL = `${FONTS}/surah-names/v1/sura_names.woff2`
/** What the King Fahd pages are drawn from, for keeping on the phone (keepPrint.ts): each page's font, and its words. */
export const printFonts = () => [NAMES_URL, ...Array.from({ length: PAGES.v4 }, (_, i) => fontUrl(i + 1))]
export const printPage = (n: number, at = 1) => pageUrl('v4', n, at)

const pages = new Map<string, Promise<QfPage>>()
export function loadQf(ed: Edition, n: number): Promise<QfPage> {
  const id = `${ed}/${n}`
  let p = pages.get(id)
  if (!p) {
    p = (async () => {
      const verses: ApiVerse[] = []
      for (let at = 1; at; ) {
        const r = await fetch(pageUrl(ed, n, at), SOON())
        if (!r.ok) throw new Error(`page ${n}: ${r.status}`)
        const d = (await r.json()) as { verses: ApiVerse[]; pagination: { next_page: number | null } }
        verses.push(...d.verses)
        at = d.pagination.next_page ?? 0
      }
      if (!verses.length) throw new Error(`page ${n}: empty`)
      const lines = new Map<number, QfWord[]>()
      for (const v of verses)
        for (const w of v.words) {
          // In the 16-line print an ayah runs on overleaf, and comes whole with both its pages.
          if (ed === 'indopak16' && w.page_number !== n) continue
          const g = (ed === 'v4' ? w.code_v2 : w.text_indopak_nastaleeq) ?? ''
          // 2:181's ayah number (١٨١) comes typed as a word: a number is the marker, never a word to recite.
          const isWord = w.char_type_name === 'word' && !/^[٠-٩]+$/.test(w.text_uthmani ?? '')
          const word: QfWord = isWord ? { k: `${v.verse_key}:${w.position}`, g, t: w.text_uthmani ?? '' } : { g, t: '' }
          lines.set(w.line_number, [...(lines.get(w.line_number) ?? []), word])
        }
      const most = Math.max(...lines.keys())
      // Pages 1 and 2 are the decorated opening: the API puts their ayat on lines 9-15, under a name (and on page 2 a bismillah).
      const start = n <= 2 ? Math.min(...lines.keys()) - n : 1
      const [head, tail] = [verses[0], verses[verses.length - 1]]
      const here = (v: ApiVerse) => (ed === 'indopak16' ? v.words.filter((w) => w.page_number === n) : v.words).map((w) => w.position)
      const upTo = Math.max(...here(tail))
      return {
        ed,
        n,
        rows: rowsOf(lines, Math.max(LINES[ed], most), start, ed === 'indopak16'),
        first: `${head.verse_key}:${Math.min(...here(head))}`,
        last: `${tail.verse_key}:${tail.words.some((w) => w.position > upTo) ? upTo : 999}`,
      }
    })()
    p.catch(() => pages.delete(id))
    pages.set(id, p)
  }
  return p
}

/** All that drawing a page takes: its words, the bismillah's, and the letters of both. */
export type Drawn = { page: QfPage; bism: QfWord[] }
const drawn = new Map<string, Drawn>()
/** A page that can be drawn this instant, or undefined. */
export const drawnQf = (ed: Edition, n: number) => drawn.get(`${ed}/${n}`)

/** A page of the app's 604 the reader is about to open: fetched while the finger is still on its way. IndoPak counts its own pages. */
export const warmPage = (n: number) => void (!indoOf(scriptNow()) && n && readyQf('v4', n).catch(() => {}))

/** All the page will draw in the view and writing it will open in, with the ayahs of our own layout: asked for while Home is looked at. */
export async function warmReader(n: number, view: string, gloss: string, meaning: () => Promise<unknown>) {
  const { pages } = await loadLayout()
  const indo = indoOf(scriptNow())
  const key = pages[n - 1]?.flatMap((l) => l.w).find(([, k]) => k)?.[1]
  const wants: Promise<unknown>[] = []
  if (view === 'page') wants.push(indo && key ? qfPageOf(indo, key, n).then((at) => readyQf(indo, at)) : readyQf('v4', n))
  else if (view === 'words') wants.push(loadWords(n, gloss), readyQf('v4', n))
  else wants.push(indo ? indoPage(n) : scriptNow() === 'tajweed' ? tajPage(n) : document.fonts.load("34px 'Amiri Quran'", '\u0628'))
  if (view === 'translation') wants.push(meaning())
  await Promise.allSettled(wants)
}

/** Fetches a page's words and its letters, side by side, so it is there the moment it is turned to. */
export async function readyQf(ed: Edition, n: number): Promise<Drawn> {
  if (n < 1 || n > PAGES[ed]) throw new Error(`no page ${n}`)
  const have = drawnQf(ed, n)
  if (have) return have
  const page4 = (k: number) => (ed === 'v4' && paletteCrash ? loadFace(familyOf(ed, k), fontUrl(k)) : face(familyOf(ed, k)))
  const face = (family: string, text = 'x') =>
    document.fonts.load(`40px '${family}'`, text).then((f) => {
      if (!f.length) throw new Error('font did not load')
    })
  const [page] = await Promise.all([loadQf(ed, n), page4(n)])
  const needs = page.rows.some((r) => r.kind === 'bismillah' || (r.kind === 'name' && r.bism))
  const [bism] = await Promise.all([needs ? bismillahOf(ed) : [], needs && page4(1), page.rows.some((r) => r.kind === 'name') && face(namesFont(), 'surah001')])
  const d = { page, bism }
  drawn.set(`${ed}/${n}`, d)
  return d
}

/** The page from the app's own text, for when its printed letters cannot be had: no internet, and never opened before. */
export async function plainQf(n: number): Promise<Drawn> {
  const keyed = (await loadLayout()).pages[n - 1].filter((l) => l.w.some(([, k]) => k))
  const rows = keyed.map((l): QfRow => ({ kind: 'words', words: l.w.map(([t, k]) => ({ k: k || undefined, g: t, t })) }))
  const keys = keyed.flatMap((l) => l.w.flatMap(([, k]) => k || []))
  return { page: { ed: 'v4', n, rows, first: keys[0], last: keys[keys.length - 1] }, bism: [] }
}

/** The words of 1:1, to draw every bismillah in the page's own hand. */
export async function bismillahOf(ed: Edition): Promise<QfWord[]> {
  // On Windows no rule stands in for a font on its way: its codes would be drawn as other letters.
  const [p] = await Promise.all([loadQf(ed, 1), ed === 'v4' && paletteCrash && loadFace(familyOf(ed, 1), fontUrl(1))])
  for (const r of p.rows) if (r.kind === 'words' && r.words.some((w) => w.k?.startsWith('1:1:'))) return r.words.filter((w) => w.k?.startsWith('1:1:'))
  return []
}

/** One word with its meaning. No key: the ayah's end. */
export type GlossWord = { s: number; a: number; k?: string; g: string; t: string; m: string; lang: string }
const glosses = new Map<string, Promise<GlossWord[]>>()
/** A King Fahd page's words with the meaning of each: in English or Urdu (readerPrefs `glossLang`). */
export function loadWords(n: number, lang: string): Promise<GlossWord[]> {
  const id = `${lang}/${n}`
  let p = glosses.get(id)
  if (!p) {
    p = (async () => {
      const out: GlossWord[] = []
      if (paletteCrash) await loadFace(familyOf('v4', n), fontUrl(n))
      for (let at = 1; at; ) {
        const r = await fetch(`${API}/verses/by_page/${n}?words=true&word_fields=code_v2,text_uthmani&word_translation_language=${lang}&per_page=50&page=${at}&mushaf=${MUSHAF.v4}`, SOON())
        if (!r.ok) throw new Error(`words ${n}: ${r.status}`)
        const d = (await r.json()) as { verses: { verse_key: string; words: (ApiWord & { translation?: { text?: string | null; language_name?: string } })[] }[]; pagination: { next_page: number | null } }
        for (const v of d.verses) {
          const [s, a] = v.verse_key.split(':').map(Number)
          for (const w of v.words) {
            const isWord = w.char_type_name === 'word' && !/^[٠-٩]+$/.test(w.text_uthmani ?? '')
            // A meaning not translated yet comes in English: it says so itself.
            out.push({ s, a, ...(isWord && { k: `${v.verse_key}:${w.position}` }), g: w.code_v2 ?? '', t: isWord ? (w.text_uthmani ?? '') : '', m: isWord ? (w.translation?.text ?? '') : '', lang: w.translation?.language_name === 'english' ? 'en' : lang })
          }
        }
        at = d.pagination.next_page ?? 0
      }
      if (!out.length) throw new Error(`words ${n}: empty`)
      return out
    })()
    p.catch(() => glosses.delete(id))
    glosses.set(id, p)
  }
  return p
}

// Fonts: one face per page for V4 (each page's glyphs are its own), one for IndoPak, one for surah names.
const injected = new Set<string>()
/** `text` is made only when the sheet is not in yet: this is asked for every line and every tinted word, and 604 rules were written out each time to be thrown away. */
function css(id: string, text: () => string) {
  if (injected.has(id)) return
  injected.add(id)
  const s = document.createElement('style')
  s.textContent = text()
  document.head.append(s)
}
const every = (rule: (n: number) => string) => Array.from({ length: PAGES.v4 }, (_, i) => rule(i + 1)).join('')
export function familyOf(ed: Edition, n: number) {
  if (ed !== 'v4') {
    css('qf-indopak', () => `@font-face{font-family:'qf-indopak';src:url('${FONTS}/hafs/nastaleeq/indopak/indopak-nastaleeq-waqf-lazim-v4.2.1.woff2') format('woff2');font-display:block}`)
    return 'qf-indopak'
  }
  if (paletteCrash) {
    void loadFace(`qf4-${n}`, fontUrl(n)).catch(() => {})
    return `qf4-${n}`
  }
  // All 604 at once, each still loading only when used: a sheet added for every page turned made Safari drop the
  // loaded ones for a moment, and the page in front of the reader flickered.
  css('qf4', () => every((k) => `@font-face{font-family:'qf4-${k}';src:url('${fontUrl(k)}') format('woff2');font-display:block}`))
  return `qf4-${n}`
}
export const NAMES = 'qf-names'
export function namesFont() {
  css(NAMES, () => `@font-face{font-family:'${NAMES}';src:url('${NAMES_URL}') format('woff2');font-display:block}`)
  return NAMES
}

/**
 * The V4 fonts carry six palettes: tajweed light, dark, sepia (0-2) and plain light, dark, sepia (3-5).
 * Entries 0-9, 13 and 15 are the letters (1-9 hold the tajweed colours), 10-12 the ayah medallion. Entry 14 is only
 * ever a ring drawn round a sign that a tajweed rule changes (all 604 fonts looked at): a key we do not print, so it
 * stayed on the page as an empty box (2:2, the owner, 23 December). It is not drawn.
 * The letters take the paper's ink; plain also inks the medallion, as in a printed page.
 */
/** The prolongations (madd), printed in reds and orange, in purples: while the reader recites, red means a mistake. */
const CALM = { light: ['#5b1fa6', '#a35ad6', '#7d35d8'], dark: ['#b48cff', '#dcc4ff', '#c79dff'] }

export function paletteOf(n: number, tajweed: boolean, tone: 'light' | 'dark' | 'sepia', ink: string, bg: string, calm = false) {
  const base = (tajweed ? 0 : 3) + (tone === 'dark' ? 1 : tone === 'sepia' ? 2 : 0)
  const letters = tajweed ? [0, 13] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 15]
  if (paletteCrash) {
    const colours: [number, string][] = [...letters.map((i): [number, string] => [i, ink]), [14, ''], ...(tajweed && calm ? [3, 4, 9].map((i, k): [number, string] => [i, CALM[tone === 'dark' ? 'dark' : 'light'][k]]) : []), ...(tajweed ? [] : ([[10, ink], [11, ink], [12, bg]] as [number, string][]))]
    const p = paletteNumber(`qf4-${n}`, 6, { base, colours })
    css(`--qf4-1-own${p}`, () => every((k) => `@font-palette-values --qf4-${k}-own${p}{font-family:'qf4-${k}';base-palette:${p}}`))
    return `--qf4-${n}-own${p}`
  }
  const over = [...letters.map((i) => `${i} ${ink}`), '14 rgba(0,0,0,0)', ...(tajweed && calm ? [3, 4, 9].map((i, k) => `${i} ${CALM[tone === 'dark' ? 'dark' : 'light'][k]}`) : []), ...(tajweed ? [] : [`10 ${ink}`, `11 ${ink}`, `12 ${bg}`])].join(',')
  const name = (k: number) => `--qf4-${k}-${base}-${ink.slice(1)}-${bg.slice(1)}${calm ? '-calm' : ''}`
  css(name(0), () => every((k) => `@font-palette-values ${name(k)}{font-family:'qf4-${k}';base-palette:${base};override-colors:${over}}`))
  return name(n)
}

/** The King Fahd letters for the large ayahs in tajweed, which go by the app's own pages: each word under its key, with the page whose font draws it. */
export const tajWords = new Map<string, { n: number; g: string }>()
export async function tajPage(n: number) {
  const { page } = await readyQf('v4', n)
  for (const r of page.rows) if (r.kind === 'words') for (const w of r.words) if (w.k) tajWords.set(w.k, { n, g: w.g })
}

/** Keys in reading order, for the page search; an ayah's own stands for its first word. */
const order = (k: string) => {
  const [s, a, w = 1] = k.split(':').map(Number)
  return (s * 1000 + a) * 1000 + w
}

/**
 * The IndoPak writing for the large ayahs, which go by the app's own 604 pages: each word under its key, and the pause signs
 * an ayah ends with under the ayah's ("2:1"). In only once the font is, so a word found here can be drawn.
 */
export const indoWords = new Map<string, string>()
const indoLoads = new Map<number, Promise<void>>()
const loadIndo = (n: number) => {
  let p = indoLoads.get(n)
  if (!p) {
    p = (async () => {
      const verses: ApiVerse[] = []
      for (let at: number | null = 1; at; ) {
        const r = await fetch(`${API}/verses/by_page/${n}?words=true&word_fields=${FIELD.indopak},text_uthmani&per_page=50&page=${at}&mushaf=${MUSHAF.v4}`, SOON())
        if (!r.ok) throw new Error(`page ${n}: ${r.status}`)
        const d = (await r.json()) as { verses: ApiVerse[]; pagination: { next_page: number | null } }
        verses.push(...d.verses)
        at = d.pagination.next_page
      }
      if (!(await document.fonts.load(`40px '${familyOf('indopak', 1)}'`, 'ب')).length) throw new Error('font did not load')
      for (const v of verses)
        for (const w of v.words) {
          const g = w.text_indopak_nastaleeq ?? ''
          if (w.char_type_name === 'word' && !/^[٠-٩]+$/.test(w.text_uthmani ?? '')) indoWords.set(`${v.verse_key}:${w.position}`, g)
          // The ayah's own sign and its number (the font's private letters) are left out: the app draws those.
          else indoWords.set(v.verse_key, g.replace(/[\u06DF\uE000-\uF8FF]/g, ''))
        }
    })()
    p.catch(() => indoLoads.delete(n))
    indoLoads.set(n, p)
  }
  return p
}
const indoDone = new Set<number>()
/** Whether a page of the 604 has its IndoPak words, or was found not to be had. */
export const indoAsked = (n: number) => indoDone.has(n)
/** Fetches them. 37 pages of the print the words are kept by break elsewhere than ours: what is missing is on the page before or after. */
export async function indoPage(n: number) {
  try {
    const keys = (await loadLayout()).pages[n - 1].flatMap((l) => l.w.flatMap((w) => w[1] ?? []))
    for (const p of [n, n - 1, n + 1]) if (p >= 1 && p <= PAGES.v4 && keys.some((k) => !indoWords.has(k))) await loadIndo(p)
  } catch {
    // Without internet the large ayahs stay in the app's own writing.
  }
  indoDone.add(n)
}

/**
 * The page of this edition holding an ayah: start from a guess and step, usually one or two loads. The IndoPak
 * prints have pages of their own; the King Fahd 1441 print breaks 37 of its 604 pages differently from our layout.
 */
export async function qfPageOf(ed: Edition, key: string, guess: number): Promise<number> {
  const want = order(key)
  let n = Math.min(PAGES[ed], Math.max(1, guess))
  for (let i = 0; i < 12; i++) {
    let p: QfPage
    try {
      p = await loadQf(ed, n)
    } catch (e) {
      // Without internet: our own layout's page is the guess, right for all but 37 pages. A recitation must still turn it.
      if (ed === 'v4') return n
      throw e
    }
    if (want < order(p.first) && n > 1) n--
    else if (want > order(p.last) && n < PAGES[ed]) n++
    else return n
  }
  return n
}
