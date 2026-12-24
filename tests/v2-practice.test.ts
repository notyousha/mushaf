import { beforeEach, describe, expect, it } from 'vitest'
import { duePages, pageMemory, recordFinished, strengthOf } from '../src/v2/practice'

const DAY = 86_400_000

describe('page memory', () => {
  beforeEach(() => localStorage.clear())

  it('fades a clean page over weeks and keeps a slipped one faint', () => {
    const now = Date.now()
    expect(strengthOf(undefined, now)).toBe(0)
    expect(strengthOf({ at: now, clean: true }, now)).toBe(1)
    expect(strengthOf({ at: now - 21 * DAY, clean: true }, now)).toBeCloseTo(Math.exp(-1))
    expect(strengthOf({ at: now - 400 * DAY, clean: true }, now)).toBe(0.15)
    expect(strengthOf({ at: now, clean: false }, now)).toBe(0.1)
  })

  it('lists clean pages three days old or more as due, oldest first', () => {
    recordFinished(5, true)
    recordFinished(6, false)
    const mem = pageMemory()
    mem[7] = { at: Date.now() - 10 * DAY, clean: true }
    mem[8] = { at: Date.now() - 4 * DAY, clean: true }
    localStorage.setItem(Object.keys(localStorage).find((k) => k.endsWith('v2-page-memory'))!, JSON.stringify(mem))
    expect(duePages()).toEqual([7, 8])
  })
})

describe('khatm', () => {
  beforeEach(() => localStorage.clear())
  it('starts at page 1 and moves only one or two pages on', async () => {
    const { khatm, readInOrder } = await import('../src/v2/practice')
    readInOrder(5)
    expect(khatm()).toBe(0)
    readInOrder(1)
    readInOrder(2)
    readInOrder(4)
    expect(khatm()).toBe(4)
    readInOrder(300)
    readInOrder(3)
    expect(khatm()).toBe(4)
  })
})

describe('meaning search words', () => {
  it('keeps English words of three letters or more, drops common ones and Arabic', { timeout: 60_000 }, async () => {
    const { meaningWords } = await import('../src/v2/screens/Find')
    expect(meaningWords('the patient and the Mercy')).toEqual(['patient', 'mercy'])
    expect(meaningWords('سديس')).toEqual([])
    expect(meaningWords('1440')).toEqual([])
  })
})

describe('days in a row', () => {
  it('counts back from today, or from yesterday while today is still open', async () => {
    const { dayStreak, lastDays } = await import('../src/v2/practice')
    const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-20', '2026-12-21']
    expect(dayStreak(days, '2026-12-21')).toEqual({ now: 2, best: 4 })
    expect(dayStreak(days, '2026-12-22')).toEqual({ now: 2, best: 4 })
    expect(dayStreak(days, '2026-12-23')).toEqual({ now: 0, best: 4 })
    expect(dayStreak([], '2026-12-23')).toEqual({ now: 0, best: 0 })
    expect(dayStreak(['2026-02-28', '2026-03-01'], '2026-03-01').now).toBe(2)
    expect(lastDays(days, 3, '2026-12-22')).toEqual([{ day: '2026-12-20', on: true }, { day: '2026-12-21', on: true }, { day: '2026-12-22', on: false }])
  })
})
