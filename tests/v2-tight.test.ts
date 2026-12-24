import { expect, it } from 'vitest'
import { tightAfter } from '../src/v2/tight'

it('draws the bar in on the way down, opens it on the way up and at the top', () => {
  expect(tightAfter(false, 100, 140)).toBe(false)
  expect(tightAfter(false, 100, 160)).toBe(true)
  expect(tightAfter(true, 900, 870)).toBe(true)
  expect(tightAfter(true, 900, 840)).toBe(false)
  expect(tightAfter(true, 60, 10)).toBe(false)
})
