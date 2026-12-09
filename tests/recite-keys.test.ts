import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { SPLITS, toKey } from '../src/recite/keys'

// The engine's reference (Tanzil via quran-transcript) against our printed layout, every ayah.
const ref = JSON.parse(readFileSync('node_modules/@tilawa/core/assets/ref-v3.json', 'utf8'))
const layout = JSON.parse(readFileSync('data/mushaf-layout.json', 'utf8'))

const ours = new Map<string, number>()
for (const page of layout.pages)
  for (const line of page)
    for (const w of line.w)
      if (w[1]) {
        const [s, a, n] = w[1].split(':').map(Number)
        const k = `${s}:${a}`
        ours.set(k, Math.max(ours.get(k) ?? 0, n))
      }

const engineAyahs = (): { s: number; a: number; words: number }[] => ref.ayahs.map((x: { s: number; a: number; w: string[] }) => ({ s: x.s, a: x.a, words: x.w.length }))

describe('engine word numbering against the printed layout', () => {
  it('every engine word maps onto a printed key, and every printed word is reached', () => {
    const ayahs = engineAyahs()
    expect(ayahs.length).toBe(6236)
    for (const { s, a, words } of ayahs) {
      const printed = ours.get(`${s}:${a}`)!
      const extra = SPLITS[`${s}:${a}`] !== undefined ? 1 : 0
      expect(words, `${s}:${a}`).toBe(printed + extra)
      expect(toKey({ surah: s, ayah: a, word: words })).toBe(`${s}:${a}:${printed}`)
    }
  })
  it('the split words both land on the printed word', () => {
    expect(toKey({ surah: 2, ayah: 181, word: 3 })).toBe('2:181:3')
    expect(toKey({ surah: 2, ayah: 181, word: 4 })).toBe('2:181:3')
    expect(toKey({ surah: 2, ayah: 181, word: 5 })).toBe('2:181:4')
    expect(toKey({ surah: 1, ayah: 2, word: 3 })).toBe('1:2:3')
  })
})
