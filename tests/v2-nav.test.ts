import { describe, expect, it } from 'vitest'
import { navDirection } from '../src/v2/Shell'

describe('screen transitions', () => {
  it('slides deeper screens in and back out', () => {
    expect(navDirection('#/2/library/makkah', '#/2/ramadan/makkah/1440')).toBe('push')
    expect(navDirection('#/2/ramadan/makkah/1440', '#/2/library/makkah')).toBe('pop')
    expect(navDirection('#/2/person/sudais', '#/2/reciter/sudais')).toBe('push')
  })
  it('raises the player and lowers it again', () => {
    expect(navDirection('#/2', '#/2/player')).toBe('up')
    expect(navDirection('#/2/player', '#/2')).toBe('down')
  })
  it('turns pages in mushaf order and cross-fades tabs', () => {
    expect(navDirection('#/2/mushaf/10', '#/2/mushaf/11')).toBe('next')
    expect(navDirection('#/2/mushaf/11', '#/2/mushaf/10')).toBe('prev')
    expect(navDirection('#/2/mushaf/11', '#/2/recite/11')).toBe('fade')
    expect(navDirection('#/2', '#/2/library')).toBe('fade')
  })
})
