import { expect, it } from 'vitest'
import { lsKey } from '../src/storage/ns'
import { INKS, PAPERS, inkOn, read, setReader } from '../src/v2/readerPrefs'

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

it('every ink can be read on every paper', () => {
  for (const p of PAPERS)
    for (const i of INKS) {
      const [a, b] = [lum(p.bg), lum(inkOn(p, i.id))].sort((x, y) => y - x)
      expect((a + 0.05) / (b + 0.05), `${i.id} on ${p.id}`).toBeGreaterThan(5.5)
    }
})

it('keeps the size of translations and tafsir, and the page takes it at once', () => {
  expect(read().meaningSize).toBe(17)
  setReader({ meaningSize: 34 })
  expect(read().meaningSize).toBe(34)
  expect(document.documentElement.style.getPropertyValue('--tr-k')).toBe('2')
  localStorage.setItem(lsKey('v2-reader'), JSON.stringify({ meaningSize: 900 }))
  expect(read().meaningSize).toBe(17)
})

it('dims all but the line being read unless that was turned off here', () => {
  const key = lsKey('v2-reader')
  localStorage.removeItem(key)
  expect(read().focus).toBe(true)
  // Stored by an earlier version along with some other setting.
  localStorage.setItem(key, JSON.stringify({ focus: false, verseSize: 34 }))
  expect(read().focus).toBe(true)
  setReader({ focus: false })
  expect(read().focus).toBe(false)
})
