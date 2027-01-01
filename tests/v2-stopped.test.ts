import { beforeEach, expect, it, vi } from 'vitest'
import { LAST_AYAH_KEY, LAST_READ_KEY, ayahAfter, stoppedAt } from '../src/v2/stopped'

vi.mock('../src/mushaf/data', async (real) => ({ ...(await real<object>()), pageForKey: async (k: string) => (k === '67:6:1' ? 562 : 1) }))
beforeEach(() => localStorage.clear())

it('begins on the ayah after the one they stopped at', async () => {
  expect(await stoppedAt('67:5')).toBe('67:6')
  expect([localStorage.getItem(LAST_AYAH_KEY), localStorage.getItem(LAST_READ_KEY)]).toEqual(['67:6', '562'])
})
it('goes on into the next surah, and from the last to the first', () => {
  expect([ayahAfter('67:30'), ayahAfter('114:6')]).toEqual(['68:1', '1:1'])
})
