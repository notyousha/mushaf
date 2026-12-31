import { expect, it } from 'vitest'
import { lightAt, praying, sunAt } from '../src/v2/above'
import { prayerTimes } from '../src/v2/haramain'

const at = (minute: number, date = '2026-12-30') => Date.parse(`${date}T00:00:00Z`) - 3 * 3600e3 + minute * 60e3

it('knows where the sun stands over Makkah', () => {
  const t = prayerTimes('2026-12-30', 'mk')
  const noon = sunAt(at(t.dhuhr), 21.4225, 39.8262)
  // 90 - 21.4 - 23.2, due south.
  expect(noon.el).toBeCloseTo(45.4, 0)
  expect(Math.abs(noon.az - 180)).toBeLessThan(2)
  const set = sunAt(at(t.maghrib), 21.4225, 39.8262)
  expect(set.el).toBeGreaterThan(-1.6)
  expect(set.el).toBeLessThan(-0.5)
  expect(set.az).toBeGreaterThan(240)
})

it('stands still for the prayer and goes round between them', () => {
  const t = prayerTimes('2026-12-30', 'mk')
  expect(praying(at(t.maghrib + 15))).toBe(1)
  expect(praying(at(t.isha + 60))).toBe(0)
})

it('never turns the page dark in Light nor light in Dark, whatever the hour', () => {
  const bright = ([r, g, b]: number[]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  for (let el = -70; el <= 90; el += 0.5) {
    const [day, night] = [lightAt(el, true).c, lightAt(el, false).c]
    for (const k of ['top', 'ground'] as const) {
      expect(bright(day[k]), `${k} at ${el}`).toBeGreaterThan(0.8)
      expect(bright(night[k]), `${k} at ${el}`).toBeLessThan(0.25)
    }
    expect(bright(day.ink)).toBeLessThan(0.35)
    expect(bright(night.ink)).toBeGreaterThan(0.8)
  }
})
