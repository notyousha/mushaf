import { describe, expect, it } from 'vitest'
import gaps from '../data/line-gaps.json'
import layout from '../data/mushaf-layout.json'

describe('room between rows', () => {
  it('is keyed by real pages and rows, and never more than a third of a line', () => {
    const firsts = new Set((layout as { pages: { w: string[][] }[][] }).pages.map((p) => p.flatMap((l) => l.w).find((w) => w[1])![1]))
    expect(gaps.line).toBe(2.5)
    for (const [first, rows] of Object.entries(gaps.gaps as Record<string, Record<string, number>>)) {
      expect(firsts.has(first), first).toBe(true)
      for (const [n, em] of Object.entries(rows)) {
        expect(Number(n)).toBeGreaterThanOrEqual(2)
        expect(Number(n)).toBeLessThanOrEqual(15)
        expect(em).toBeGreaterThan(0)
        expect(em).toBeLessThan(0.34)
      }
    }
  })
})
