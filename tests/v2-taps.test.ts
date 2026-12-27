// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installTaps } from '../src/v2/feel'

let off = () => {}
let clicks = 0
let b: HTMLButtonElement
const send = (type: string, x = 10, y = 10) =>
  b.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { isPrimary: true, pointerType: 'touch' }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  Object.assign(window, { MushafNative: { ready: true } })
  document.body.innerHTML = '<button>Close</button>'
  b = document.querySelector('button')!
  clicks = 0
  b.addEventListener('click', () => clicks++)
  off = installTaps()
})
afterEach(() => {
  off()
  vi.useRealTimers()
})

it('clicks for a tap whose click never came, once', () => {
  send('pointerdown')
  send('pointerup')
  expect(clicks).toBe(0)
  vi.advanceTimersByTime(1000)
  expect(clicks).toBe(1)
})

it('does not click for a finger that stops a running page', () => {
  dispatchEvent(new Event('scroll'))
  send('pointerdown')
  send('pointerup')
  vi.advanceTimersByTime(1000)
  expect(clicks).toBe(0)
})

it('does not click for a swipe, a cancelled touch, or a button that has gone', () => {
  send('pointerdown')
  send('pointerup', 40)
  send('pointerdown')
  send('pointercancel')
  send('pointerup')
  send('pointerdown')
  send('pointerup')
  b.remove()
  vi.advanceTimersByTime(1000)
  expect(clicks).toBe(0)
})
