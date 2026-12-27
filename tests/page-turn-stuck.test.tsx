import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePageTurn } from '../src/v2/pageTurn'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let paging: ReturnType<typeof usePageTurn>
const root = { current: null as HTMLDivElement | null }
function Book() {
  paging = usePageTurn(root, () => {}, [1], [1], () => {})
  return (
    <div ref={root}>
      <div className="qf" data-n="293" />
      <div className="qf" data-n="294" data-side="1" />
      <div className="qf" data-n="292" data-side="-1" />
    </div>
  )
}
const at = (id: number, x: number, t: number) => ({ isPrimary: id === 1, pointerId: id, clientX: x, clientY: 300, timeStamp: t }) as never
const leaves = (el: Element, type: string, x: number) =>
  el.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches: [], changedTouches: [{ clientX: x }] }))
const page = () => root.current!.querySelector<HTMLElement>('[data-n="293"]')!.style.translate

describe('a page never stays part of the way through a turn', () => {
  let app: ReturnType<typeof createRoot>
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390)
    app = createRoot(document.createElement('div'))
    act(() => app.render(<Book />))
    paging.down(at(1, 100, 0))
    paging.move(at(1, 120, 200))
    paging.move(at(1, 160, 400))
    expect(page()).toBe('40px 0')
  })
  afterEach(() => {
    act(() => app.unmount())
    vi.restoreAllMocks()
  })

  it('when a second finger touches and the first one lets go', () => {
    paging.down(at(2, 300, 410))
    paging.up(at(1, 160, 700))
    expect(page()).toBe('')
  })
  it('when the second finger lifts first, and the first swipes on', () => {
    paging.down(at(2, 300, 410))
    expect(paging.up(at(2, 300, 450))).toBe(true)
    paging.move(at(1, 170, 600))
    expect(page()).toBe('50px 0')
    paging.up(at(1, 170, 900))
    expect(page()).toBe('')
  })
  it('when the second finger begins a pinch', () => {
    paging.down(at(2, 300, 410))
    paging.cancel(true)
    expect(page()).toBe('')
  })
  it('when the page under the finger is taken away, and only that page hears the finger go', () => {
    vi.useFakeTimers()
    paging.up(at(1, 160, 700))
    const under = document.createElement('i')
    paging.down({ ...(at(1, 100, 900) as object), target: under } as never)
    paging.move(at(1, 120, 1100))
    paging.move(at(1, 141, 1300))
    expect(page()).toBe('21px 0')
    leaves(under, 'touchend', 141)
    vi.runAllTimers()
    expect(page()).toBe('')
    vi.useRealTimers()
  })
  it('and not before the last finger has gone, nor twice', () => {
    vi.useFakeTimers()
    paging.up(at(1, 160, 700))
    const under = document.createElement('i')
    paging.down({ ...(at(1, 100, 900) as object), target: under } as never)
    paging.move(at(1, 120, 1100))
    under.dispatchEvent(Object.assign(new Event('touchend'), { touches: [{}], changedTouches: [{ clientX: 1 }] }))
    vi.advanceTimersByTime(500)
    paging.move(at(1, 141, 1300))
    expect(page()).toBe('21px 0')
    paging.up(at(1, 141, 1500))
    paging.down(at(1, 100, 1510))
    paging.move(at(1, 120, 1700))
    paging.move(at(1, 150, 1900))
    leaves(under, 'touchend', 141)
    vi.advanceTimersByTime(500)
    // The next swipe is its own finger's.
    expect(page()).toBe('30px 0')
    vi.useRealTimers()
  })
  it('when its end is told only to the page taken away, with another finger still down elsewhere', () => {
    vi.useFakeTimers()
    paging.up(at(1, 160, 700))
    const under = document.createElement('i')
    paging.down({ ...(at(1, 100, 900) as object), target: under } as never)
    paging.move(at(1, 120, 1100))
    paging.move(at(1, 141, 1300))
    under.dispatchEvent(Object.assign(new Event('touchend'), { touches: [{}], targetTouches: [], changedTouches: [{ clientX: 141 }] }))
    vi.runAllTimers()
    expect(page()).toBe('')
    vi.useRealTimers()
  })
  it('when nothing at all is told: it goes back by itself, but not under a finger that still moves', () => {
    vi.useFakeTimers()
    paging.move(at(1, 161, 500))
    vi.advanceTimersByTime(2500)
    paging.move(at(1, 162, 3000))
    vi.advanceTimersByTime(2500)
    expect(page()).toBe('42px 0')
    vi.advanceTimersByTime(1000)
    expect(page()).toBe('')
    vi.useRealTimers()
  })
  it('when nobody was told, and the next finger is not called the first', () => {
    paging.down(at(2, 200, 900))
    window.dispatchEvent(Object.assign(new Event('touchstart'), { touches: [{}] }))
    expect(page()).toBe('')
  })
  it('when the end of the last touch was never told', () => {
    paging.down(at(1, 200, 900))
    paging.up(at(1, 200, 950))
    expect(page()).toBe('')
  })
})
