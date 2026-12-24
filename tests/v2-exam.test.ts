import { describe, expect, it } from 'vitest'
import { draw, markOf, totalOf } from '../src/v2/exam'

const ayah = (s: number, a: number, words = 4) => ({ s, a, page: 1, w: Array.from({ length: words }, (_, i) => [`w${i}`, `${s}:${a}:${i + 1}`] as [string, string]) })
const POOL = [...[1, 2, 3, 4, 5, 6].map((a) => ayah(112, a)), ...[1, 2].map((a) => ayah(113, a))]

describe('the exam', () => {
  it('asks different ayahs, each with the ones that follow it in the same surah', () => {
    const qs = draw(POOL, 20, 3)
    expect(qs).toHaveLength(6)
    expect(new Set(qs.map((q) => `${q.ask.s}:${q.ask.a}`)).size).toBe(6)
    for (const q of qs) {
      expect(q.answer.length).toBeGreaterThan(0)
      expect(q.answer.every((x, i) => x.s === q.ask.s && x.a === q.ask.a + 1 + i)).toBe(true)
    }
    expect(qs.find((q) => q.ask.s === 113)!.answer).toHaveLength(1)
  })
  it('never asks across a gap in the pages chosen', () => {
    expect(draw([ayah(2, 5), ayah(2, 9), ayah(2, 10)], 5, 3).map((q) => q.ask.a)).toEqual([9])
  })
  it('takes a word for each missed or shown, half for tashkeel', () => {
    const q = { ask: ayah(112, 1), answer: [ayah(112, 2, 10)], page: 604 }
    const k = (n: number) => `112:2:${n}`
    const heard = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(k))
    const r = markOf(q, heard, { [k(2)]: 'mistake', [k(3)]: 'harakat' }, new Set([k(9)]))
    expect(r).toMatchObject({ words: 10, missed: 2, tashkeel: 1, helped: 1, score: 65 })
    expect(markOf(q, new Set([...heard, k(9), k(10)]), {}, new Set()).score).toBe(100)
    // Gone past unheard: left out, not called wrong.
    expect(markOf(q, new Set([...heard, k(10)]), {}, new Set(), [k(9)])).toMatchObject({ missed: 0, unclear: 1, score: 100 })
    expect(totalOf([r, { ...r, score: 100 }])).toBe(83)
  })
})
