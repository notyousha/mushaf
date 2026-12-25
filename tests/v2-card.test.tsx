// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Card } from '../src/v2/reader/Card'
import { scriptNow } from '../src/v2/qf'

it('a script or a translation chosen in the reading card is kept, and its view shows', async () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const box = document.body.appendChild(document.createElement('div'))
  const no = vi.fn()
  await act(async () =>
    createRoot(box).render(
      <Card word="" paper="cream" auto={false} setPaper={no} meaning="" colours setColours={no} hifz={false} setHifz={no} closing={false} onClose={no} onGone={no} />,
    ),
  )
  const kept = () => Object.values(localStorage).join(' ')
  const tap = (text: string) =>
    act(async () => [...box.querySelectorAll('button')].find((b) => b.textContent!.includes(text) || b.getAttribute('aria-label') === text)!.click())
  await tap('Reading and Screen')
  await tap('Translation')
  await tap('Le Noble Coran')
  expect(kept()).toContain('"view":"translation"')
  expect(kept()).toContain('"meaning":"fr-hamidullah"')
  await tap('Back')
  await tap('Script')
  await tap('IndoPak')
  expect(scriptNow()).toBe('indopak')
  expect(kept()).toContain('"view":"page"')
})

it('the pill of the views goes first, the page follows, and closing does not lose the choice', async () => {
  vi.useFakeTimers()
  localStorage.clear()
  const box = document.body.appendChild(document.createElement('div'))
  const no = vi.fn()
  const root = createRoot(box)
  await act(async () =>
    root.render(<Card word="" paper="cream" auto={false} setPaper={no} meaning="" colours setColours={no} hifz={false} setHifz={no} closing={false} onClose={no} onGone={no} />),
  )
  const kept = () => Object.values(localStorage).join(' ')
  const tab = (name: string) => [...box.querySelectorAll<HTMLElement>('[role=tab]')].find((b) => b.textContent === name)!
  await act(async () => tab('Words').click())
  expect(tab('Words').getAttribute('aria-selected')).toBe('true')
  expect(kept()).not.toContain('"view":"words"')
  await act(async () => void vi.advanceTimersByTime(400))
  expect(kept()).toContain('"view":"words"')
  expect(tab('Words').getAttribute('aria-selected')).toBe('true')
  await act(async () => tab('Translation').click())
  await act(async () => root.unmount())
  expect(kept()).toContain('"view":"translation"')
  vi.useRealTimers()
})
