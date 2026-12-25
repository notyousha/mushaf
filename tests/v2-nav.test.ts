import { stepsBack, walk } from '../src/v2/nav'
import { meta, plainAr } from '../src/v2/screens/common'
import { describe, expect, it } from 'vitest'
import { navDirection } from '../src/v2/Shell'

describe('screen transitions', () => {
  it('slides deeper screens in and back out', () => {
    expect(navDirection('#/2/library/makkah', '#/2/ramadan/makkah/1440')).toBe('push')
    expect(navDirection('#/2/ramadan/makkah/1440', '#/2/library/makkah')).toBe('pop')
    expect(navDirection('#/2/person/sudais', '#/2/reciter/sudais')).toBe('push')
    expect(navDirection('#/2', '#/2/live/makkah')).toBe('push')
    expect(navDirection('#/2/haramain', '#/2/imam/sudais')).toBe('push')
    expect(navDirection('#/2/imam/sudais', '#/2/haramain/imams')).toBe('pop')
    expect(navDirection('#/2/library/makkah', '#/2/library/studio')).toBe('stay')
    expect(navDirection('#/2/live/makkah', '#/2/live/madinah')).toBe('fade')
  })
  it('raises the player and lowers it again', () => {
    expect(navDirection('#/2', '#/2/player')).toBe('up')
    expect(navDirection('#/2/player', '#/2')).toBe('down')
  })
  it('turns pages in mushaf order and slides between tabs as they lie in the dock', () => {
    expect(navDirection('#/2/mushaf/10', '#/2/mushaf/11')).toBe('next')
    expect(navDirection('#/2/mushaf/11', '#/2/mushaf/10')).toBe('prev')
    expect(navDirection('#/2/mushaf/11', '#/2/recite/11')).toBe('right')
    expect(navDirection('#/2', '#/2/library')).toBe('right')
    expect(navDirection('#/2', '#/2/recite/11')).toBe('right')
    expect(navDirection('#/2/me', '#/2')).toBe('left')
    expect(navDirection('#/2/recite/11', '#/2/hifz/11')).toBe('fade')
  })
})

describe('the back arrow', () => {
  it('goes to the screen before, past every page turned in the mushaf', () => {
    let t = ['#/2']
    for (const h of ['#/2/library', '#/2/mushaf/1', '#/2/mushaf/2', '#/2/recite/2']) t = walk(t, h)
    expect(stepsBack(t)).toBe(3)
    t = walk(t, '#/2/library')
    expect(t).toEqual(['#/2', '#/2/library'])
    expect(stepsBack(t)).toBe(1)
  })
  it('has nowhere to go when the app opened on this screen', () => expect(stepsBack(['#/2/search'])).toBe(0))
})

describe('names as headings', () => {
  it('leave nothing Cairo cannot draw', () => {
    expect(plainAr('آلِ عِمۡرَانَ')).toBe('آل عمران')
    for (let n = 1; n <= 114; n++) expect(plainAr(meta(n).name)).toMatch(/^[ء-غف-ي\s]+$/)
  })
})
