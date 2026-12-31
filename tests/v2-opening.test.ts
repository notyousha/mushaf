import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const at = { x: 201, y: 262, k: 1, h: 874 }
const done = vi.fn()
const root = document.documentElement

/** A launch on Home, with the bars listening for their moment. */
async function launch() {
  vi.resetModules()
  const opening = await import('../src/v2/opening')
  opening.playOpening()
  return opening
}
beforeEach(() => {
  vi.useFakeTimers()
  Object.defineProperty(navigator, 'webdriver', { value: false, configurable: true })
  Element.prototype.animate = vi.fn() as never
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  sessionStorage.clear()
  location.hash = ''
  done.mockClear()
  addEventListener('opening-done', done)
})
afterEach(() => {
  removeEventListener('opening-done', done)
  vi.useRealTimers()
})

it('lets the bars in as it begins to lift, once, and not only when it has gone', async () => {
  const { takeOpening } = await launch()
  const opening = takeOpening(document.createElement('canvas'))!
  await vi.advanceTimersByTimeAsync(1000)
  for (let t = 0; t < 1; t += 0.05) opening.step(0.05, at)
  expect(done).not.toHaveBeenCalled()
  for (let t = 0; t < 0.4; t += 0.05) expect(opening.step(0.05, at)).toBeTruthy()
  expect(done).toHaveBeenCalledTimes(1)
  expect(document.querySelector('.op')).toBeTruthy()
  for (let t = 0; t < 1; t += 0.05) opening.step(0.05, at)
  expect(done).toHaveBeenCalledTimes(1)
  expect(document.querySelector('.op, .op-mark')).toBeNull()
  expect(root.dataset.opening).toBeUndefined()
})

it('is ended by a touch, whose click opens nothing', async () => {
  const { takeOpening } = await launch()
  const opening = takeOpening(document.createElement('canvas'))!
  const under = document.body.appendChild(document.createElement('button'))
  const pressed = vi.fn()
  under.addEventListener('click', pressed)
  under.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  under.click()
  expect(pressed).not.toHaveBeenCalled()
  expect(opening.step(0.05, at)).toBeNull()
  expect(done).toHaveBeenCalledTimes(1)
  expect(document.querySelector('.op')).toBeNull()
  under.click()
  expect(pressed).toHaveBeenCalledTimes(1)
})

it('is not played after a touch that came while the app loaded', async () => {
  const { takeOpening } = await launch()
  dispatchEvent(new Event('pointerdown'))
  expect(takeOpening(document.createElement('canvas'))).toBeNull()
  expect(done).toHaveBeenCalledTimes(1)
  expect(document.querySelector('.op')).toBeNull()
})

it('never stays over the app where Home does not come', async () => {
  await launch()
  await vi.advanceTimersByTimeAsync(5000)
  expect(done).toHaveBeenCalledTimes(1)
  expect(document.querySelector('.op, .op-mark')).toBeNull()
  expect(root.dataset.opening).toBeUndefined()
})
