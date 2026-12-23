import { afterEach, describe, expect, it, vi } from 'vitest'
import { arrive, face, leave } from '../src/v2/places'
import { swiped } from '../src/v2/swipe'

describe('a sideways swipe', () => {
  it('counts by distance, or by a flick still going the way it went', () => {
    expect(swiped(-100, 0)).toBe(true)
    expect(swiped(40, 0.8)).toBe(true)
    expect(swiped(40, 0)).toBe(false)
    expect(swiped(40, -0.8)).toBe(false)
    expect(swiped(5, 2)).toBe(false)
  })
})

describe('coming back to a screen', () => {
  afterEach(() => vi.restoreAllMocks())
  it('returns to where it was left, and opens at the top otherwise', () => {
    const to = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    leave('#/2/library', 840)
    arrive('#/2/library', true)
    expect(to).toHaveBeenLastCalledWith({ top: 840 })
    arrive('#/2/library', false)
    expect(to).toHaveBeenLastCalledWith({ top: 0 })
    arrive('#/2/never', true)
    expect(to).toHaveBeenLastCalledWith({ top: 0 })
  })
})

describe('the face that flies to its page', () => {
  it('goes from the link tapped, and back only the way it came', () => {
    const box = { width: 50, height: 50, top: 10, bottom: 60, left: 10, right: 60 } as DOMRect
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(box)
    document.body.innerHTML = '<main class="sh-main"><a href="#/2/imam/x"><i class="hr-arch" id="card"></i></a></main>'
    const out = face('#/2/haramain', '#/2/imam/x', false)
    expect(out?.from?.id).toBe('card')
    document.body.innerHTML = '<main class="sh-main"><section class="hr-profile"><i class="hr-arch" id="head"></i></section></main>'
    expect(out?.to()?.id).toBe('head')
    expect(face('#/2/imam/x', '#/2/haramain', true)?.from?.id).toBe('head')
    expect(face('#/2/imam/x', '#/2/library', true)).toBeNull()
    expect(face('#/2', '#/2/settings', false)).toBeNull()
  })
})
