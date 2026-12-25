import { expect, it, vi } from 'vitest'
import { playOpening } from '../src/v2/opening'

it('lets the bars in as it begins to lift, once, and not only when it has gone', () => {
  Object.defineProperty(navigator, 'webdriver', { value: false, configurable: true })
  sessionStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  const done = vi.fn()
  addEventListener('opening-done', done)
  playOpening()
  const veil = document.querySelector('.op')!
  expect(veil).toBeTruthy()
  // Its own parts begin to move long before.
  const part = veil.appendChild(document.createElement('i'))
  part.dispatchEvent(new Event('animationstart', { bubbles: true }))
  expect(done).not.toHaveBeenCalled()
  veil.dispatchEvent(new Event('animationstart'))
  expect(done).toHaveBeenCalledTimes(1)
  expect(document.querySelector('.op:not(.going)')).toBeNull()
  veil.dispatchEvent(new Event('animationend'))
  expect(done).toHaveBeenCalledTimes(1)
  expect(document.querySelector('.op')).toBeNull()
})
