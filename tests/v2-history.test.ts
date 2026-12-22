import { describe, expect, it } from 'vitest'
import { ended, keep } from '../src/v2/history'
import { dayStrip, ramadanNight } from '../src/v2/haramain'

const none = { open: [], log: [], by: {} }
describe('what was listened to', () => {
  it('keeps a surah once, newest first, and lets go of one ended or barely begun', () => {
    let s = keep(none, { r: 'a', s: 2, t: 100, d: 7000, at: 1 })
    s = keep(s, { r: 'a', s: 18, t: 60, d: 1800, at: 2 })
    s = keep(s, { r: 'a', s: 2, t: 300, d: 7000, at: 3 })
    expect(s.open.map((x) => [x.s, x.t])).toEqual([[2, 300], [18, 60]])
    expect(keep(s, { r: 'a', s: 18, t: 1790, d: 1800, at: 4 }).open.map((x) => x.s)).toEqual([2])
    expect(keep(none, { r: 'a', s: 36, t: 5, d: 900, at: 1 }).open).toEqual([])
    s = ended(s, 'a', 2, 5)
    expect([s.open.map((x) => x.s), s.log[0], s.by.a]).toEqual([[18], { r: 'a', s: 2, at: 5 }, [2]])
  })
})
describe('days either side', () => {
  const noon = Date.UTC(2026, 11, 22, 9)
  it('yesterday is all prayed, tomorrow all to come', () => {
    expect(dayStrip(null, 'mk', -1, noon)).toMatchObject({ date: '2026-12-21' })
    expect(dayStrip(null, 'mk', -1, noon).slots.every((s) => s.state === 'past')).toBe(true)
    expect(dayStrip(null, 'mk', 1, noon).slots.every((s) => s.state === 'later')).toBe(true)
    expect(dayStrip(null, 'mk', 0, noon).slots.some((s) => s.state === 'next')).toBe(true)
  })
  it('a night of Ramadan begins at Maghrib of the day before', () => {
    // 1 Ramadan 1448 is 8 February 2027 by Umm al-Qura.
    expect(ramadanNight('mk', Date.UTC(2027, 1, 7, 12))).toBeNull()
    expect(ramadanNight('mk', Date.UTC(2027, 1, 7, 18))).toBe(1)
    expect(ramadanNight('mk', Date.UTC(2027, 1, 8, 12))).toBe(1)
  })
})
