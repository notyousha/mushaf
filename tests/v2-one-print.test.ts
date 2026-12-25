import { afterEach, expect, it, vi } from 'vitest'
import { NS, lsKey } from '../src/storage/ns'
import { printWhole, wordsLeft } from '../src/v2/keepPrint'
import { printFonts, printPage } from '../src/v2/qf'

const cacheOf = (fonts: string[], words: string[]) => ({
  open: async (name: string) => ({ keys: async () => (name.endsWith('qf-fonts') ? fonts : name.endsWith('qf-week') ? words : []).map((url) => ({ url })) }),
})
const words = Array.from({ length: 604 }, (_, i) => printPage(i + 1))
const at = (days: number) => localStorage.setItem(lsKey('v2-print-words'), String(Date.now() - days * 86400e3))
afterEach(() => (vi.unstubAllGlobals(), localStorage.clear()))

it('is the printed mushaf offline only when every page of it is on the phone', async () => {
  expect(NS).toBeTruthy()
  at(1)
  vi.stubGlobal('caches', cacheOf(printFonts(), words))
  expect(await printWhole()).toBe(true)
  vi.stubGlobal('caches', cacheOf(printFonts().slice(0, -1), words))
  expect(await printWhole()).toBe(false)
  vi.stubGlobal('caches', cacheOf(printFonts(), words.slice(1)))
  expect(await printWhole()).toBe(false)
})
it('is not whole once the words may no longer be kept', async () => {
  at(8)
  vi.stubGlobal('caches', cacheOf(printFonts(), words))
  expect(await printWhole()).toBe(false)
})

it('goes on with the words from the page it had come to, for three days', () => {
  const now = 10 * 86400e3
  expect(wordsLeft(`${now - 3600e3} 240`, now)).toEqual({ began: now - 3600e3, page: 240 })
  expect(wordsLeft(`${now - 4 * 86400e3} 240`, now)).toEqual({ began: now, page: 1 })
  expect(wordsLeft(null, now)).toEqual({ began: now, page: 1 })
})
