// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Card } from '../src/v2/reader/Card'
import { scriptNow } from '../src/v2/qf'

it('a script or a translation chosen in the reading card is kept', async () => {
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
  expect(box.textContent).not.toContain('Le Noble Coran')
  await tap('التفسير الميسر')
  expect(kept()).toContain('"meaning":"ar-muyassar"')
  await tap('Arabic font')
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

it('sizes, line spacing and the meanings chosen in the card are kept and reach the page', async () => {
  localStorage.clear()
  const box = document.body.appendChild(document.createElement('div'))
  const no = vi.fn()
  await act(async () =>
    createRoot(box).render(<Card word="" paper="cream" auto={false} setPaper={no} meaning="en-sahih" colours setColours={no} hifz={false} setHifz={no} closing={false} onClose={no} onGone={no} />),
  )
  const kept = () => JSON.parse(Object.values(localStorage).find((v) => v.includes('meaningSize'))!)
  const slide = box.querySelector<HTMLInputElement>('input[aria-label="Meaning size"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(slide, '3')
    slide.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(kept().meaningSize).toBe(28)
  const press = (name: string) => act(async () => [...box.querySelectorAll('button')].find((b) => b.textContent!.startsWith(name))!.click())
  await press('Show meaning')
  await press('اردو')
  expect(kept()).toMatchObject({ gloss: true, glossLang: 'ur' })
  await press('Off')
  expect(kept().gloss).toBe(false)
  expect(document.documentElement.hasAttribute('data-no-gloss')).toBe(true)
  await act(async () => box.querySelector<HTMLElement>('[aria-label="Back"]')!.click())
  await act(async () => [...box.querySelectorAll<HTMLElement>('.rc-row')].find((b) => b.textContent!.includes('Line spacing'))!.click())
  await act(async () => [...box.querySelectorAll<HTMLElement>('[role=radio]')].find((b) => b.textContent === 'Wide')!.click())
  expect(kept().gap).toBe('wide')
  const tap = (name: string) => act(async () => [...box.querySelectorAll<HTMLElement>('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent!).startsWith(name))!.click())
  await tap('Back')
  // The papers lie on the card itself, one tap each.
  expect(box.querySelectorAll('.rc-papers button').length).toBeGreaterThan(3)
  await tap('Colours')
  await act(async () => box.querySelector<HTMLElement>('[aria-label="Recording button colour"] [aria-label="Night blue"]')!.click())
  expect(kept().silk).toBe('night')
  expect(document.documentElement.dataset.silk).toBe('night')
  expect(document.documentElement.dataset.gap).toBe('wide')
})
