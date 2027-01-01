import { beforeEach, expect, it, vi } from 'vitest'
import { LAST_AYAH_KEY, LAST_READ_KEY, ayahAfter, goesOn, recitedTo, stoppedAt } from '../src/v2/stopped'

vi.mock('../src/mushaf/data', async (real) => ({ ...(await real<object>()), pageForKey: async (k: string) => (k === '67:6:1' ? 562 : 1) }))
beforeEach(() => localStorage.clear())

it('begins on the ayah after the one they stopped at', async () => {
  expect(await stoppedAt('67:5')).toBe('67:6')
  expect([localStorage.getItem(LAST_AYAH_KEY), localStorage.getItem(LAST_READ_KEY)]).toEqual(['67:6', '562'])
})
it('goes on into the next surah, and from the last to the first', () => {
  expect([ayahAfter('67:30'), ayahAfter('114:6')]).toEqual(['68:1', '1:1'])
})

it('follows the voice, and is at Maryam once al-Kahf has been recited to its end', async () => {
  await recitedTo('18:110:3', 24)
  expect(localStorage.getItem(LAST_AYAH_KEY)).toBe('18:110')
  await recitedTo('18:110:23', 24)
  expect(localStorage.getItem(LAST_AYAH_KEY)).toBe('19:1')
})
it('moves with a recitation heard on from it, and not with another surah', () => {
  expect([goesOn('18:84', '18:84', 0), goesOn('18:90', '18:84', 18), goesOn('19:1', '18:110', 18)]).toEqual([true, true, true])
  expect([goesOn('2:5', '18:84', 18), goesOn('18:90', '18:84', 0), goesOn('18:3', '19:1', 18), goesOn('18:3', null, 0)]).toEqual([false, false, false, false])
})
