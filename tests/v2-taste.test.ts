// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { installTaste } from '../src/v2/taste'

it('plays while held, stops on release, and does not open the page', () => {
  vi.useFakeTimers()
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  document.body.innerHTML = '<a data-taste="https://x.test/1.mp3" href="#/x"><img></a>'
  const img = document.querySelector('img')!
  const fire = (n: string) => img.dispatchEvent(new MouseEvent(n, { bubbles: true, cancelable: true }))
  const off = installTaste()

  fire('pointerdown')
  vi.advanceTimersByTime(100)
  fire('pointerup')
  expect(play).not.toHaveBeenCalled()
  expect(fire('click')).toBe(true) // a tap goes through

  fire('pointerdown')
  vi.advanceTimersByTime(500)
  expect(play).toHaveBeenCalledOnce()
  pause.mockClear()
  fire('pointerup')
  expect(pause).toHaveBeenCalled()
  expect(fire('click')).toBe(false)
  off()
})
