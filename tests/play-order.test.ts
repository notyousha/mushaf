import { describe, expect, it } from 'vitest'
import { askedFor, moved, shuffled, upNext } from '../src/v2/playOrder'

const has = [1, 2, 3, 4, 5, 6, 7]
describe('what plays after this surah', () => {
  it('goes on from the last one asked for', () => {
    expect(upNext(has, 2, [])).toEqual([3, 4, 5, 6, 7])
    expect(upNext(has, 2, [5])).toEqual([5, 6, 7])
    expect(upNext(has, 7, [])).toEqual([])
  })
  it('asks for no more than a new order needs', () => {
    expect(askedFor(has, 2, [3, 4, 5, 6, 7])).toEqual([])
    const order = moved(upNext(has, 2, []), 2, 0)
    expect(order).toEqual([5, 3, 4, 6, 7])
    const asked = askedFor(has, 2, order)
    expect(asked.slice(0, 3)).toEqual([5, 3, 4])
    expect(upNext(has, 2, asked).slice(0, 5)).toEqual(order)
  })
  it('shuffles every one of them once', () => {
    expect(shuffled(has).sort()).toEqual(has)
  })
})
