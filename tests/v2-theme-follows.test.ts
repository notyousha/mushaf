// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'

it('Automatic follows the phone while the app is open, and a choice does not', async () => {
  let dark = false
  const told: (() => void)[] = []
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() {
      return q.includes('dark') ? dark : q.includes('reduce')
    },
    addEventListener: (_: string, f: () => void) => q.includes('dark') && told.push(f),
    removeEventListener() {},
  }))
  const { setThemePref } = await import('../src/v2/theme')
  const turn = (to: boolean) => ((dark = to), told.forEach((f) => f()))
  const shown = () => document.documentElement.dataset.v2Theme
  expect(shown()).toBe('light')
  turn(true)
  expect(shown()).toBe('dark')
  setThemePref('light')
  turn(false)
  turn(true)
  expect(shown()).toBe('light')
  setThemePref('auto')
  expect(shown()).toBe('dark')
})
