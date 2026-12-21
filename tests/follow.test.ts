import { describe, expect, it } from 'vitest'
import { lastAtOrBefore, seekFor } from '../src/v2/follow'
import timings from '../data/timings-burhaji-nabawi.json'

// Burhaji's word starts for Al-Fatiha and Al-Baqarah, as the page follows them.
const starts = (s: string) => (timings as unknown as { surahs: Record<string, [number, number[]][]> }).surahs[s].flatMap(([, w]) => w)

describe('following a word-timed recitation after a word tap', () => {
  it('lands on the tapped word, for every word of Al-Fatiha and Al-Baqarah, once the clock reads back as a float', () => {
    for (const s of ['1', '2']) {
      const at = starts(s)
      const wrong: number[] = []
      at.forEach((ms, i) => {
        // What the media element reports after the seek: seconds as a double, read back in ms.
        const back = Number((seekFor(ms) * 1000).toPrecision(15)) - 1e-9
        // Words that share a start (a timing of 0 ms) resolve to the last of them, as the schedule does.
        if (at[lastAtOrBefore(at, back)] !== ms) wrong.push(i)
      })
      expect(wrong).toEqual([])
    }
  })

  it('stayed on the word before when the seek landed exactly on the start (the old behaviour)', () => {
    const at = [5960, 6400, 6980]
    // 5.96 s read back is 5959.999... ms: the previous boundary.
    expect(lastAtOrBefore(at, 5.96 * 1000 - 1e-9)).toBe(-1)
    expect(lastAtOrBefore(at, seekFor(5960) * 1000 - 1e-9)).toBe(0)
  })

  it('stays on that word until the next one starts', () => {
    const at = [5960, 6400, 6980]
    expect(lastAtOrBefore(at, 6399)).toBe(0)
    expect(lastAtOrBefore(at, 6400)).toBe(1)
    expect(lastAtOrBefore(at, 99999)).toBe(2)
    expect(lastAtOrBefore([], 10)).toBe(-1)
  })

  it('never seeks into the next word: every gap in the data is longer than the nudge', () => {
    const at = starts('2')
    const short = at.slice(1).filter((ms, i) => ms !== at[i] && ms - at[i] <= 20)
    expect(short).toEqual([])
  })
})
