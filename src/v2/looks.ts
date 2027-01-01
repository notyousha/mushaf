import { lsKey, lsPut } from '../storage/ns'
import { SCRIPTS, type Script } from './qf'
import { INKS, PAPERS, VERSE_SIZES, type InkId, type PaperId, type ReaderPrefs } from './readerPrefs'

/** A whole way of reading, put on with one tap. What one of ours leaves out stays as it is. */
export type Look = { view: ReaderPrefs['view']; verseSize: number; ink: InkId; cursor: ReaderPrefs['cursor']; paper: PaperId | 'auto'; script: Script; hifz: boolean }
export const LOOKS: readonly { id: string; label: string; look: Partial<Look> }[] = [
  { id: 'print', label: 'As printed', look: { view: 'page', ink: 'std', paper: 'auto', script: 'kfgqpc', hifz: false } },
  { id: 'large', label: 'Large', look: { view: 'verses', verseSize: 40, hifz: false } },
  { id: 'tajweed', label: 'Tajweed', look: { view: 'page', ink: 'std', paper: 'cream', script: 'tajweed', hifz: false } },
  { id: 'night', label: 'Night', look: { view: 'page', ink: 'warm', paper: 'black', script: 'kfgqpc', hifz: false } },
  { id: 'hifz', label: 'Memorising', look: { view: 'page', hifz: true } },
]
/** The large type's size counts only where it is seen. */
export const wears = (now: Look, look: Partial<Look>) => (Object.keys(look) as (keyof Look)[]).every((k) => now[k] === look[k] || (k === 'verseSize' && look.view === 'page'))

export const MOST_KEPT = 6
const KEY = lsKey('v2-looks')
const ok = (x: Look) =>
  !!x && ['page', 'verses', 'translation', 'words'].includes(x.view) && VERSE_SIZES.includes(x.verseSize) && INKS.some((i) => i.id === x.ink) && (x.cursor === 'glass' || x.cursor === 'glow') && (x.paper === 'auto' || PAPERS.some((p) => p.id === x.paper)) && SCRIPTS.some((s) => s.id === x.script) && typeof x.hifz === 'boolean'
/** The reader's own, the last kept first. */
export const keptLooks = (): Look[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Look[]
    return Array.isArray(v) ? v.filter(ok) : []
  } catch {
    return []
  }
}
export const keepLooks = (all: Look[]) => lsPut(KEY, JSON.stringify(all))
