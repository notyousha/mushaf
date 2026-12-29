// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { quiet } from '../src/v2/playTime'
import { Published } from '../src/v2/screens/Haramain'

it('closing a video does not call what pausing the recitation returned', async () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  // As the shell sets it: the answer is a boolean, which React once took for a clean-up and crashed the page.
  const pause = vi.fn(() => false)
  quiet.now = pause
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(<Published url="x.mp4" title="Isha" />))
  expect(pause).toHaveBeenCalledOnce()
  await act(async () => root.unmount())
})
