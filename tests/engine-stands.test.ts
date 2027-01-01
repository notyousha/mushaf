// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PlayerEngine } from '../src/player/engine'

/** A surah that says it plays and never moves is set going again; one that has sounded (a phone call holds it) is not. */
let at = 0
let set: number[] = []
beforeEach(() => {
  vi.useFakeTimers()
  ;[at, set] = [0, []]
  const is = (name: string, get: () => unknown, put?: (x: number) => void) => Object.defineProperty(HTMLMediaElement.prototype, name, { configurable: true, get, set: put })
  is('paused', () => false)
  is('ended', () => false)
  is('seeking', () => false)
  is('readyState', () => 4)
  is('currentTime', () => at, (x) => void set.push(x))
  new PlayerEngine()
})
afterEach(() => void vi.useRealTimers())

it('sets going a surah that stands still from the start, three times at most', () => {
  vi.advanceTimersByTime(60000)
  expect(set).toEqual([0, 0, 0])
})

it('leaves alone one that has sounded and is then held still, as by a phone call', () => {
  vi.advanceTimersByTime(1500)
  at = 1.4
  vi.advanceTimersByTime(60000)
  expect(set).toEqual([])
})
