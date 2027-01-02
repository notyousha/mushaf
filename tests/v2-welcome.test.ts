import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { lsKey } from '../src/storage/ns'
import { firstTime, startOf } from '../src/v2/welcome'

describe('the first launch', () => {
  beforeEach(() => localStorage.clear())
  it('a new iPhone, which has only looked for a tester\'s things, is still new', () => {
    localStorage.clear()
    localStorage.setItem('mushaf:from-preview', '1')
    expect(firstTime(localStorage, '#/2')).toBe(true)
    localStorage.clear()
  })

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

// It is laid over every other screen, and its stylesheet stays loaded afterwards: a shared name would restyle both.
it('the welcome shares no class of its own with another stylesheet', () => {
  const css = (f: string) => readFileSync(join('src/v2', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const classes = (s: string) => new Set(s.match(/\.hi(?:-[a-z]+)*(?![\w-])/g))
  const mine = classes(css('welcome.css'))
  expect(mine.size).toBeGreaterThan(10)
  for (const f of readdirSync('src/v2', { recursive: true, encoding: 'utf8' }))
    if (f.endsWith('.css') && f !== 'welcome.css') expect([...classes(css(f))], f).toEqual([])
})
