// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Choices, pressRow, rowsOf } from '../src/v2/Choices'
import { ofTheDay } from '../src/v2/screens/Day'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('hands the iPhone every choice as it stands, and does on the page what is pressed there', async () => {
  const sent: string[] = []
  const post = vi.fn((m: unknown) => sent.push(JSON.stringify(m)))
  window.MushafNative = { ready: true, choices: true, postMessage: post as never }
  const picked = vi.fn()
  const closed = vi.fn()
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  await act(async () =>
    root.render(
      <Choices label="Playback" onClose={closed}>
        <h2>Speed</h2>
        <div className="pb-row even" style={{ '--n': 2 } as never} role="group" aria-label="Speed">
          <button aria-pressed={false} onClick={() => picked('slow')}>0.5×</button>
          <button aria-pressed>1×</button>
        </div>
        <div className="pb-range">
          <label>
            <span>From ayah</span>
            <select defaultValue="2" onChange={(e) => picked(e.target.value)}>
              <option>1</option>
              <option>2</option>
            </select>
          </label>
        </div>
      </Choices>,
    ),
  )
  const body = host.firstElementChild as HTMLElement
  expect(body.hidden).toBe(true)
  const rows = rowsOf(body)
  expect(rows[0]).toMatchObject({ kind: 'row', title: 'Speed', across: 2, options: [{ text: '0.5×', on: false }, { text: '1×', on: true }] })
  expect(rows[1]).toMatchObject({ kind: 'list', name: 'From ayah', options: [{ on: false }, { on: true }] })
  expect(sent.join()).toContain('Speed')
  await act(async () => pressRow(body, 0, 0))
  await act(async () => pressRow(body, 1, 0))
  expect(picked.mock.calls.flat()).toEqual(['slow', '1'])
  act(() => void dispatchEvent(new CustomEvent('native-choices')))
  expect(closed).toHaveBeenCalledOnce()
  act(() => root.unmount())
  expect(window.MushafNative.choices).toBe(true)
})

it('opens on Al-Kahf on Friday, and Al-Mulk at night', () => {
  expect(ofTheDay(new Date(2027, 0, 1, 21))).toEqual(['Friday', 18])
  expect(ofTheDay(new Date(2027, 0, 2, 21))).toEqual(['Tonight', 67])
  expect(ofTheDay(new Date(2027, 0, 2, 12))).toEqual(['Read often', 36])
})
