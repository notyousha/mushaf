import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS worker module
import { RIWAYAT, piecesOf, rangeOf, sizeOf, slice } from '../worker/src/pages.js'
import table from '../worker/src/masrawi.json'

type T = { item: string; h: number[]; s: number[]; at: [number, number][] }
const all = table as unknown as Record<string, T>

describe("Al-Maasrawi's pages joined into surahs", () => {
  it('has eighteen riwayat of 604 pages and 114 surahs, in order', () => {
    expect(RIWAYAT.length).toBe(18)
    for (const t of Object.values(all)) {
      expect([t.h.length, t.s.length, t.at.length]).toEqual([604, 604, 114])
      for (let i = 1; i < 114; i++) expect(t.at[i][0] * 1e6 + t.at[i][1]).toBeGreaterThan(t.at[i - 1][0] * 1e6 + t.at[i - 1][1])
    }
  })
  it('uses every frame of every page exactly once', () => {
    for (const t of Object.values(all)) {
      const joined = Array.from({ length: 114 }, (_, i) => piecesOf(t, i + 1)).flat() as [number, number, number][]
      const whole = t.s.reduce((n, s, i) => n + s - 128 - t.h[i], 0)
      expect(sizeOf(joined)).toBe(whole)
      for (const [p, a, b] of joined) expect([(a - t.h[p - 1]) % 261, (b - t.h[p - 1]) % 261]).toEqual([0, 0])
    }
  })
  it('cuts a range across pages', () => {
    const pieces = [[1, 10, 20], [2, 5, 25], [3, 0, 4]]
    expect(slice(pieces, 0, 33)).toEqual(pieces)
    expect(slice(pieces, 8, 11)).toEqual([[1, 18, 20], [2, 5, 7]])
    expect(slice(pieces, 30, 30)).toEqual([[3, 0, 1]])
  })
  it('reads the ranges players send', () => {
    expect(rangeOf(null, 100)).toBeNull()
    expect(rangeOf('bytes=0-', 100)).toEqual([0, 99])
    expect(rangeOf('bytes=0-1', 100)).toEqual([0, 1])
    expect(rangeOf('bytes=90-500', 100)).toEqual([90, 99])
    expect(rangeOf('bytes=-5', 100)).toEqual([95, 99])
    expect(rangeOf('bytes=100-', 100)).toBe(false)
    expect(rangeOf('bytes=1-2,5-6', 100)).toBeNull()
  })
})
