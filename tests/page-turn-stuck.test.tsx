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
  it('when the end of the last touch was never told', () => {
    paging.down(at(1, 200, 900))
    paging.up(at(1, 200, 950))
    expect(page()).toBe('')
  })
})
