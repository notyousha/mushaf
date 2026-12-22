import { describe, expect, it } from 'vitest'
import { createJudge, type JudgeEvent } from '../src/recite/judge'

/** The second listener on made-up sound: each phoneme held two frames, a blank between, every other sound very unlikely. */
const TOKENS = 'aiubtsnmlkd|'
const V = TOKENS.length + 1
const say = (text: string) => {
  const out: number[] = []
  for (const c of text)
    for (const id of [TOKENS.indexOf(c) + 1, TOKENS.indexOf(c) + 1, 0]) for (let k = 0; k < V; k++) out.push(k === id ? -0.05 : -9)
  return new Float32Array(out)
}
const WORDS = ['bata', 'sumi', 'lakan', 'dubil', 'nasum', 'kitab']
const listen = (text: string) => {
  const events: JudgeEvent[] = []
  const j = createJudge(
    WORDS.map((w, i) => ({ key: `1:1:${i + 1}`, forms: [w] })),
    TOKENS,
    (e) => events.push(e),
  )
  const lp = say(text)
  j.push(lp, lp)
  j.end()
  return (t: JudgeEvent['type']) => events.filter((e) => e.type === t).map((e) => e.key.slice(4))
}

describe('the second listener', () => {
  it('hears every word of a clean reading and calls nothing', () => {
    const on = listen(WORDS.join(''))
    expect(on('heard')).toEqual(['1', '2', '3', '4', '5', '6'])
    expect([...on('skipped'), ...on('vowel')]).toEqual([])
  })
  it('calls a word left out, and takes it back when the reader returns to it', () => {
    expect(listen('batasumidubilnasumkitab')('skipped')).toEqual(['3'])
    const back = listen('batasumidubilnasumlakandubilnasumkitab')
    expect(back('skipped')).toEqual(['3'])
    expect(back('read')).toEqual(['3'])
  })
  it('calls a changed vowel, on the word it was changed in', () => {
    const on = listen('batasumilakindubilnasumkitab')
    expect(on('vowel')).toEqual(['3'])
    expect(on('skipped')).toEqual([])
  })
  it('does not turn the page red for one familiar word far ahead', () => {
    expect(listen('bata' + 'tmdltmdl' + 'kitab')('skipped')).toEqual([])
  })
})
