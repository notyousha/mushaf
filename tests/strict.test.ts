import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import layout from '../data/mushaf-layout.json'
import { FINE, SIZE, SOUNDS, compare, due } from '../src/recite/strict'
import { STRICT_FILES } from '../src/recite/strictFiles'
import { createSpans, type Span } from '../src/recite/strictSpans'

/** Scores as the model gives them for these sounds, one every other frame; `odds` is what the rest get (nats). */
const hear = (sounds: string, odds = 9) => {
  const seq = [...sounds].flatMap((c) => [SOUNDS.lastIndexOf(c), 0])
  const q = new Uint8Array(seq.length * SIZE).fill(odds * FINE)
  seq.forEach((v, f) => (q[f * SIZE + v] = 0))
  return q
}
const words = ['قُل', 'هُوَ', 'للَااهُ', 'ءَحَد']
const doubts = (said: string, first = 1, w = words, sure = 2, odds = 9) => compare(w, first, hear(said, odds), sure).map((d) => [d.word, d.due, d.heard])

describe('Strict mode: the letters heard against those due', () => {
  it('takes a doubled letter as one', () => expect(due(words).map((x) => x.c).join('')).toBe('قلهولهءحد'))
  it('says nothing of an ayah read as it should be', () => expect(doubts('قلهولهءحد')).toEqual([]))
  it('tells the letter said in another’s place, with its word', () => {
    expect(doubts('كلهولهءحد', 5).filter(([w]) => w !== 5)).toEqual([])
    expect(doubts('قلهولهءهد')).toEqual([[4, 'ح', 'ه']])
  })
  it('keeps to itself what could have gone either way', () => expect(doubts('قلهولهءهد', 1, words, 2, 1)).toEqual([]))
  it('gives up on sound that is not this ayah', () => expect(doubts('سشصضطظعغف')).toEqual([]))
})

describe('Strict mode: which seconds belong to which ayah', () => {
  const run = (said: [string, number][], end: number) => {
    const out: Span[] = []
    const s = createSpans((x) => out.push(x))
    said.forEach(([k, t]) => s.said(k, t))
    s.end(end)
    return out.map((x) => [x.ref, x.first, x.last, x.from, x.to])
  }
  it('closes an ayah when the next begins, and the last when the microphone stops', () =>
    expect(run([['112:1:1', 1], ['112:1:2', 2], ['112:1:4', 4], ['112:2:1', 6], ['112:2:2', 7]], 9)).toEqual([
      ['112:1', 1, 4, 0, 6],
      ['112:2', 1, 2, 2.5, 9],
    ]))
  it('takes an ayah begun again as another reading, and a step back as the same', () => {
    expect(run([['1:7:1', 1], ['1:7:5', 5], ['1:7:1', 9], ['1:7:2', 10]], 11).map((x) => x.slice(0, 3))).toEqual([['1:7', 1, 5], ['1:7', 1, 2]])
    expect(run([['1:7:4', 4], ['1:7:3', 5], ['1:7:5', 6]], 7)).toHaveLength(1)
  })
})

describe('Strict mode: the table of sounds', () => {
  const raw = readFileSync('data/strict-sounds.json')
  const table: Record<string, string> = JSON.parse(raw.toString())
  it('is the file the app expects', () => {
    expect(raw.length).toBe(STRICT_FILES.sounds.bytes)
    expect(createHash('sha256').update(raw).digest('hex')).toBe(STRICT_FILES.sounds.sha256)
  })
  it('has every word of every ayah on our pages, in sounds the model knows', () => {
    const n: Record<string, number> = {}
    for (const p of (layout as unknown as { pages: { w: [string, string | null][] }[][] }).pages)
      for (const l of p)
        for (const [, k] of l.w)
          if (k) {
            const [s, a, w] = k.split(':')
            n[`${s}:${a}`] = Math.max(n[`${s}:${a}`] ?? 0, Number(w))
          }
    expect(Object.keys(table).length).toBe(6236)
    expect(Object.keys(n).filter((k) => table[k]?.split(' ').length !== n[k] || table[k].split(' ').some((x) => !x))).toEqual([])
  })
})
