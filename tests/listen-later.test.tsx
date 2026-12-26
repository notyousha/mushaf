// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { WhoLed } from '../src/v2/screens/WhoLed'
import { yearRows } from '../src/catalog/mosques'

it('makes the table of who led only once it is opened', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, matchMedia: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) })
  const box = document.body.appendChild(document.createElement('div'))
  const year = yearRows('makkah')[0].year
  const person = { id: 'x', nameEn: 'X', seasons: [{ place: 'makkah', year }], studio: [] } as never
  await act(async () => createRoot(box).render(<WhoLed place="makkah" people={[person]} has={() => true} />))
  const d = box.querySelector('details')!
  expect(box.querySelector('table')).toBeNull()
  await act(async () => {
    d.open = true
    d.dispatchEvent(new Event('toggle'))
  })
  expect(box.querySelectorAll('tr')).toHaveLength(1)
})
