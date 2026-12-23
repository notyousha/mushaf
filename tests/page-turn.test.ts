import { describe, expect, it } from 'vitest'
import { settleTo } from '../src/v2/pageTurn'
import { slid, wasSlid } from '../src/v2/nav'

describe('a page let go of', () => {
  it('goes on when dragged far enough, the next page from the left', () => {
    expect(settleTo(140, 0, 390)).toBe(1)
    expect(settleTo(-140, 0, 390)).toBe(-1)
    expect(settleTo(60, 0.1, 390)).toBe(0)
    // An open mushaf on a monitor: a hand's movement, not a third of the screen.
    expect(settleTo(180, 0, 1560)).toBe(1)
  })
  it('goes on at a flick, and stays when flicked back', () => {
    expect(settleTo(30, 0.8, 390)).toBe(1)
    expect(settleTo(-30, -0.8, 390)).toBe(-1)
    expect(settleTo(200, -0.8, 390)).toBe(0)
  })
  it('spares one change of address its transition, and only one', () => {
    slid()
    expect(wasSlid()).toBe(true)
    expect(wasSlid()).toBe(false)
  })
})
