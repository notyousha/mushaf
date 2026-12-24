import { describe, expect, it } from 'vitest'
import { createJudge, distance, type JudgeEvent } from '../src/recite/judge'
import { createVowel, LAYER, withLayer } from '../src/recite/vowel'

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
const listen = (text: string, early = text) => {
  const events: JudgeEvent[] = []
  const j = createJudge(
    WORDS.map((w, i) => ({ key: `1:1:${i + 1}`, forms: [w] })),
    TOKENS,
    (e) => events.push(e),
  )
  const lp = say(text)
  j.push(lp, say(early))
  j.end()
  return (t: JudgeEvent['type']) => events.filter((e) => e.type === t).map((e) => e.key.slice(4))
}

describe('the second listener', () => {
  it('hears every word of a clean reading and calls nothing', () => {
    const on = listen(WORDS.join(''))
    expect(on('heard')).toEqual(['1', '2', '3', '4', '5', '6'])
    expect([...on('skipped'), ...on('vowel')]).toEqual([])
  })
  it('tells every saying of a word, so an ayah read again can be counted', () => {
    const on = listen(WORDS.join('') + WORDS.join(''))
    expect(on('said')).toEqual(['1', '2', '3', '4', '5', '6', '1', '2', '3', '4', '5', '6'])
    expect(on('heard')).toHaveLength(6)
  })
  it('calls a word left out, and takes it back when the reader returns to it', () => {
    expect(listen('batasumidubilnasumkitab')('skipped')).toEqual(['3'])
    const back = listen('batasumidubilnasumlakandubilnasumkitab')
    expect(back('skipped')).toEqual(['3'])
    expect(back('read')).toEqual(['3'])
  })
  it('believes the lower layer over the last two when they have smoothed a vowel over', () => {
    const marks = (heard: number[]) => {
      const events: JudgeEvent[] = []
      const j = createJudge(WORDS.map((w, i) => ({ key: `1:1:${i + 1}`, forms: [w] })), TOKENS, (e) => events.push(e), {
        // Only the vowel of the second word's end (frame 21 to 23) is heard otherwise.
        vowel: (around) => (around[3][0] >= 21 && around[3][0] <= 23 ? heard : [0, 0, 0]),
      })
      const lp = say(WORDS.join('')).map((v) => v / 2)
      const n = lp.length / V
      j.push(lp, lp, undefined, Float32Array.from({ length: n }, (_, f) => f))
      j.end()
      return events.filter((e) => e.type === 'vowel').map((e) => e.key)
    }
    expect(marks([9, 0, 0])).toEqual(['1:1:2'])
    expect(marks([0, 0, 0])).toEqual([])
  })
  it('names the lower layer in the model without touching a byte of it', () => {
    const model = new Uint8Array([8, 7, 58, 0])
    const out = withLayer(model)
    expect([...out.subarray(0, 4)]).toEqual([...model])
    expect(new TextDecoder().decode(out)).toContain(LAYER)
    // Its lengths add up: field 7 holds all that follows.
    expect(out[4]).toBe((7 << 3) | 2)
    expect(out[5]).toBe(out.length - 6)
  })
  it('gives a log chance for each vowel', () => {
    const p = createVowel()(Array.from({ length: 8 }, () => new Float32Array(256)))
    expect(p).toHaveLength(3)
    for (const x of p) expect(x).toBeLessThanOrEqual(0)
  })
  /** Said, then nothing for half a second, with the microphone still open. */
  const stop = (text: string, quiet = 13) => {
    const events: JudgeEvent[] = []
    const j = createJudge(WORDS.map((w, i) => ({ key: `1:1:${i + 1}`, forms: [w] })), TOKENS, (e) => events.push(e))
    for (const c of text) j.push(say(c), say(c), () => false)
    const none = new Float32Array(V).fill(-9)
    none[0] = -0.05
    for (let i = 0; i < quiet; i++) j.push(none, none, () => true)
    return events.filter((e) => e.type !== 'at' && e.type !== 'said').map((e) => `${e.type} ${e.key.slice(4)}`)
  }
  it('calls a wrong word when the reader stops on it, without waiting for the next', () => {
    expect(stop('batasumi' + 'kmudtin')).toEqual(['heard 1', 'heard 2', 'wrong 3'])
  })
  it('says nothing of a right word, or half of one, before a pause', () => {
    expect(stop('batasumilakan')).toEqual(['heard 1', 'heard 2', 'heard 3'])
    expect(stop('batasumilak')).toEqual(['heard 1', 'heard 2'])
  })
  it('leaves the word the session closed on alone: the silence after it is not the reader\'s', () => {
    const events: JudgeEvent[] = []
    const j = createJudge(WORDS.map((w, i) => ({ key: `1:1:${i + 1}`, forms: [w] })), TOKENS, (e) => events.push(e))
    for (const c of 'batasumi' + 'kmudtin') j.push(say(c), say(c), () => false)
    j.closing()
    const none = new Float32Array(V).fill(-9)
    none[0] = -0.05
    for (let i = 0; i < 13; i++) j.push(none, none, () => true)
    j.end()
    expect(events.filter((e) => e.type === 'wrong')).toEqual([])
  })
  it('waits for the voice to stop before it calls what is not finished', () => {
    expect(stop('batasumi' + 'kmudtin', 2)).not.toContain('wrong 3')
  })
  it('calls a changed vowel, on the word it was changed in', () => {
    const on = listen('batasumilakindubilnasumkitab')
    expect(on('vowel')).toEqual(['3'])
    expect(on('skipped')).toEqual([])
  })
  it('does not turn the page red for one familiar word far ahead', () => {
    expect(listen('bata' + 'tmdltmdl' + 'kitab')('skipped')).toEqual([])
  })

  /** Three ayahs that open alike ("O you who believe"), read from the third, as from a page. */
  const again = (text: string) => {
    const events: (JudgeEvent & { after: number })[] = []
    const ayahs = ['bata sumi lakan dubil nasum', 'bata sumi lakan kitab', 'bata sumi lakan mudik salat']
    let after = 0
    const j = createJudge(
      ayahs.flatMap((a, n) => a.split(' ').map((w, i) => ({ key: `1:${n + 1}:${i + 1}`, forms: [w] }))),
      TOKENS,
      (e) => events.push({ ...e, after }),
    )
    for (const c of text.replace(/ /g, '')) {
      after++
      const lp = say(c)
      j.push(lp, lp)
    }
    j.end()
    return events
  }
  it('waits, when the words heard open several ayahs, for the word that tells them apart', () => {
    const e = again('bata sumi lakan mudik salat')
    expect(e.filter((x) => x.type === 'heard').map((x) => x.key.slice(2))).toEqual(['3:1', '3:2', '3:3', '3:4', '3:5'])
    expect(e.filter((x) => x.type === 'skipped')).toEqual([])
    expect(e[0].after).toBeGreaterThan('batasumilakan'.length)
  })
  it('goes on to the next ayah that opens alike without waiting or marking', () => {
    const e = again('bata sumi lakan dubil nasum bata sumi lakan kitab')
    expect(e.filter((x) => x.type === 'heard').map((x) => x.key.slice(2))).toEqual(['1:1', '1:2', '1:3', '1:4', '1:5', '2:1', '2:2', '2:3', '2:4'])
    expect(e.filter((x) => x.type === 'skipped')).toEqual([])
  })
  it('shows the place as soon as nothing else fits, before the next word', () => {
    const e = again('bata sumi lakan mudik salat')
    const at = e.find((x) => x.type === 'at')!
    expect(at.key).toMatch(/^1:3:/)
    expect(at.after).toBeLessThanOrEqual('batasumilakanmudik'.length)
  })
})

describe('another word in a word’s place', () => {
  it('calls it from the layer that hears roughly but does not put the written word in', () => {
    const on = listen('batasumilakibdubilnasumkitab', 'batasumbudubdubilnasumkitab')
    expect(on('wrong')).toEqual(['3'])
    expect(on('skipped')).toEqual([])
  })
  it('measures how far what was heard is from the word, wherever in it the word lies', () => {
    expect(distance('kitab', 'lakitabun')).toBe(0)
    expect(distance('kitab', 'katab')).toBe(0.5)
    expect(distance('kitab', '')).toBeCloseTo(3.8)
  })
})
