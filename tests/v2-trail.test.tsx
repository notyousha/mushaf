// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { ReadingPage } from '../src/v2/ReadingPage'
import type { Line } from '../src/mushaf/data'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// jsdom has no canvas; the bubble only needs text metrics from it.
HTMLCanvasElement.prototype.getContext = (() => ({
  font: '',
  measureText: () => ({ width: 10, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
})) as unknown as typeof HTMLCanvasElement.prototype.getContext
const page = [{ n: 1, w: [['a', '1:1:1'], ['b', '1:1:2'], ['١', null], ['c', '1:2:1'], ['d', '1:2:2']] }] as unknown as Line[]

async function classes(props: { current: string | null; trail: string | null; marks?: Record<string, 'mistake'> }) {
  const div = document.createElement('div')
  const root = createRoot(div)
  await act(async () => root.render(<ReadingPage page={page} basmala={[]} {...props} />))
  const out = Object.fromEntries([...div.querySelectorAll<HTMLElement>('[data-k]')].map((e) => [e.dataset.k, e.className.replace('rp-word', '').trim()]))
  await act(async () => root.unmount())
  return out
}

describe('reading trail', () => {
  it('colours read words, keeps the current one, greys the rest', async () => {
    expect(await classes({ current: '1:2:1', trail: '1:1:2' })).toEqual({ '1:1:1': 'rp-ahead', '1:1:2': 'rp-read', '1:2:1': 'rp-now', '1:2:2': 'rp-ahead' })
  })
  it('lets a mistake win over the trail', async () => {
    expect((await classes({ current: '1:2:1', trail: '1:1:1', marks: { '1:1:2': 'mistake' } }))['1:1:2']).toBe('rp-mistake')
  })
  it('leaves plain reading untouched', async () => {
    expect(Object.values(await classes({ current: '1:2:1', trail: null }))).toEqual(['', '', '', ''])
  })
})
