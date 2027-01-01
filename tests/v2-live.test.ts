// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { beforeEach, expect, it, vi } from 'vitest'
import { loan } from '../src/player/mediaSession'
import { hushLive, liveUrls, playLive, toggleLive } from '../src/v2/live'
import { quiet } from '../src/v2/playTime'

const made: HTMLAudioElement[] = []
const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async function (this: HTMLAudioElement) {
  if (!made.includes(this)) made.push(this)
})
vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
beforeEach(() => (hushLive(), play.mockClear()))

it('plays the sound of the channel in an audio element, and pauses the recitation first', () => {
  const pause = vi.fn()
  quiet.now = pause
  toggleLive('mk')
  expect(pause).toHaveBeenCalledOnce()
  expect(made[0].tagName).toBe('AUDIO')
  expect(made[0].src).toBe(liveUrls('mk')[0])
  toggleLive('md')
  expect(made[0].src).toBe(liveUrls('md')[0])
  expect(made).toHaveLength(1)
})

it('lets the broadcast go when tapped again, and the lock screen when something else sounds', () => {
  playLive('mk')
  expect(loan.current).not.toBeNull()
  toggleLive('mk')
  expect(made[0].hasAttribute('src')).toBe(false)
  loan.current!.play()
  expect(made[0].src).toBe(liveUrls('mk')[0])
  hushLive()
  expect(made[0].hasAttribute('src')).toBe(false)
  expect(loan.current).toBeNull()
})

it('tries the other address once, then stops', () => {
  playLive('md')
  made[0].dispatchEvent(new Event('error'))
  expect(made[0].src).toBe(liveUrls('md')[1])
  made[0].dispatchEvent(new Event('error'))
  expect(made[0].hasAttribute('src')).toBe(false)
  expect(play).toHaveBeenCalledTimes(2)
})

it('may reach the channels under the policy of the page', () => {
  const media = /media-src ([^;]+);/.exec(readFileSync('index.html', 'utf8'))![1]
  for (const c of ['mk', 'md'] as const) for (const u of liveUrls(c)) expect(media).toContain(new URL(u).origin)
})
