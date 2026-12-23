// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { Cursor, heardBy, stagesFrom, type Box } from '../src/v2/Cursor'
import { Verses, type VerseAyah } from '../src/v2/Verses'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// jsdom has no canvas.
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext

it('glides on to the next line, and cross-fades to somewhere far off', async () => {
  const div = document.createElement('div')
  const root = createRoot(div)
  const put = (at: Box | null) => act(async () => root.render(<Cursor at={at} />))
  const live = () => div.querySelector('.bubble:not(.gone)')
  await put({ x: 200, y: 10, w: 60, h: 40 })
  const first = live()
  await put({ x: 120, y: 12, w: 50, h: 40 })
  await put({ x: 220, y: 300, w: 50, h: 40 })
  expect(live()).toBe(first)
  expect(div.querySelector('.gone')).toBeNull()
  await put({ x: 200, y: 1200, w: 60, h: 40 })
  expect(live()).not.toBe(first)
  expect(div.querySelector<HTMLElement>('.gone')!.style.transform).toBe('translate(220px, 300px)')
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

it('tells the pages either side of the one being read what is behind and what is to come', () => {
  const now = '42:23:16'
  expect(heardBy('42:16:1', '42:22:9', now)).toBe('42:999:0')
  expect(heardBy('42:32:1', '42:44:9', now)).toBe('42:0:0')
  expect(heardBy('42:23:1', '42:31:9', now)).toBe(now)
  expect(stagesFrom(null, '42:999:0')('42:22:9')).toBe('read')
  expect(stagesFrom(null, '42:0:0')('42:32:1')).toBe('ahead')
  expect([...'123'].map((w) => stagesFrom(null, '42:23:2')(`42:23:${w}`))).toEqual(['read', 'now', 'ahead'])
  expect(stagesFrom(null, null)('42:23:1')).toBeNull()
})
