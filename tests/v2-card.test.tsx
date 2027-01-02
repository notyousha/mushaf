// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Card } from '../src/v2/reader/Card'
import { scriptNow } from '../src/v2/qf'
import { keptLooks } from '../src/v2/looks'
import { readerNow, setReader } from '../src/v2/readerPrefs'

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
  await act(async () => [...box.querySelectorAll<HTMLElement>('.rc-row')].find((b) => b.textContent!.startsWith('Translation') && b.tagName === 'BUTTON')!.click())
  await tap('التفسير الميسر')
  expect(kept()).toContain('"meaning":"ar-muyassar"')
  await tap('Back')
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
  await press('Urdu')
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
  await act(async () => [...box.querySelectorAll<HTMLElement>('.rc-row')].find((b) => b.textContent!.includes('More settings'))!.click())
  await tap('Colours')
  await act(async () => box.querySelector<HTMLElement>('[aria-label="Recording button colour"] [aria-label="Night blue"]')!.click())
  expect(kept().silk).toBe('night')
  expect(document.documentElement.dataset.silk).toBe('night')
  expect(document.documentElement.dataset.gap).toBe('wide')
})

it('a look is put on with one tap, and the reader can keep and remove their own', async () => {
  localStorage.clear()
  const box = document.body.appendChild(document.createElement('div'))
  const no = vi.fn()
  const paper = vi.fn()
  const hifz = vi.fn()
  await act(async () =>
    createRoot(box).render(<Card word="" paper="cream" auto={false} setPaper={paper} meaning="" colours setColours={no} hifz={false} setHifz={hifz} closing={false} onClose={no} onGone={no} />),
  )
  const tile = (name: string) => [...box.querySelectorAll<HTMLElement>('.rc-tile > button')].find((b) => b.textContent === name)
  await act(async () => tile('Large')!.click())
  expect(readerNow()).toMatchObject({ view: 'verses', verseSize: 40 })
  expect(tile('Large')!.getAttribute('aria-checked')).toBe('true')
  await act(async () => tile('Night')!.click())
  expect(paper).toHaveBeenCalledWith('black')
  expect(readerNow()).toMatchObject({ view: 'page', ink: 'warm' })
  await act(async () => tile('Memorising')!.click())
  expect(hifz).toHaveBeenCalledWith(true)
  // Cream with warm ink is none of ours: it can be kept, worn and taken away.
  await act(async () => tile('Keep this')!.click())
  expect(keptLooks()).toMatchObject([{ paper: 'cream', ink: 'warm', view: 'page' }])
  expect(tile('Keep this')).toBeUndefined()
  expect(tile('Mine')!.getAttribute('aria-checked')).toBe('true')
  await act(async () => box.querySelector<HTMLElement>('[aria-label="Remove this look"]')!.click())
  expect(keptLooks()).toEqual([])
})

it('each tab has only its own settings, and its own sizes', async () => {
  localStorage.clear()
  const box = document.body.appendChild(document.createElement('div'))
  const no = vi.fn()
  await act(async () => setReader({ view: 'page', verseSize: 34, meaningSize: 17, sizes: {} }))
  await act(async () => createRoot(box).render(<Card word="" paper="cream" auto={false} setPaper={no} meaning="en-sahih" colours setColours={no} hifz={false} setHifz={no} closing={false} onClose={no} onGone={no} />))
  const open = () => box.querySelector('.rc-pane[data-on]')!
  await act(async () => setReader({ view: 'translation' }))
  expect(open().textContent).toContain('Line spacing')
  expect(open().querySelector('.rc-looks, .rc-papers, #rc-hifz')).toBeNull()
  await act(async () => setReader({ verseSize: 48, meaningSize: 28 }))
  await act(async () => setReader({ view: 'words' }))
  expect(open().textContent).not.toContain('Line spacing')
  expect(open().textContent).toContain('Show meaning')
  await act(async () => setReader({ verseSize: 26 }))
  await act(async () => setReader({ view: 'translation' }))
  expect(readerNow()).toMatchObject({ verseSize: 48, meaningSize: 28 })
  await act(async () => setReader({ view: 'words' }))
  expect(readerNow().verseSize).toBe(26)
  await act(async () => setReader({ view: 'verses' }))
  expect(readerNow()).toMatchObject({ verseSize: 34, meaningSize: 17 })
})
