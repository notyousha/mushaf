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
