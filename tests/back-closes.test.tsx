// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { useBackCloses } from '../src/v2/backCloses'

it("Android's Back closes what is open, is asked for afresh at each step, and is given back", async () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const live = new Set<{ onclose: (() => void) | null }>()
  ;(window as unknown as { CloseWatcher: unknown }).CloseWatcher = class {
    onclose: (() => void) | null = null
    constructor() {
      live.add(this)
    }
    destroy() {
      live.delete(this)
    }
  }
  const close = vi.fn()
  const Panel = ({ open }: { open: unknown }) => (useBackCloses(open, () => close(open)), null)
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(<Panel open={0} />))
  expect(live.size).toBe(0)
  await act(async () => root.render(<Panel open={2} />))
  ;[...live][0].onclose?.()
  expect(close).toHaveBeenLastCalledWith(2)
  await act(async () => root.render(<Panel open={1} />))
  expect(live.size).toBe(1)
  ;[...live][0].onclose?.()
  expect(close).toHaveBeenLastCalledWith(1)
  await act(async () => root.unmount())
  expect(live.size).toBe(0)
})
