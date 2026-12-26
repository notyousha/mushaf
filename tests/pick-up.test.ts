// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { PlayerEngine } from '../src/player/engine'

/** A file of `length` seconds that says it is over at `at`, as WebKit does: the length becomes the moment it reached. */
function ended(length: number, at: number) {
  const e = new PlayerEngine()
  let [duration, time] = [length, 0]
  Object.defineProperty(e.el, 'duration', { get: () => duration })
  Object.defineProperty(e.el, 'currentTime', { get: () => time, set: (t: number) => (time = t) })
  e.el.play = vi.fn(() => Promise.resolve())
  e.el.load = vi.fn(() => {
    e.el.dispatchEvent(new Event('emptied'))
    ;[duration, time] = [length, 0]
    e.el.dispatchEvent(new Event('durationchange'))
    e.el.dispatchEvent(new Event('loadedmetadata'))
  })
  const end = () => {
    ;[duration, time] = [at, at]
    e.el.dispatchEvent(new Event('durationchange'))
    return e.pickUp()
  }
  e.el.dispatchEvent(new Event('durationchange'))
  return { e, end }
}

it('goes on with the same surah when the stream broke off in the middle', () => {
  const { e, end } = ended(5900, 3269)
  expect(end()).toBe(true)
  expect(e.el.currentTime).toBe(3269)
  expect(e.el.play).toHaveBeenCalledOnce()
})

it('lets a surah that really ended end', () => {
  expect(ended(5900, 5899).end()).toBe(false)
})

it('asks once: a file that is over at the same place again is over', () => {
  const { end } = ended(5900, 3269)
  expect([end(), end()]).toEqual([true, false])
})
