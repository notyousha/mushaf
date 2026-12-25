// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { Video } from '../src/v2/screens/Haramain'

const w = window as { MushafNative?: unknown }
const own = (b: HTMLElement) => b.querySelector('iframe[src$="own.html"]')
async function shown() {
  const box = document.createElement('div')
  await act(async () => createRoot(box).render(<Video src="https://www.youtube-nocookie.com/embed/x" title="Live" />))
  const loaded = () => act(async () => void box.querySelector('iframe')!.dispatchEvent(new Event('load')))
  return { box, loaded }
}

it('loads a frame of our own after each video in the iPhone app, or iOS cuts the page off from it', async () => {
  w.MushafNative = { ready: true, postMessage: () => {} }
  const { box, loaded } = await shown()
  expect(own(box)).toBeNull()
  await loaded()
  const first = own(box)
  expect(first).not.toBeNull()
  await loaded()
  expect(own(box)).not.toBe(first)
  expect(box.querySelectorAll('iframe')).toHaveLength(2)
  delete w.MushafNative
})

it('leaves a browser with the video alone', async () => {
  const { box, loaded } = await shown()
  await loaded()
  expect(own(box)).toBeNull()
})
