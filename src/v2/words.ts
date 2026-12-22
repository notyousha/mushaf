import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'
import table from './words.json'

/**
 * The words of the 2.0 menus in the reader's language: the tab bar, Settings, the reading and reciting screens, Exam
 * and Home's own headings. The English is the key, so a phrase not in the table yet simply shows in English. The
 * layout does not turn round for Arabic and Urdu; only the words change. Never Quran text: that comes from its sources.
 */
export type Lang2 = 'en' | 'ar' | 'ur' | 'fr' | 'hi'
export const LANGS2: { code: Lang2; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
  { code: 'ur', label: 'اردو' },
  { code: 'fr', label: 'Français' },
  { code: 'hi', label: 'हिन्दी' },
]
const KEY = lsKey('v2-lang')
const AT = { ar: 0, ur: 1, fr: 2, hi: 3 }
let now: Lang2 = LANGS2.find((l) => l.code === (typeof localStorage === 'undefined' ? '' : localStorage.getItem(KEY)))?.code ?? 'en'
const subs = new Set<() => void>()
export function setLang(l: Lang2) {
  now = l
  localStorage.setItem(KEY, l)
  subs.forEach((f) => f())
}
/** Shell remounts its screens on a change, so everything drawn with `t` follows. */
export const useLang = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => now,
  )

const WORDS = table as Record<string, string[]>
export function t(text: string, with_: Record<string, string | number> = {}): string {
  const said = (now === 'en' ? undefined : WORDS[text]?.[AT[now]]) ?? text
  return said.replace(/\{(\w+)\}/g, (m, k: string) => (k in with_ ? String(with_[k]) : m))
}
