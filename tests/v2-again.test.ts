// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { only, setAgain, setTurn, useAgain } from '../src/v2/again'
import { quiet, setPlayTime } from '../src/v2/playTime'
import { renderToString } from 'react-dom/server'
import { createElement } from 'react'

const verses: [number, number[]][] = [[1, [0]], [2, [2000]], [3, [5000]], [4, [9000]]]
let ms = 0
let muted = false
let hour = 0
const went: number[] = []
const from = { key: 'afasy:112', verses, clock: () => ms / 1000, seek: (s: number) => void (went.push(s), (ms = s * 1000)) }
/** The recording goes on for so long, a twentieth of a second at a time. */
const play = (t: number) => {
  for (let i = 0; i < t / 50; i++) {
    ms += 50
    vi.advanceTimersByTime(50)
  }
}
const state = () => {
  let x: ReturnType<typeof useAgain> = null
  renderToString(createElement(() => ((x = useAgain()), null)))
  return x as ReturnType<typeof useAgain>
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(++hour * 3_600_000)
  localStorage.clear()
  quiet.mute = (on) => void (muted = on)
  setPlayTime(0, 12)
  went.length = 0
  ms = 2500
})
afterEach(() => {
  setAgain(null)
  vi.useRealTimers()
})
// The server's snapshot is not given: read through the client's.
vi.mock('react', async (real) => {
  const r = await real<typeof import('react')>()
  return { ...r, useSyncExternalStore: (_: unknown, get: () => unknown) => get() }
})

it('goes over an ayah as many times as asked, with nothing of the player on the screen, and then reads on', () => {
  setAgain({ from: 2, to: 2, times: 3, done: 0 }, from)
  play(2500)
  expect(went).toEqual([2.02])
  expect(state()?.done).toBe(1)
  play(3000)
  expect(went).toHaveLength(2)
  play(3000)
  expect(state()).toBeNull()
  expect(went).toHaveLength(2)
  expect(ms).toBeGreaterThan(4900)
})

it("gives the reader a turn as long as the reciter's, in silence, and counts the two as one", () => {
  setTurn(true)
  setAgain({ from: 2, to: 2, times: 2, done: 0 }, from)
  play(2500)
  expect([muted, state()?.mine, state()?.done]).toEqual([true, true, 0])
  play(2700)
  expect(muted).toBe(true)
  play(400)
  expect([muted, state()?.mine, state()?.done]).toEqual([false, false, 1])
  play(3000)
  expect(muted).toBe(true)
  play(3000)
  expect([muted, state()]).toEqual([false, null])
})

it('is over, and heard again, as soon as the reader goes elsewhere or another recording plays', () => {
  setTurn(true)
  setAgain({ from: 2, to: 2, times: 0, done: 0 }, from)
  play(2500)
  expect(muted).toBe(true)
  play(1000)
  // Stopped for a while, and then sent on.
  vi.advanceTimersByTime(5000)
  ms = 9500
  vi.advanceTimersByTime(50)
  expect([muted, state()]).toEqual([false, null])
  setAgain({ from: 3, to: 4, times: 0, done: 0 }, from)
  only('afasy:112')
  expect(state()).not.toBeNull()
  only('afasy:113')
  expect([muted, state()]).toEqual([false, null])
})

it('goes back all the same when the phone looked late: busy, or its screen off', () => {
  setTurn(true)
  setAgain({ from: 2, to: 2, times: 0, done: 0 }, from)
  play(1000)
  for (const mine of [true, false, true]) {
    ms += 8000
    vi.setSystemTime(Date.now() + 8000)
    vi.advanceTimersByTime(50)
    expect([state()?.mine, muted, ms]).toEqual([mine, mine, 2020])
  }
})

it('begins at its first ayah when asked for from elsewhere, and goes back from the last ayah before the file ends', () => {
  setAgain({ from: 3, to: 4, times: 2, done: 0 }, from)
  expect(went).toEqual([5.02])
  play(6800)
  expect(went).toEqual([5.02, 5.02])
  expect(ms).toBeLessThan(6000)
})
