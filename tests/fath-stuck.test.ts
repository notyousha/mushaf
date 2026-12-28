import { describe, expect, it } from 'vitest'
import { createStuck, type Patience, type Prompt } from '../src/fath/stuck'

const KEYS = ['67:1:1', '67:1:2', '67:1:3', '67:1:4', '67:1:5', '67:2:1', '67:2:2', '67:2:3']

/** A reader: says words, pauses, and is asked after ten times a second, as the app does. */
function reader(patience?: Patience) {
  const s = createStuck(KEYS, patience)
  let now = 0
  const got: (Prompt & { t: number })[] = []
  const run = (ms: number, db: number) => {
    for (let t = 0; t < ms; t += 100) {
      now += 100
      s.level(db + (now % 300 === 0 ? 2 : 0), now)
      const p = s.ask(now)
      if (p) got.push({ ...p, t: now })
    }
  }
  run(500, -60)
  return {
    s,
    got,
    say: (...keys: string[]) => keys.forEach((k) => (run(600, -25), s.heard(k))),
    hush: (ms: number) => run(ms, -60),
    said: () => s.said(now),
  }
}

describe('knowing when a reader is stuck', () => {
  it('gives the next word, then three, then the rest of the ayah', () => {
    const r = reader()
    r.say('67:1:1', '67:1:2')
    r.hush(3500)
    expect(r.got).toMatchObject([{ at: 2, to: 3, step: 1, why: 'silent' }])
    r.said()
    r.hush(3500)
    r.said()
    r.hush(3500)
    expect(r.got.slice(1)).toMatchObject([{ at: 2, to: 5, step: 2 }, { at: 2, to: 5, step: 3 }])
  })
  it('says nothing over a breath, before the reader has begun, or while a prompt is still playing', () => {
    const r = reader()
    r.hush(20000)
    expect(r.got).toEqual([])
    r.say('67:1:1', '67:1:2')
    r.hush(2000)
    r.say('67:1:3')
    expect(r.got).toEqual([])
    r.hush(12000)
    expect(r.got).toHaveLength(1)
  })
  it('waits longer at the end of an ayah', () => {
    const r = reader()
    r.say(...KEYS.slice(0, 5))
    r.hush(4000)
    expect(r.got).toEqual([])
    r.hush(1000)
    expect(r.got).toMatchObject([{ at: 5, to: 6 }])
  })
  it('learns that this reader pauses for long', () => {
    const r = reader('soon')
    r.say('67:1:1', '67:1:2')
    for (const k of KEYS.slice(2, 7)) {
      r.hush(1800)
      r.say(k)
    }
    expect(r.got).toEqual([])
    expect(r.s.wait()).toBeGreaterThan(2500)
  })
  it('starts again from one word once the reader has gone on', () => {
    const r = reader()
    r.say('67:1:1', '67:1:2')
    r.hush(3500)
    r.said()
    r.say('67:1:3', '67:1:4')
    r.hush(3500)
    expect(r.got[1]).toMatchObject({ at: 4, to: 5, step: 1 })
  })
  it('helps a reader who goes back and comes to the same word again and again', () => {
    const r = reader('long')
    r.say('67:1:1', '67:1:2', '67:1:1', '67:1:2', '67:1:1', '67:1:2')
    r.hush(1400)
    expect(r.got).toMatchObject([{ at: 2, why: 'circling' }])
  })
  it('takes a word held long, reported many times, for no return', () => {
    const r = reader('long')
    r.say('67:1:1', ...Array(8).fill('67:1:2'))
    r.hush(1500)
    expect(r.got).toEqual([])
  })
  it('does not take a microphone still waking for a silent room', () => {
    const s = createStuck(KEYS, 'normal')
    let now = 0
    let got: Prompt | null = null
    const run = (ms: number, db: number) => {
      for (let t = 0; t < ms; t += 100) {
        s.level(db, (now += 100))
        got ??= s.ask(now)
      }
    }
    run(1000, -100)
    run(600, -25)
    s.heard('67:1:1')
    run(600, -25)
    s.heard('67:1:2')
    run(3500, -62)
    expect(got).toMatchObject({ at: 2, why: 'silent' })
  })
  it('does not take a long breath of reciting for the room', () => {
    const r = reader('soon')
    r.say('67:1:1', '67:1:2')
    for (let i = 0; i < 40; i++) r.say('67:1:3')
    expect(r.got).toEqual([])
  })
  it('leaves alone a reader saying a whole ayah over and over', () => {
    const r = reader('long')
    for (let i = 0; i < 6; i++) {
      r.say(...KEYS.slice(0, 5))
      r.hush(900)
    }
    expect(r.got).toEqual([])
  })
  it('puts a slip right at the next small gap, and not if it was withdrawn', () => {
    const r = reader()
    r.say('67:1:1', '67:1:2')
    r.s.slip('67:1:2')
    r.say('67:1:2')
    expect(r.got).toEqual([])
    r.hush(900)
    expect(r.got).toMatchObject([{ at: 1, to: 2, why: 'slip' }])
    const q = reader()
    q.say('67:1:1', '67:1:2')
    q.s.slip('67:1:2')
    q.s.mended('67:1:2')
    q.hush(900)
    expect(q.got).toEqual([])
  })
  it('brings back a reader who has gone off into a verse like it, and heeds no second report of a word', () => {
    const r = reader('long')
    r.say('67:1:1', '67:1:2')
    for (let i = 0; i < 9; i++) r.s.reached('67:1:2')
    r.hush(900)
    expect(r.got).toEqual([])
    r.s.strayed()
    r.hush(300)
    expect(r.got).toMatchObject([{ at: 2, to: 3, why: 'slip' }])
  })
  it('is silent when the passage is finished', () => {
    const r = reader()
    r.say(...KEYS)
    r.hush(20000)
    expect(r.s.done()).toBe(true)
    expect(r.got).toEqual([])
  })
})
