import { afterEach, expect, it } from 'vitest'
import { Fragment, told } from '../src/v2/jsx'
import table from '../src/v2/words.json'
import { addNames, setLang, t } from '../src/v2/words'

afterEach(() => setLang('en'))

it('says a phrase in the language of the menus on its way to the screen, spaces kept', () => {
  const p = { children: [7, ' ayahs'], 'aria-label': 'Close', className: 'Close' }
  expect(told('p', p)).toBe(p)
  addNames([['Al-Faatiha', 'الفاتحة']])
  setLang('ar')
  expect(told('p', p)).toEqual({ children: [7, ' آيات'], 'aria-label': 'إغلاق', className: 'Close' })
  expect(told('b', { children: 'Al-Faatiha' })).toEqual({ children: 'الفاتحة' })
  expect(told('b', { children: 'Nothing known of this' })).toEqual({ children: 'Nothing known of this' })
  expect(told(Fragment, { children: ['Close', 1] })).toEqual({ children: ['إغلاق', 1] })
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

it('says lines put together from names, dates and numbers', () => {
  addNames([['Al-Anbiyaa', 'الأنبياء']])
  setLang('ar')
  const said = (s: string) => (told('p', { children: s }) as { children: string }).children
  expect(said('Prayer by Prayer, From Makkah')).toBe('صلاةً بصلاة، من مكة')
  expect(said('Fajr, Wed 23 Dec')).toBe('الفجر، الأربعاء 23 ديسمبر')
  expect(said('14 Rajab 1448')).toBe('14 رجب 1448')
  expect(said('Al-Anbiyaa 16-40')).toBe('الأنبياء 16-40')
  expect(said('Ramadan 1447 · Masjid An Nabawi')).toBe('رمضان 1447 · المسجد النبوي')
  expect(said('Open the player: Al-Anbiyaa')).toBe('افتح المشغّل: الأنبياء')
  expect(said('Play Al-Anbiyaa next')).toBe('تشغيل الأنبياء بعد هذه')
  expect(said('Fajr, Wed 23 Dec: 5 prayers')).toBe('الفجر، الأربعاء 23 ديسمبر: 5 صلوات')
  expect(said('Wednesday, 23 December 2026')).toBe('الأربعاء 23 ديسمبر 2026')
  expect(said('14 Rajab 1448 AH · ')).toBe('14 رجب 1448 هـ · ')
  expect(said(' · 7 imams')).toBe(' · 7 أئمة')
  expect(said('Fajr, something nobody has said')).toBe('Fajr, something nobody has said')
  expect(told('i', { translate: 'no', children: 'Close' })).toEqual({ translate: 'no', children: 'Close' })
  expect(said('Murattal mushaf — Hafs from Asim')).toBe('مصحف مرتّل، حفص عن عاصم')
  expect(said('Play Fajr, Wed, 23 Dec, Al-Anbiyaa')).toBe('تشغيل الفجر، الأربعاء، 23 ديسمبر، الأنبياء')
  expect(said('23 December 2026')).toBe('23 ديسمبر 2026')
  expect(said('2 Ramadans in the app')).toBe('رمضانان في التطبيق')
  expect(said('Start, 12 questions')).toBe('ابدأ، 12 سؤالًا')
  expect(said('48.2 MB in 3 surahs')).toBe('48.2 م.ب في 3 سور')
  expect(said(' of Fajr')).toBe(' الفجر')
  // A sentence nobody has put into Arabic stays whole, whatever commas it has.
  expect(said('Mishary Alafasy is a Kuwaiti reciter, and an imam')).toBe('Mishary Alafasy is a Kuwaiti reciter, and an imam')
})

it('says a name in Arabic wherever it is asked for, before the catalogue has come', async () => {
  await import('../src/v2/people')
  setLang('ar')
  expect([t('Ahmad Al-Hudhaify'), t('No such person')]).toEqual(['أحمد الحذيفي', 'No such person'])
  setLang('en')
})
