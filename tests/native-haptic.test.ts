import { afterEach, describe, expect, it, vi } from 'vitest'

// A fresh module per test: haptic() keeps its hidden switch between calls.
const load = async () => {
  vi.resetModules()
  return import('../src/native/shell')
}

afterEach(() => {
  delete window.MushafNative
  delete (window as { ontouchstart?: unknown }).ontouchstart
  Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true })
  document.body.innerHTML = ''
})

describe('haptic', () => {
  it('asks the native shell for the Taptic pattern when there is one', async () => {
    const postMessage = vi.fn()
    window.MushafNative = { ready: true, postMessage }
    const { haptic, publishChrome } = await load()
    haptic('success')
    publishChrome(true)
    expect(postMessage.mock.calls.map(([m]) => JSON.parse(m))).toEqual([
      { kind: 'haptic', payload: 'success' },
      { kind: 'chrome', payload: true },
    ])
  })

  it('vibrates where the Vibration API exists (Android)', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    const { haptic } = await load()
    haptic('selection')
    expect(vibrate).toHaveBeenCalledWith(12)
  })

  it('flips one hidden switch on iOS Safari, which has no Vibration API', async () => {
    ;(window as { ontouchstart?: unknown }).ontouchstart = null
    const { haptic } = await load()
    haptic('light')
    haptic('medium')
    const inputs = document.querySelectorAll('input[switch][data-tick]')
    expect(inputs).toHaveLength(1)
    expect((inputs[0] as HTMLInputElement).checked).toBe(false) // two flips
  })

  it('does nothing on a desktop without vibration', async () => {
    const { haptic } = await load()
    haptic('selection')
    expect(document.querySelector('[data-tick]')).toBeNull()
  })
})
