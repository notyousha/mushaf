import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'
import type { Lang2 } from './words'

/**
 * Tafsir of one ayah, word for word as its publisher serves it: nothing here is ours, shortened or translated.
 * `enc`: QuranEnc.com, which publishes a surah at a time and allows republishing unchanged with credit.
 * `qf`: the Quran Foundation (Quran.com), an ayah or a group of ayahs at a time; the service worker keeps it under the week they allow.
 */
export type Tafsir = { id: string; lang: Lang2; name: string; by: string; enc?: string; qf?: number }
export const TAFSIRS: Tafsir[] = [
  { id: 'ar-mokhtasar', lang: 'ar', name: 'المختصر في التفسير', by: 'مركز تفسير للدراسات القرآنية', enc: 'arabic_mokhtasar' },
  { id: 'ar-moyassar', lang: 'ar', name: 'التفسير الميسر', by: 'مجمع الملك فهد لطباعة المصحف الشريف', enc: 'arabic_moyassar' },
  { id: 'ar-saadi', lang: 'ar', name: 'تفسير السعدي', by: 'الشيخ عبد الرحمن السعدي', qf: 91 },
  { id: 'ar-kathir', lang: 'ar', name: 'تفسير ابن كثير', by: 'الحافظ ابن كثير', qf: 14 },
  { id: 'ar-tabari', lang: 'ar', name: 'تفسير الطبري', by: 'الإمام الطبري', qf: 15 },
  { id: 'ar-qurtubi', lang: 'ar', name: 'تفسير القرطبي', by: 'الإمام القرطبي', qf: 90 },
  { id: 'ar-baghawi', lang: 'ar', name: 'تفسير البغوي', by: 'الإمام البغوي', qf: 94 },
  { id: 'en-kathir', lang: 'en', name: 'Ibn Kathir (Abridged)', by: 'Hafiz Ibn Kathir', qf: 169 },
  { id: 'en-maarif', lang: 'en', name: "Ma'arif al-Qur'an", by: 'Mufti Muhammad Shafi', qf: 168 },
  { id: 'ur-kathir', lang: 'ur', name: 'تفسیر ابنِ کثیر', by: 'حافظ ابن کثیر', qf: 160 },
  { id: 'fr-mokhtasar', lang: 'fr', name: 'Al-Mukhtasar', by: 'Tafsir Center for Quranic Studies', enc: 'french_mokhtasar' },
  { id: 'hi-mokhtasar', lang: 'hi', name: 'अल-मुख़्तसर', by: 'Tafsir Center for Quranic Studies', enc: 'hindi_mokhtasar' },
]
export const creditOf = (x: Tafsir) => (x.enc ? 'QuranEnc.com' : 'Quran Foundation (Quran.com)')

const KEY = lsKey('v2-tafsir')
const subs = new Set<() => void>()
export function setTafsir(id: string) {
  localStorage.setItem(KEY, id)
  subs.forEach((f) => f())
}
/** The reader's choice, or the first in the app's language. */
export const chosenTafsir = (id: string | null, lang: Lang2) => TAFSIRS.find((x) => x.id === id) ?? TAFSIRS.find((x) => x.lang === lang)!
export const useTafsir = (lang: Lang2) =>
  chosenTafsir(
    useSyncExternalStore(
      (f) => (subs.add(f), () => void subs.delete(f)),
      () => localStorage.getItem(KEY),
    ),
    lang,
  )

export type Part = { head: boolean; text: string }
/** What was fetched: its paragraphs, and the ayahs they cover when more than the one asked for. */
export type Passage = { parts: Part[]; from: number; to: number }

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
/** The publisher's HTML as plain paragraphs, so none of its markup ever reaches the page. */
export function partsOf(html: string): Part[] {
  return html
    .replace(/<h[1-6]\b[^>]*>/gi, '\n\u0001')
    .replace(/<\/?(?:p|div|h[1-6]|li|ul|ol|br|blockquote)\b[^>]*>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, x, n) => (d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : (NAMED[n.toLowerCase()] ?? m)))
    .split('\n')
    .map((l) => ({ head: l.startsWith('\u0001'), text: l.replace('\u0001', '').trim() }))
    .filter((p) => p.text)
}

const got = new Map<string, Promise<unknown>>()
/** One request for each address in a sitting; a failure is not remembered. */
function json(url: string): Promise<unknown> {
  let p = got.get(url)
  if (!p) {
    p = fetch(url, typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? { signal: AbortSignal.timeout(20000) } : {}).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json()
    })
    got.set(url, p)
    p.catch(() => got.delete(url))
  }
  return p
}

export async function loadTafsir(x: Tafsir, s: number, a: number): Promise<Passage> {
  if (x.enc) {
    const d = (await json(`https://quranenc.com/api/v1/translation/sura/${x.enc}/${s}`)) as { result: { aya: string; translation: string }[] }
    return { parts: partsOf(d.result.find((v) => Number(v.aya) === a)?.translation ?? ''), from: a, to: a }
  }
  const d = (await json(`https://api.qurancdn.com/api/qdc/tafsirs/${x.qf}/by_ayah/${s}:${a}`)) as { tafsir: { text: string; verses?: Record<string, unknown> } }
  const of = Object.keys(d.tafsir.verses ?? {}).map((k) => Number(k.split(':')[1]))
  return { parts: partsOf(d.tafsir.text ?? ''), from: Math.min(a, ...of), to: Math.max(a, ...of) }
}
