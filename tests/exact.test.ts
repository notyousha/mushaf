import { afterEach, describe, expect, it, vi } from 'vitest'
import { exactClock, fits, readTable } from '../src/player/exact'
// @ts-expect-error plain JavaScript, shared with the Worker
import { answerFrom, rangeFrom } from '../worker/src/from.js'

const table = () => {
  const b = new ArrayBuffer(12 + 6)
  new Uint32Array(b, 0, 3).set([500, 40, 48000])
  new Uint16Array(b, 12).set([1000, 3000, 2000])
  return { ...readTable(b), open: 'https://x.test/b/1.mp3' }
}

describe('seeking in a recording of varying bitrate', () => {
  afterEach(() => void vi.useRealTimers())
  it('reads the table', () => {
    const t = table()
    expect([...t.at]).toEqual([500, 1500, 4500, 6500])
    expect(t.step).toBeCloseTo(0.24)
    expect(t.total).toBeCloseTo(0.96)
  })
  it('opens the recording at the frame, and still tells the time of the whole', () => {
    const el = document.createElement('audio')
    const c = exactClock(el)
    const heard: string[] = []
    for (const e of ['pause', 'seeked']) el.addEventListener(e, () => heard.push(e))
    c.use(table(), 'https://x.test/b/1.mp3')
    el.currentTime = 0.5
    expect(el.src).toBe('https://x.test/b/1.mp3?from=4500')
    expect(el.currentTime).toBeCloseTo(0.48)
    expect(el.duration).toBeCloseTo(0.96)
    el.dispatchEvent(new Event('pause'))
    el.dispatchEvent(new Event('loadedmetadata'))
    el.dispatchEvent(new Event('pause'))
    expect(heard).toEqual(['seeked', 'pause'])
    c.clear()
    expect(el.duration).toBeNaN()
  })
  it('asks once more after a dragging finger, for where it ended', () => {
    vi.useFakeTimers()
    const el = document.createElement('audio')
    exactClock(el).use(table(), 'https://x.test/b/1.mp3')
    vi.advanceTimersByTime(1000)
    for (const t of [0.1, 0.3, 0.8]) el.currentTime = t
    expect(el.src).toMatch(/from=500$/)
    expect(el.currentTime).toBe(0.8)
    vi.advanceTimersByTime(300)
    expect(el.src).toMatch(/from=6500$/)
  })
  it('shifts ranges both ways', () => {
    expect(rangeFrom(100, null)).toBe('bytes=100-')
    expect(rangeFrom(100, 'bytes=0-1')).toBe('bytes=100-101')
    expect(rangeFrom(100, 'bytes=50-')).toBe('bytes=150-')
    expect(rangeFrom(100, 'bytes=-10')).toBe('bytes=-10')
    expect(answerFrom(100, 'bytes 150-199/1000')).toBe('bytes 50-99/900')
    expect(answerFrom(100, null)).toBeNull()
  })
})

it('takes a table only for a file that ends where it does', () => {
  const end = table().at.at(-1)!
  expect(fits(table(), end + 3000)).toBe(true)
  expect(fits(table(), end + 150_000)).toBe(false)
  expect(fits(table(), end - 1)).toBe(false)
  expect(fits(table(), NaN)).toBe(false)
})
