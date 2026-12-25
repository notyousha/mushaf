import { expect, it, vi } from 'vitest'
import { PlayerEngine } from '../src/player/engine'

it('a lock-screen drag goes to the exact place, never through fastSeek', () => {
  const e = new PlayerEngine()
  const fast = vi.fn()
  const el = Object.assign(e.el, { fastSeek: fast })
  let at = 0
  Object.defineProperty(el, 'currentTime', { configurable: true, get: () => at, set: (t: number) => (at = t) })
  e.seek(90)
  expect(at).toBe(90)
  expect(fast).not.toHaveBeenCalled()
})
