import { expect, it } from 'vitest'
import catalog from '../data/catalog.json'
import layout from '../data/mushaf-layout.json'
import duri from '../data/readings/duri.json'
import { readingOf } from '../src/mushaf/readings'
import type { Reciter } from '../src/catalog/types'
import type { Layout } from '../src/mushaf/data'

it('gives each reciter his own reading, and none to Hafs or to one without a text', () => {
  const by = (id: string) => readingOf((catalog as unknown as { reciters: Reciter[] }).reciters.find((r) => r.id === id))
  expect(['juhany', 'husary-warsh', 'maasrawi-shubah', 'budair', 'maasrawi-hisham', 'maasrawi-duri-kisai'].map(by)).toEqual(['duri', 'warsh', 'shubah', null, null, null])
})

it('has a place in the reading for every word of the 604 pages', () => {
  const words = duri as Record<string, string[][]>
  const lost = (layout as unknown as Layout).pages.flat().flatMap((l) => l.w).map((w) => w[1]).filter((k) => {
    if (!k) return false
    const [s, a, n] = k.split(':').map(Number)
    return words[s]?.[a - 1]?.[n - 1] === undefined
  })
  expect(lost).toEqual([])
})
