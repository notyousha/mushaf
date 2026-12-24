import { act, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { give, passed, pinchStep, usePinch } from '../src/v2/pinch'
import { VERSE_SIZES, readerNow, setReader } from '../src/v2/readerPrefs'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const began = vi.fn()
function Page() {
  const el = useRef<HTMLDivElement>(null)
  usePinch(el, began)
  return <div ref={el} data-testid="page" />
}
const touch = (el: Element, type: string, gap: number, n = 2) => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { touches: [{ clientX: 100, clientY: 100, target: el }, { clientX: 100 + gap, clientY: 100, target: el }].slice(0, n) })
  act(() => void el.dispatchEvent(e))
  return e
}

describe('two fingers on the page', () => {
  beforeEach(() => {
    began.mockClear()
    document.elementFromPoint = () => null
    window.matchMedia = (() => ({ matches: false })) as unknown as typeof matchMedia
    setReader({ view: 'page', verseSize: 34 })
  })
  it('climbs from the printed page through every size and back, as the bar does', () => {
    const seen: string[] = []
    let at = readerNow()
    for (const d of [1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1] as const) {
      at = { ...at, ...pinchStep(at, d) }
      seen.push(at.view === 'page' ? 'page' : String(at.verseSize))
    }
    expect(seen).toEqual(['26', '30', '34', '40', '48', '48', '40', '34', '30', '26', 'page', 'page'])
  })
  it('from the translation, closing past the smallest size gives the printed page', () => {
    expect(pinchStep({ view: 'translation', verseSize: VERSE_SIZES[0] }, -1)).toEqual({ view: 'page' })
  })
  it('the letters never jump: at a change of size the page is stretched by no more than a tenth or so', () => {
    for (let want = 15; want < 70; want += 0.5) {
      let now = 26
      for (let d = passed(now, give(want)), n = 0; d && n < 9; n++, d = passed(now, give(want))) now = [26 / 1.2, ...VERSE_SIZES][[26 / 1.2, ...VERSE_SIZES].indexOf(now) + d]
      expect(Math.abs(give(want) / now - 1)).toBeLessThan(0.13)
    }
  })
  it('apart enlarges, together returns the printed page, and one finger does nothing', () => {
    const box = document.body.appendChild(document.createElement('div'))
    act(() => createRoot(box).render(<Page />))
    const el = box.querySelector('[data-testid]')!
    touch(el, 'touchstart', 100, 1)
    touch(el, 'touchmove', 300, 1)
    expect(readerNow().view).toBe('page')
    expect(began).not.toHaveBeenCalled()
    expect(touch(el, 'touchstart', 100).defaultPrevented).toBe(true)
    expect(began).toHaveBeenCalledOnce()
    touch(el, 'touchmove', 105)
    expect(readerNow().view).toBe('page')
    expect((el as HTMLElement).style.transform).toMatch(/^scale\(1\.05/)
    touch(el, 'touchmove', 125)
    expect(readerNow()).toMatchObject({ view: 'verses', verseSize: 26 })
    touch(el, 'touchmove', 139)
    expect(readerNow().verseSize).toBe(30)
    // A fast spread goes through several sizes in one move.
    touch(el, 'touchmove', 400)
    expect(readerNow().verseSize).toBe(48)
    touch(el, 'touchmove', 100)
    expect(readerNow().view).toBe('page')
    touch(el, 'touchend', 100, 1)
    touch(el, 'touchmove', 400)
    expect(readerNow().view).toBe('page')
  })
})
