// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { PlayerEngine } from '../src/player/engine'

/**
 * After a phone call, iOS leaves the audio silent but not paused. The AirPods
 * press that follows arrives as "pause"; it must bring the sound back.
 */
function stuckEngine() {
  const e = new PlayerEngine()
  const el = e.el
  let paused = false
  const calls: string[] = []
  Object.defineProperty(el, 'paused', { get: () => paused })
  Object.defineProperty(el, 'readyState', { get: () => 4 })
  el.pause = () => {
    calls.push('pause')
    paused = true
  }
  el.play = () => {
    calls.push('play')
    paused = false
    return Promise.resolve()
  }
  return { e, calls }
}

describe('resuming after a call', () => {
  it('turns a pause press on silent audio into play', async () => {
    vi.spyOn(performance, 'now').mockReturnValue(100_000)
    const { e, calls } = stuckEngine()
    e.pause()
    await Promise.resolve()
    expect(calls).toEqual(['pause', 'play'])
    vi.restoreAllMocks()
  })

  it('makes play real on an element that only believes it is playing', async () => {
    vi.spyOn(performance, 'now').mockReturnValue(100_000)
    const { e, calls } = stuckEngine()
    await e.play()
    expect(calls).toEqual(['pause', 'play'])
    vi.restoreAllMocks()
  })

  it('still pauses audio that is really playing', () => {
    const { e, calls } = stuckEngine()
    vi.spyOn(performance, 'now').mockReturnValue(100_000)
    e.el.dispatchEvent(new Event('timeupdate'))
    Object.defineProperty(e.el, 'currentTime', { configurable: true, get: () => 12 })
    e.el.dispatchEvent(new Event('timeupdate'))
    e.pause()
    expect(calls).toEqual(['pause'])
    vi.restoreAllMocks()
  })
})
