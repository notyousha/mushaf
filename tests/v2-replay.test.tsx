import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setPlayTime, useSecondsWhile } from '../src/v2/playTime'
import { useReplay, type Replay } from '../src/v2/replay'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let set: (r: Replay | null) => void
let now: Replay | null
const seek = vi.fn()
const pause = vi.fn()
function Page({ ms, end }: { ms: number; end?: number }) {
  ;[now, set] = useReplay(ms, 18, seek, pause, end)
  return null
}
let app: ReturnType<typeof createRoot>
const at = (ms: number) => act(() => app.render(<Page ms={ms} />))
beforeEach(() => {
  vi.clearAllMocks()
  app = createRoot(document.createElement('div'))
})
afterEach(() => act(() => app.unmount()))
const once = { ayah: '18:70', from: 1000, to: 3000, left: 1, stop: true }

it('stops a reciter at the end of the words, though the place told first is the last one, past that end', () => {
  at(3200)
  act(() => set(once))
  expect(now).not.toBeNull()
  at(1000)
  at(2900)
  expect(pause).not.toHaveBeenCalled()
  at(3050)
  expect(pause).toHaveBeenCalledTimes(1)
  expect(now).toBeNull()
})
it('stops at the end of the last ayah, once the length of the recording is known', () => {
  const show = (ms: number, end: number) => act(() => app.render(<Page ms={ms} end={end} />))
  show(0, 0)
  act(() => set({ ...once, to: undefined }))
  show(1000, 0)
  expect(now).not.toBeNull()
  show(4700, 5000)
  expect(pause).not.toHaveBeenCalled()
  show(4800, 5000)
  expect(pause).toHaveBeenCalledTimes(1)
})
it('stops the reciter when the page is left in the middle of the words', () => {
  at(1000)
  act(() => set(once))
  at(1500)
  act(() => app.render(<i />))
  expect(pause).toHaveBeenCalledTimes(1)
})
it('repeats an ayah as many times as asked, then lets the recitation go on', () => {
  at(1000)
  act(() => set({ ...once, left: 2, stop: undefined }))
  at(3010)
  expect(seek).toHaveBeenCalledWith(1)
  at(1000)
  at(3010)
  expect(now).toBeNull()
  expect(pause).not.toHaveBeenCalled()
})
it('has not begun while the clock is not listened to yet', () => {
  at(NaN)
  act(() => set(once))
  at(3200)
  expect(now).not.toBeNull()
  at(1000)
  at(3050)
  expect(pause).toHaveBeenCalledTimes(1)
})
it('draws a screen again for the clock only while it is wanted', () => {
  let drawn = 0
  const Clock = ({ on }: { on: boolean }) => (drawn++, (<i>{String(useSecondsWhile(on))}</i>))
  const show = (on: boolean) => act(() => app.render(<Clock on={on} />))
  const tick = (t: number) => act(() => setPlayTime(t, 60))
  show(false)
  tick(1)
  tick(2)
  expect(drawn).toBe(1)
  show(true)
  tick(3)
  expect(drawn).toBe(3)
})
