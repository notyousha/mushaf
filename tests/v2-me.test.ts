import { expect, it } from 'vitest'
import { initialOf, joined } from '../src/v2/me'

const join = (key: string, here: unknown, there: unknown) => JSON.parse(joined(key, here === null ? null : JSON.stringify(here), JSON.stringify(there))!)

it('takes the first letter as it is written', () => {
  expect(['yousha', ' Émile', 'مريم', 'हिना', ''].map(initialOf)).toEqual(['Y', 'É', 'م', 'हि', ''])
})

it('joins two devices and loses nothing from either', () => {
  expect(join('v2-finished-pages', [3, 1], [2, 3, 605, 'x'])).toEqual([1, 2, 3])
  expect(join('v2-finished-surahs', null, [114, 115])).toEqual([114])
  expect(join('v2-khatm', 40, 12)).toBe(40)
  expect(join('v2-days', ['2026-12-23'], ['2026-12-01', '2026-12-23', '<b>'])).toEqual(['2026-12-01', '2026-12-23'])
  expect(join('v2-page-memory', { 1: { at: 5, clean: true } }, { 1: { at: 4, clean: false }, 2: { at: 1, clean: true }, 900: { at: 1, clean: true } })).toEqual({ 1: { at: 5, clean: true }, 2: { at: 1, clean: true } })
  expect(join('v2-weak-ayahs', { '2:5': { n: 1, page: 2 } }, { '2:5': { n: 3, page: 2 } })).toEqual({ '2:5': { n: 3, page: 2 } })
  expect(join('v2-bookmarks', [{ page: 9, note: 'mine', at: 8 }], [{ page: 9, note: 'old', at: 2 }, { page: 1, note: '', at: 9 }])).toEqual([{ page: 1, note: '', at: 9 }, { page: 9, note: 'mine', at: 8 }])
  const h = join('v2-history', { open: [], log: [], by: { a: [1] } }, { open: [{ r: 'a', s: 2, t: 40, d: 90, at: 3 }], log: [], by: { a: [2], b: [3] } })
  expect(h).toEqual({ open: [{ r: 'a', s: 2, t: 40, d: 90, at: 3 }], log: [], by: { a: [1, 2], b: [3] } })
})

it('keeps a setting made here and refuses what it does not know', () => {
  expect(joined('v2-theme', 'dark', 'light')).toBeNull()
  expect(joined('v2-theme', null, 'light')).toBe('light')
  expect(joined('launched', null, 'x')).toBeNull()
  expect(joined('v2-khatm', null, 4)).toBeNull()
})
