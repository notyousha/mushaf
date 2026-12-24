import { beforeEach, describe, expect, it } from 'vitest'
import { lsKey } from '../src/storage/ns'
import { firstTime, startOf } from '../src/v2/welcome'

describe('the first launch', () => {
  beforeEach(() => localStorage.clear())
  it('greets someone new until they are through, and nobody else', () => {
    expect(firstTime(localStorage, '#/2')).toBe(true)
    // Left halfway: still there next time, though a language was chosen.
    localStorage.setItem(lsKey('v2-lang'), 'ar')
    expect(firstTime(localStorage, '')).toBe(true)
    localStorage.setItem(lsKey('v2-welcome'), '1')
    expect(firstTime(localStorage, '#/2')).toBe(false)
    localStorage.clear()
    localStorage.setItem(lsKey('theme'), 'dark')
    expect(firstTime(localStorage, '#/2')).toBe(false)
  })
  it('lets a shared link open what it names, and greets later', () => {
    expect(firstTime(localStorage, '#/2/mushaf/50')).toBe(false)
    expect(firstTime(localStorage, '#/2')).toBe(true)
  })
  it('opens on what was asked for', () => {
    expect(startOf(new Set(['listen', 'hifz']))).toBe('#/2/hifz/604')
    expect(startOf(new Set())).toBe('#/2')
  })
})
