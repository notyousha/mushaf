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
  expect(told('p', p)).toEqual({ children: ['٧', ' آيات'], 'aria-label': 'إغلاق', className: 'Close' })
  expect(told('b', { children: 'Al-Faatiha' })).toEqual({ children: 'الفاتحة' })
  expect(told('b', { children: 'Nothing known of this' })).toEqual({ children: 'Nothing known of this' })
  expect(told(Fragment, { children: ['Close', 1] })).toEqual({ children: ['إغلاق', '١'] })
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
  expect(said('Fajr, Wed 23 Dec')).toBe('الفجر، الأربعاء ٢٣ ديسمبر')
  expect(said('14 Rajab 1448')).toBe('١٤ رجب ١٤٤٨')
  expect(said('Al-Anbiyaa 16-40')).toBe('الأنبياء ١٦-٤٠')
  expect(said('Ramadan 1447 · Masjid An Nabawi')).toBe('رمضان ١٤٤٧ · المسجد النبوي')
  expect(said('Open the player: Al-Anbiyaa')).toBe('افتح المشغّل: الأنبياء')
  expect(said('Play Al-Anbiyaa next')).toBe('تشغيل الأنبياء بعد هذه')
  expect(said('Fajr, Wed 23 Dec: 5 prayers')).toBe('الفجر، الأربعاء ٢٣ ديسمبر: ٥ صلوات')
  expect(said('Wednesday, 23 December 2026')).toBe('الأربعاء ٢٣ ديسمبر ٢٠٢٦')
  expect(said('14 Rajab 1448 AH · ')).toBe('١٤ رجب ١٤٤٨ هـ · ')
  expect(said(' · 7 imams')).toBe(' · ٧ أئمة')
  expect(said('Fajr, something nobody has said')).toBe('Fajr, something nobody has said')
  expect(told('i', { translate: 'no', children: 'Close' })).toEqual({ translate: 'no', children: 'Close' })
  expect(said('Murattal mushaf · Hafs from Asim')).toBe('مصحف مرتّل · حفص عن عاصم')
  expect(said('Play Fajr, Wed, 23 Dec, Al-Anbiyaa')).toBe('تشغيل الفجر، الأربعاء، ٢٣ ديسمبر، الأنبياء')
  expect(said('23 December 2026')).toBe('٢٣ ديسمبر ٢٠٢٦')
  expect(said('2 Ramadans in the app')).toBe('رمضانان في التطبيق')
  expect(said('Start, 12 questions')).toBe('ابدأ، ١٢ سؤالًا')
  expect(said('48.2 MB in 3 surahs')).toBe('٤٨.٢ م.ب في ٣ سور')
  expect(said('3 Ramadan 1441')).toBe('٣ رمضان ١٤٤١')
  expect(said('Alafasy MP3 128kbps')).toBe('Alafasy MP3 128kbps')
  expect(told('p', { children: [30, ' ayahs'] })).toEqual({ children: ['٣٠', ' آية'] })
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

it('leaves the numbers a font draws a surah name from, and those of a line in English', async () => {
  const { setLang } = await import('../src/v2/words')
  const { told } = await import('../src/v2/jsx')
  setLang('ar')
  try {
    expect(told('i', { translate: 'no', children: '112' })!.children).toBe('112')
    expect(told('i', { children: '112' })!.children).toBe('١١٢')
    expect(told('dd', { children: 'Riyadh, 1382 AH' })!.children).toBe('Riyadh, 1382 AH')
  } finally {
    setLang('en')
  }
  // Every place that draws with that font says so.
  const { readFileSync } = await import('node:fs')
  expect(readFileSync('src/v2/SuraHead.tsx', 'utf8')).toMatch(/<i translate="no">\{plain \? [\w().]+ : String\(n\)\.padStart/)
  expect(readFileSync('src/v2/QfPage.tsx', 'utf8')).not.toMatch(/namesFont|padStart/)
})

it('says why nothing was loaded in Arabic, by itself and after what was loaded earlier', async () => {
  const { whyNot } = await import('../src/v2/salah')
  setLang('ar')
  for (const line of [whyNot(), `Showing what was loaded earlier. ${whyNot()}`]) expect(t(line)).not.toMatch(/[A-Za-z]/)
})
