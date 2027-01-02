import { act, type MutableRefObject } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePageTurn } from '../src/v2/pageTurn'
import { TopPill, type Where } from '../src/v2/reader/Bars'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = (x: number, t: number) => ({ isPrimary: true, pointerId: 1, clientX: x, clientY: 300, timeStamp: t }) as never
const place = (n: number): Where => ({ name: n > 293 ? 'Maryam' : 'Al-Kahf', sub: `Juz ${n > 293 ? 16 : 15}`, n })

describe('the bar above the page', () => {
  let app: ReturnType<typeof createRoot>
  let host: HTMLElement
  let aim: MutableRefObject<((to: Where) => void) | null>
  const show = (n: number) => act(() => app.render(<TopPill {...place(n)} aim={aim} open={false} still={false} onClick={() => {}} onSlide={() => {}} />))
  const says = () => `${host.querySelector('b .rd-new')!.textContent} ${[...host.querySelectorAll<HTMLElement>('[data-n]')].map((x) => x.dataset.n).join('')} ${host.querySelector('small')!.textContent}`
  beforeEach(() => {
    vi.useFakeTimers()
    aim = { current: null }
    app = createRoot((host = document.createElement('div')))
    show(293)
  })
  afterEach(() => {
    act(() => app.unmount())
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('names the page turned to before the screen has followed, and stays with it after', () => {
    act(() => aim.current!(place(294)))
    expect(says()).toBe('Maryam 294 Juz 16')
    show(294)
    act(() => vi.advanceTimersByTime(3000))
    expect(says()).toBe('Maryam 294 Juz 16')
  })
  it('a second turn is not undone when the screen reaches the first', () => {
    act(() => aim.current!(place(295)))
    show(294)
    expect(says()).toBe('Maryam 295 Juz 16')
  })
  it('goes back to where the reader is when the page never comes', () => {
    act(() => aim.current!(place(294)))
    act(() => vi.advanceTimersByTime(1900))
    expect(says()).toBe('Al-Kahf 293 Juz 15')
  })
  it('is told as the finger lets go, and only for a swipe that turns', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390)
    const root = { current: null as HTMLDivElement | null }
    const told: number[] = []
    let paging!: ReturnType<typeof usePageTurn>
    function Book() {
      paging = usePageTurn(root, () => {}, [1], [1], () => {}, (n) => told.push(n))
      return (
        <div ref={root}>
          <div className="qf" data-n="293" />
          <div className="qf" data-n="294" data-side="1" />
        </div>
      )
    }
    act(() => app.render(<Book />))
    const swipe = (to: number) => {
      paging.down(at(100, 0))
      paging.move(at(120, 200))
      paging.move(at(to, 600))
      paging.up(at(to, 900))
    }
    swipe(125)
    expect(told).toEqual([])
    swipe(380)
    expect(told).toEqual([1])
  })
})
