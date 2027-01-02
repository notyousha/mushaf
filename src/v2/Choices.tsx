import { useEffect, useRef, useState, type ReactNode } from 'react'
import { nativeChoices, type ChoiceRow } from '../native/shell'
import { Sheet } from './Sheet'
import { t } from './words'

/** The rows of a settings sheet, as they stand on the page: its groups of buttons, its lists and its switches. */
export function rowsOf(body: HTMLElement): ChoiceRow[] {
  const rows: ChoiceRow[] = []
  let title = ''
  const words = (e: Element | null) => e?.textContent?.trim() ?? ''
  for (const el of body.children as Iterable<HTMLElement>) {
    if (el.matches('h2')) title = words(el)
    else if (el.matches('.pb-row')) {
      const options = [...el.querySelectorAll('button')].map((b) => ({ text: words(b), label: b.getAttribute('aria-label') ?? words(b), on: b.getAttribute('aria-pressed') === 'true' }))
      rows.push({ kind: 'row', title, name: el.getAttribute('aria-label') ?? title, across: Number(el.style.getPropertyValue('--n')) || options.length, options })
      title = ''
    } else if (el.matches('.pb-range'))
      for (const l of el.querySelectorAll('label')) rows.push({ kind: 'list', title: '', name: words(l.querySelector('span')), across: 1, options: [...l.querySelectorAll('option')].map((o) => ({ text: words(o), label: words(o), on: o.selected })) })
    else if (el.matches('.pb-line')) rows.push({ kind: 'switch', title: '', name: words(el.querySelector('b')), sub: words(el.querySelector('small')), across: 1, options: [{ text: '', label: '', on: !!el.querySelector('input')?.checked }] })
  }
  return rows
}

/** A press on the iPhone's sheet, done on the page's own control. */
export function pressRow(body: HTMLElement, row: number, i: number) {
  const el = [...body.querySelectorAll<HTMLElement>('.pb-row, .pb-range select, .pb-line input')][row]
  if (el instanceof HTMLSelectElement) {
    el.selectedIndex = i
    el.dispatchEvent(new Event('change', { bubbles: true }))
  } else if (el instanceof HTMLInputElement) el.click()
  else el?.querySelectorAll('button')[i]?.click()
}

/**
 * Settings to choose from. On the iPhone they stand in Apple's own sheet, every choice in Liquid Glass: a page cannot draw
 * that, so its own controls stay here unseen, and do the work. Elsewhere, the app's sheet.
 */
export function Choices({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null)
  const [native] = useState(() => nativeChoices.there())
  const shut = useRef(onClose)
  shut.current = onClose
  useEffect(() => {
    const el = body.current
    if (!native || !el) return
    let last = ''
    const tell = () => {
      const now = { title: label, done: t('Done'), rows: rowsOf(el) }
      const key = JSON.stringify(now)
      if (key !== last) nativeChoices.show(now)
      last = key
    }
    tell()
    // Chosen, a list's own value is no change of the page: it is read again after every press.
    const end = nativeChoices.answer((row, i) => (pressRow(el, row, i), setTimeout(tell)))
    const seen = new MutationObserver(tell)
    seen.observe(el, { subtree: true, childList: true, attributes: true, characterData: true })
    const close = () => shut.current()
    addEventListener('native-choices', close)
    return () => {
      seen.disconnect()
      removeEventListener('native-choices', close)
      end()
      nativeChoices.show(null)
    }
  }, [native, label])
  if (!native)
    return (
      <Sheet label={label} onClose={onClose}>
        {children}
      </Sheet>
    )
  return (
    <div ref={body} hidden>
      {children}
    </div>
  )
}
