import { afterEach, describe, expect, it } from 'vitest'
import { spotIn } from '../src/v2/stay'

/** A page whose bar ends at 100, 600 tall, with ayahs at the given tops and heights. */
function page(ayahs: [string, number, number][]) {
  const b = document.createElement('div')
  b.style.paddingTop = '100px'
  const at = (el: Element, top: number, height: number) => (el.getBoundingClientRect = () => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => '' }) as DOMRect)
  at(b, 0, 600)
  Object.defineProperty(b, 'clientHeight', { value: 600 })
  for (const [k, top, height] of ayahs) {
    const el = document.createElement('section')
    el.dataset.ayah = k
    at(el, top, height)
    b.append(el)
  }
  document.body.append(b)
  return b
}
afterEach(() => void (document.body.innerHTML = ''))

describe('the ayah kept from one view of the page to another', () => {
  it('is the first to begin on the upper part of the screen, not the end of the one before', () => {
    expect(spotIn(page([['2:1', -300, 420], ['2:2', 150, 300], ['2:3', 450, 300]]), 2)).toEqual({ k: '2:2', page: 2, below: 50, gone: 0 })
  })
  it('is the long one that fills the screen, and how much of it has been read', () => {
    expect(spotIn(page([['2:282', -400, 2000], ['2:283', 1600, 300]]), 48)).toEqual({ k: '2:282', page: 48, below: 0, gone: 0.25 })
  })
  it('is nothing on the printed page, which has no ayahs to tell', () => {
    expect(spotIn(page([]), 2)).toBeNull()
  })
})
