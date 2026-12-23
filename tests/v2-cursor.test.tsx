// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { Cursor, type Box } from '../src/v2/Cursor'
import { Verses, type VerseAyah } from '../src/v2/Verses'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('glides along a line and cross-fades to another', async () => {
  const div = document.createElement('div')
  const root = createRoot(div)
  const put = (at: Box | null) => act(async () => root.render(<Cursor at={at} />))
  const live = () => div.querySelector('.bubble:not(.gone)')
  await put({ x: 200, y: 10, w: 60, h: 40 })
  const first = live()
  await put({ x: 120, y: 12, w: 50, h: 40 })
  expect(live()).toBe(first)
  expect(div.querySelector('.gone')).toBeNull()
  await put({ x: 200, y: 80, w: 60, h: 40 })
  expect(live()).not.toBe(first)
  expect(div.querySelector<HTMLElement>('.gone')!.style.transform).toBe('translate(120px, 12px)')
  await put(null)
  expect(live()).toBeNull()
  await act(async () => root.unmount())
})

it('tints read words across ayahs, and never one still hidden', async () => {
  const ayahs: VerseAyah[] = [
    { s: 1, a: 1, w: [['a', '1:1:1'], ['b', '1:1:2']] },
    { s: 1, a: 2, w: [['c', '1:2:1'], ['d', '1:2:2'], ['e', '1:2:3']] },
  ]
  const div = document.createElement('div')
  const root = createRoot(div)
  await act(async () => root.render(<Verses ayahs={ayahs} size={30} current="1:2:1" trail="1:1:2" shown={new Set(['1:1:2', '1:2:1', '1:2:2'])} />))
  const of = (k: string) => div.querySelector(`[data-k="${k}"]`)!.className
  expect(of('1:1:2')).toContain('rp-read')
  expect(of('1:2:1')).toContain('rp-now')
  expect(of('1:2:2')).toContain('rp-ahead')
  for (const k of ['1:1:1', '1:2:3']) expect(of(k)).toBe('rp-word rp-hidden')
  expect(div.querySelectorAll('.bubble')).toHaveLength(1)
  await act(async () => root.unmount())
})
