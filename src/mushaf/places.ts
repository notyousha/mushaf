import { surahMeta } from '../catalog/load'

/** What a few letters or a number could mean: a surah, one of its ayahs, a juz or a page. */
export type Place = { kind: 'surah'; n: number } | { kind: 'juz'; n: number } | { kind: 'page'; n: number } | { kind: 'ayah'; n: number; ayah: number }

const arabic = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '').replace(/\u0671/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064a')
const plain = (s: string) => arabic(s.toLowerCase()).replace(/[^a-z\u0621-\u064a]/g, '')
/** Yaseen, Ya-Sin and yasin are one word, and so are Waaqia and waqiah. */
const loose = (s: string) => plain(s).replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1').replace(/o/g, 'u').replace(/e/g, 'i').replace(/q/g, 'k').replace(/(..)h$/, '$1')
const figures = (s: string) => s.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) & 15))

function named(typed: string): number[] {
  const a = plain(typed)
  const b = loose(typed)
  if (!a) return []
  const near = (m: (typeof surahMeta)[number]) => {
    const names = [m.nameEn, m.nameEn.replace(/^[^-]{1,4}-/, ''), m.name]
    if (names.some((x) => plain(x) === a || loose(x) === b)) return 0
    if (names.some((x) => plain(x).startsWith(a) || (b.length > 1 && loose(x).startsWith(b)))) return 1
    if (names.some((x) => plain(x).includes(a) || (b.length > 1 && loose(x).includes(b)))) return 2
    return plain(m.translation).includes(a) ? 3 : 9
  }
  return surahMeta
    .map((m) => [near(m), m.surah])
    .filter(([d]) => d < 9)
    .sort((x, y) => x[0] - y[0] || x[1] - y[1])
    .map(([, s]) => s)
}

const has = (surah: number, ayah: number) => ayah >= 1 && ayah <= (surahMeta[surah - 1]?.ayahs ?? 0)

/** The likeliest first. A bare number is offered as all it could be. */
export function findPlaces(typed: string): Place[] {
  const q = figures(typed).trim().toLowerCase()
  const upTo = (kind: 'surah' | 'juz' | 'page', n: number, most: number): Place[] => (n >= 1 && n <= most ? [{ kind, n }] : [])
  let m = q.match(/^\d+$/)
  if (m) return [...upTo('surah', +q, 114), ...upTo('juz', +q, 30), ...upTo('page', +q, 604)]
  m = q.match(/^(\d+)\s*[:.\-\s]\s*(\d+)$/)
  if (m) return has(+m[1], +m[2]) ? [{ kind: 'ayah', n: +m[1], ayah: +m[2] }] : []
  m = q.match(/^(?:juz|j|الجزء|جزء)\s*(\d+)$/)
  if (m) return upTo('juz', +m[1], 30)
  m = q.match(/^(?:page|pg|p|الصفحة|صفحة)\s*(\d+)$/)
  if (m) return upTo('page', +m[1], 604)
  m = q.match(/^(.*?\D)[\s:]+(\d+)$/)
  if (m) {
    const ayah = +m[2]
    return named(m[1]).filter((s) => has(s, ayah)).map((n) => ({ kind: 'ayah', n, ayah }))
  }
  return named(q).map((n) => ({ kind: 'surah', n }))
}
