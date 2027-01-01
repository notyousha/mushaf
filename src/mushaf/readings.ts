import type { Reciter } from '../catalog/types'
import type { Line } from './data'

/** The readings whose own words we hold (scripts/readings.py), by the name the catalogue gives. As in scripts/align/words.py. */
const NAMED: Record<string, string> = {
  "Warsh from Nafi'": 'warsh',
  "Qalun from Nafi'": 'qalun',
  'Ad-Duri from Abu Amr': 'duri',
  'Ad-Duri from Abu Amr al-Basri': 'duri',
  'As-Susi from Abu Amr': 'susi',
  "Shu'bah from Asim": 'shubah',
  'Al-Bazzi from Ibn Kathir': 'bazzi',
}
export const readingOf = (r: Reciter | null | undefined): string | null => (r?.riwayah && NAMED[r.riwayahEn ?? '']) || null

type Words = Record<string, string[][]>
const FILES = import.meta.glob<{ default: Words }>('../../data/readings/*.json')
const kept = new Map<string, Promise<Words>>()

/** The family of the King Fahd Complex's own font for a reading, unaltered as its licence asks. */
export const readingFamily = (id: string) => `kf-${id}`

function load(id: string): Promise<Words> {
  let p = kept.get(id)
  if (!p) {
    const face = new FontFace(readingFamily(id), `url(${import.meta.env.BASE_URL}fonts/readings/${id}.ttf)`)
    p = Promise.all([FILES[`../../data/readings/${id}.json`](), face.load()]).then(([m, f]) => (document.fonts.add(f), m.default))
    p.catch(() => kept.delete(id))
    kept.set(id, p)
  }
  return p
}

/** A surah's words by ayah in this reading, in its own letters, with their font loaded. */
export const readingSurah = (id: string, surah: number): Promise<string[][]> => load(id).then((all) => all[surah])

export type ReadingWord = { s: number; a: number; k?: string; g: string; t: string; m: string; lang: string }
/** A page's words as this reading has them, each at the place of the Hafs word it answers to; no meanings, which are of Hafs. */
export async function readingWords(id: string, lines: Line[]): Promise<ReadingWord[]> {
  const all = await load(id)
  const out: ReadingWord[] = []
  for (const { w } of lines)
    for (const [, k] of w) {
      if (!k) continue
      const [s, a, n] = k.split(':').map(Number)
      const ws = all[s][a - 1]
      if (ws[n - 1]) out.push({ s, a, k, g: ws[n - 1], t: ws[n - 1], m: '', lang: 'ar' })
      if (n === ws.length) out.push({ s, a, g: String(a).replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d))), t: '', m: '', lang: 'ar' })
    }
  return out
}
