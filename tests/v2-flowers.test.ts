import { expect, it } from 'vitest'
import { reached, roseOf } from '../src/v2/rose'

it('fills the flower by what was heard: none, half, all', () => {
  const rose = roseOf([10, 10, 10, 10])
  expect(reached(rose, 0)).toEqual([0, 0])
  expect(reached(rose, 1)[0]).toBe(4)
  const [at, part] = reached(rose, 0.625)
  expect(at).toBe(2)
  expect(part).toBeCloseTo(0.5)
})
