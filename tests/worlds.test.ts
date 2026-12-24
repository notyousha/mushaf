import { describe, expect, it } from 'vitest'
import { placeBuilt } from '../src/v2/worlds'

describe('the scenes', () => {
  it('are built once, so coming back to Home costs nothing', () => {
    const first = placeBuilt('mk', 0.5, false)
    expect(placeBuilt('mk', 0.5, false)).toBe(first)
    expect(placeBuilt('md', 0.5, false).count).toBe(first.count)
    expect(placeBuilt('mz', 0.5, false).count).toBe(first.count)
  })
  it('have a sky that follows the surahs finished', () => {
    const none = placeBuilt('sk', 0.5, false, new Set())
    expect(placeBuilt('sk', 0.5, false, new Set([1, 2]))).not.toBe(none)
  })
})
