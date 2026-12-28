import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lsKey } from '../src/storage/ns'
import { joined } from '../src/v2/me'
import { clearMistakes, corrected, dropPast, mendedBy, mistakes, recordMaybe, recordRight, recordSlip, takeBack, toMend, weakAyahs } from '../src/v2/practice'
import { doubtOf, dropDoubts, keepDoubt } from '../src/v2/doubts'
import { createReadings } from '../src/v2/readings'

const listen = () => {
  const out: string[] = []
  const r = createReadings((ref, w, v) => out.push(`${ref} ${w.length || v.length ? `slip ${w}|${v}` : 'right'}`))
  const say = (ref: string, of: number, words = Array.from({ length: of }, (_, i) => i + 1)) => words.forEach((w) => r.said(`${ref}:${w}`, of))
  return { r, say, out }
}

describe('whole readings from the words heard', () => {
  it('counts an ayah read rightly each time it is read, alone or with its page', () => {
    const { r, say, out } = listen()
    for (let i = 0; i < 3; i++) say('112:1', 4)
    say('112:2', 2)
    say('112:3', 4)
    r.end()
    expect(out).toEqual(['112:1 right', '112:1 right', '112:1 right', '112:2 right', '112:3 right'])
  })
  it('counts nothing for an ayah left unfinished or with a word not heard', () => {
    const { r, say, out } = listen()
    say('1:7', 9, [1, 2, 3, 4])
    say('1:6', 3, [1, 3])
    r.end()
    expect(out).toEqual([])
  })
  it('keeps a slip even when the ayah is then begun again and read well', () => {
    const { r, say, out } = listen()
    say('1:7', 9, [1, 2, 3, 4, 5])
    r.slip('a', '1:7:4', false)
    say('1:7', 9)
    r.end()
    expect(out).toEqual(['1:7 slip 4|', '1:7 right'])
  })
  it('lets a slip mended on the spot, or excused, leave nothing', () => {
    const { r, say, out } = listen()
    say('1:6', 3, [1, 2])
    r.slip('a', '1:6:2', true)
    say('1:6', 3, [2])
    r.mended('a')
    say('1:6', 3, [3])
    say('1:7', 9)
    r.slip('b', '1:7:9', false)
    r.excuse(['1:7:9'])
    r.end()
    expect(out).toEqual(['1:6 right', '1:7 right'])
  })
  it('keeps a slip on the first words when the ayah is begun again: mended belongs to the new reading', () => {
    const { r, say, out } = listen()
    say('1:7', 9)
    r.slip('a', '1:7:2', false)
    say('1:7', 9, [1, 2])
    r.mended('a')
    say('1:7', 9, [3, 4, 5, 6, 7, 8, 9])
    r.end()
    expect(out).toEqual(['1:7 slip 2|', '1:7 right'])
  })
  it('keeps a first word left out, whose mending is told before the word itself', () => {
    const { r, say, out } = listen()
    say('1:7', 9, [2, 3, 4, 5, 6, 7, 8, 9])
    r.slip('a', '1:7:1', false)
    r.mended('a')
    say('1:7', 9)
    r.end()
    expect(out).toEqual(['1:7 slip 1|', '1:7 right'])
  })
  it('forgets a slip the listener withdraws, wherever the reader is by then', () => {
    const { r, say, out } = listen()
    say('1:7', 9)
    r.slip('a', '1:7:2', false)
    say('1:7', 9, [1, 2])
    r.withdrawn('a')
    say('1:7', 9, [3, 4, 5, 6, 7, 8, 9])
    r.end()
    expect(out).toEqual(['1:7 right', '1:7 right'])
  })
  it('gives a late slip to the reading it was made in, in an ayah repeated at once', () => {
    const { r, say, out } = listen()
    say('112:1', 4)
    say('112:1', 4, [1])
    r.slip('a', '112:1:3', false)
    say('112:1', 4, [2, 3, 4])
    r.end()
    expect(out).toEqual(['112:1 slip 3|', '112:1 right'])
  })
  it('takes a slip told a few words late, before the ayah begins, or in an ayah left out whole', () => {
    const { r, say, out } = listen()
    say('1:5', 4)
    say('1:6', 3, [1])
    r.slip('late', '1:5:4', false)
    say('1:6', 3, [2, 3])
    r.slip('soon', '1:7:1', true)
    say('1:7', 9)
    r.slip('gone', '2:1:1', false)
    r.end()
    expect(out).toEqual(['1:5 slip 4|', '1:6 right', '1:7 slip |1', '2:1 slip 1|'])
  })
})

describe('mistakes kept until mended', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ now: 1000 })
  })
  const step = (f: () => void) => (vi.advanceTimersByTime(1000), f())

  it('goes after three right readings; a new slip starts the count again; the history stays', () => {
    step(() => recordSlip('2:255', 42, [3], [7]))
    step(() => recordRight('2:255'))
    step(() => recordRight('2:255'))
    expect([...toMend(mistakes()[0])]).toEqual([[7, 'vowel'], [3, 'word']])
    step(() => recordSlip('2:255', 42, [5]))
    expect(mistakes()[0].right).toEqual([])
    expect([...toMend(mistakes()[0]).keys()].sort()).toEqual([3, 5, 7])
    for (let i = 0; i < 3; i++) step(() => recordRight('2:255'))
    const m = mistakes()[0]
    expect([corrected(m), toMend(m).size, m.slips.length, m.fixed.length, weakAyahs().length]).toEqual([true, 0, 2, 1, 0])
    expect(recordRight('2:255')).toBe(0)
    // Slipped on again later: only the new word is marked, and all three slips are remembered.
    step(() => recordSlip('2:255', 42, [9]))
    expect([...toMend(mistakes()[0]).keys()]).toEqual([9])
    expect(mistakes()[0].slips.map((x) => x.w)).toEqual([[3], [5], [9]])
  })
  it('gives back the count and the history when a slip proves no mistake', () => {
    step(() => recordSlip('2:255', 42, [3]))
    step(() => recordRight('2:255'))
    step(() => recordRight('2:255'))
    step(() => recordSlip('2:255', 42, [5]))
    takeBack('2:255', [5])
    expect([mistakes()[0].right.length, mistakes()[0].slips.length]).toEqual([2, 1])
    step(() => recordRight('2:255'))
    expect([corrected(mistakes()[0]), mistakes()[0].fixed.length]).toEqual([true, 1])
    // Put right, then a false slip: by the word or by the whole ayah, it is as it was.
    for (const words of [[9], undefined]) {
      step(() => recordSlip('2:255', 42, [9]))
      expect(corrected(mistakes()[0])).toBe(false)
      takeBack('2:255', words)
      expect([corrected(mistakes()[0]), mistakes()[0].fixed.length, mistakes()[0].slips.map((x) => x.w)]).toEqual([true, 1, [[3]]])
    }
  })
  it("takes back today's slip and leaves another day's on the same word", () => {
    step(() => recordSlip('2:5', 2, [3]))
    const now = Date.now() + 1
    step(() => recordSlip('2:5', 2, [3]))
    takeBack('2:5', [3], now)
    expect(mistakes()[0].slips.length).toBe(1)
  })
  it('passes over a damaged record', () => {
    for (const bad of ['null', '[]', '{"2:5":{}}', '{"2:5":null}', '{"999:1":{"page":3,"slips":[],"right":[],"fixed":[]}}', '{"2:5":{"page":2,"slips":7,"right":null}}', '{'])
      for (const k of ['v2-mistakes', 'v2-weak-ayahs']) {
        localStorage.clear()
        localStorage.setItem(lsKey(k), bad)
        expect(mistakes().every((m) => m.ref === '2:5' && toMend(m).size === 0)).toBe(true)
      }
  })
  it('writes down the day it was put right when two phones make up the three', () => {
    const side = (right: number[]) => ({ '2:5': { page: 2, slips: [{ at: 1, w: [3], v: [] }], right, fixed: [] } })
    const m = JSON.parse(joined('v2-mistakes', JSON.stringify(side([10, 30])), JSON.stringify(side([20, 40])))!)['2:5']
    expect([m.right, m.fixed]).toEqual([[10, 20, 30, 40], [30]])
  })
  it('keeps nothing for a right reading with no slip before it', () => {
    expect(recordRight('1:1')).toBe(0)
    expect(mistakes()).toEqual([])
  })
  it('takes in the ayahs slipped on before this was kept', () => {
    localStorage.setItem(lsKey('v2-weak-ayahs'), '{"3:7":{"n":2,"page":50}}')
    expect(mistakes()).toEqual([{ ref: '3:7', page: 50, slips: [], right: [], fixed: [] }])
    for (let i = 0; i < 3; i++) step(() => recordRight('3:7'))
    expect(corrected(mistakes()[0])).toBe(true)
  })
  it('keeps an older mistake when the mark just made is taken back', () => {
    localStorage.setItem(lsKey('v2-weak-ayahs'), '{"3:7":{"n":2,"page":50}}')
    step(() => recordRight('3:7'))
    takeBack('3:7', [4], Date.now())
    expect(mistakes()).toMatchObject([{ ref: '3:7', right: [expect.any(Number)] }])
    takeBack('3:7')
    expect(mistakes()).toEqual([])
  })
  it('forgets what the reader says was no mistake', () => {
    step(() => recordSlip('2:5', 2, [1, 2]))
    takeBack('2:5', [2])
    expect([...toMend(mistakes()[0]).keys()]).toEqual([1])
    takeBack('2:5', [1])
    expect(mistakes()).toEqual([])
  })
  it('joins two devices: every slip once, and right readings only since the last slip', () => {
    const a = { '2:5': { page: 2, slips: [{ at: 10, w: [1], v: [] }], right: [20, 30], fixed: [] }, bad: 1 }
    const b = { '2:5': { page: 2, slips: [{ at: 10, w: [1], v: [] }, { at: 25, w: ['<b>', 2], v: null }], right: [28], fixed: [] } }
    expect(JSON.parse(joined('v2-mistakes', JSON.stringify(a), JSON.stringify(b))!)).toEqual({ '2:5': { page: 2, slips: [{ at: 10, w: [1], v: [] }, { at: 25, w: [2], v: [] }], right: [28, 30], fixed: [] } })
  })
})

describe('possible slips, deleting and clearing', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ now: 1000 })
  })
  const step = (f: () => void, ms = 1000) => (vi.advanceTimersByTime(ms), f())
  it('keeps a possible slip as such; a sure one on the same word wins; three right readings mend it', () => {
    step(() => recordMaybe('2:255', 42, [4]))
    expect([...toMend(mistakes()[0])]).toEqual([[4, 'maybe']])
    step(() => recordSlip('2:255', 42, [4]))
    expect([...toMend(mistakes()[0])]).toEqual([[4, 'word']])
    for (let i = 0; i < 3; i++) step(() => recordRight('2:255'))
    expect(corrected(mistakes()[0])).toBe(true)
  })
  it('does not count a reading right when the same word is doubted in it again', () => {
    step(() => recordMaybe('2:255', 42, [4]))
    step(() => recordRight('2:255'), 90_000)
    expect(mistakes()[0].right).toHaveLength(1)
    step(() => recordMaybe('2:255', 42, [4]))
    expect(mistakes()[0].right).toHaveLength(0)
  })
  it('deletes only the corrected mistakes chosen, and clears all', () => {
    const mend = (ref: string) => {
      step(() => recordSlip(ref, 1, [1]))
      for (let i = 0; i < 3; i++) step(() => recordRight(ref))
    }
    mend('1:1')
    mend('1:2')
    step(() => recordSlip('1:2', 1, [2]))
    const it = mistakes().find((m) => m.ref === '1:2')!
    expect(mendedBy(it, it.fixed[0])).toHaveLength(1)
    step(() => dropPast([{ ref: '1:2', at: it.slips[0].at }]))
    // The correction went with it, and what is still to be mended stays marked.
    expect(mistakes().find((m) => m.ref === '1:2')!.fixed).toEqual([])
    expect(mistakes().map((m) => [m.ref, m.slips.length, corrected(m)]).sort()).toEqual([['1:1', 1, true], ['1:2', 1, false]])
    step(() => clearMistakes())
    expect(mistakes()).toEqual([])
  })
  it('keeps the letters heard only until the word is excused', () => {
    keepDoubt('1:1:2', { heard: 'س', due: 'ص' })
    expect(doubtOf(['1:1:1', '1:1:2'])?.due).toBe('ص')
    dropDoubts(['1:1'])
    expect(doubtOf(['1:1:2'])).toBeUndefined()
  })
})
