// @vitest-environment jsdom
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { expect, it } from 'vitest'
import { Back, Beta } from '../src/v2/screens/common'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('the small heading says all of the large one: a name in parts, without the badge or the name that is hidden', async () => {
  const box = document.body.appendChild(document.createElement('div'))
  const say = async (title: React.ReactNode) => {
    const root = createRoot(box)
    await act(async () => root.render(<div className="sh-main"><Back /><h1>{title}</h1></div>))
    Object.defineProperty(window, 'scrollY', { value: 300, configurable: true })
    await act(async () => void dispatchEvent(new Event('scroll')))
    const said = box.querySelector('.bk-title')!.textContent
    await act(async () => root.unmount())
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    return said
  }
  expect(await say(<>Ramadan {2019}</>)).toBe('Ramadan 2019')
  expect(await say(<>The Imams of <span><span>Makkah</span><span aria-hidden>Madinah</span></span></>)).toBe('The Imams of Makkah')
  expect(await say(<>Exam <Beta /></>)).toBe('Exam')
})

it('the iPhone app never calls itself a beta, and still says it can be wrong', async () => {
  const w = window as { MushafNative?: object }
  w.MushafNative = { ready: true }
  const box = document.createElement('div')
  await act(async () => createRoot(box).render(<Beta />))
  expect(box.innerHTML).not.toMatch(/beta<|tested/i)
  expect(box.textContent).toBe('Can be wrong')
  delete w.MushafNative
})
