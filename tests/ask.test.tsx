// @vitest-environment jsdom
import { act } from 'react'
import { expect, it, vi } from 'vitest'
import { ask } from '../src/v2/ask'

it('answers yes only to Remove, and takes its panel away', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, matchMedia: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }) })
  document.body.innerHTML = '<div class="v2"></div>'
  for (const [word, yes] of [['Remove', true], ['Cancel', false]] as const) {
    let said: Promise<boolean>
    await act(async () => void (said = ask('Remove it?')))
    const key = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === word)!
    await act(async () => key.click())
    expect(await said!).toBe(yes)
    expect(document.querySelector('[role=dialog]')).toBeNull()
  }
})
