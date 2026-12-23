import { afterEach, expect, it } from 'vitest'
import { told } from '../src/v2/jsx'
import table from '../src/v2/words.json'
import { addNames, setLang } from '../src/v2/words'

afterEach(() => setLang('en'))

it('says a phrase in the language of the menus on its way to the screen, spaces kept', () => {
  const p = { children: [7, ' ayahs'], 'aria-label': 'Close', className: 'Close' }
  expect(told('p', p)).toBe(p)
  addNames([['Al-Faatiha', 'الفاتحة']])
  setLang('ar')
  expect(told('p', p)).toEqual({ children: [7, ' آيات'], 'aria-label': 'إغلاق', className: 'Close' })
  expect(told('b', { children: 'Al-Faatiha' })).toEqual({ children: 'الفاتحة' })
  expect(told('b', { children: 'Nothing known of this' })).toEqual({ children: 'Nothing known of this' })
  // A component gets what it was given: its own elements are told in their turn.
  expect(told(() => null, p)).toBe(p)
})

it('has Arabic for every phrase, with the same blanks to fill', () => {
  const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
  for (const [en, said] of Object.entries(table as Record<string, string[]>)) {
    expect(said[0], en).toBeTruthy()
    for (const s of said) expect(blanks(s), en).toBe(blanks(en))
  }
})
