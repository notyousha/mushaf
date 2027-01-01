import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS script
import { byMonth, fillIn, fromTitle, gregorian, itemsIn } from '../worker/src/prayers.mjs'
import { buildView, surahMeta } from '../src/catalog/load'
import { recFrom, recPrayers } from '../src/v2/haramain'
import { prayerReciter } from '../src/v2/salah'

const item = {
  id: '147290', title: 'صلاة العشاء', date: '١٩ رجب ١٤٤٨ هـ', place: 'المسجد الحرام',
  scholars: [{ name: 'فضيلة الشيخ الدكتور بندر بن عبدالعزيز بليلة', avatar: '/sheikhs/avatar/p_30089642d7.jpg?v=1793051186' }], videoUrl: '/media/uploads/prh/yt/O2ehSv8mwr0.mp4',
}
describe("the Presidency's list of prayers (worker/src/prayers.mjs)", () => {
  it('reads their Hijri dates', () => {
    expect(gregorian('١٩ رجب ١٤٤٨ هـ')).toBe('2026-12-28')
    expect(gregorian('١ رمضان ١٤٤٥ هـ')).toBe('2024-03-11')
    expect(gregorian('٣٠ ربيع الثاني ١٤٤٨ هـ')).toBe(gregorian('٣٠ ربيع الآخر ١٤٤٨ هـ'))
    expect(gregorian('١ جمادى الثانية ١٤٤٨ هـ')).toBe(gregorian('١ جمادى الآخرة ١٤٤٨ هـ'))
    expect(gregorian('٣١ رجب ١٤٤٨ هـ')).toBeNull()
    expect(gregorian('')).toBeNull()
  })
  it('files a prayer under its day', () => {
    expect(byMonth([item])).toEqual({ left: 0, months: { '2026-12': { '2026-12-28': [
      { id: '147290', date: '2026-12-28', place: 'makkah', prayer: 'isha', im: 'baleelah', imam: 'Bandar Baleelah', ar: 'بندر بن عبدالعزيز بليلة', photo: 'https://haramain.prh.gov.sa/sheikhs/avatar/p_30089642d7.jpg?v=1793051186', url: 'https://haramain.prh.gov.sa/media/uploads/prh/yt/O2ehSv8mwr0.mp4' },
    ] } } })
  })
  it('leaves out what it cannot read, and any file that is not theirs', () => {
    expect(byMonth([{ ...item, date: null }, { ...item, videoUrl: 'https://elsewhere.example/a.mp4' }, { ...item, title: 'درس' }]).left).toBe(3)
  })
  it('reads the top of a list cut off in the middle', () => {
    const text = JSON.stringify({ source: 'x', items: [item, { ...item, id: '2' }, { ...item, id: '3' }] })
    expect(itemsIn(text.slice(0, -40)).map((x: { id: string }) => x.id)).toEqual(['147290', '2'])
    expect(() => itemsIn('<html>')).toThrow()
  })
  it('plays as sound under the name of the prayer, as no surah is named', () => {
    const r = prayerReciter(recPrayers(recFrom(byMonth([item]).months['2026-12']['2026-12-28'][0]))[0])
    expect(r.id).toBe('salah-makkah-isha-2026-12-28-147290')
    expect(buildView(r, surahMeta)).toMatchObject([{ surah: 0, name: 'صلاة العشاء', nameEn: 'Isha', released: true, url: 'https://haramain.prh.gov.sa/media/uploads/prh/yt/O2ehSv8mwr0.mp4' }])
  })
})

describe("what the Presidency's channels have before its list does", () => {
  const isha = fromTitle('LDZVMbi8FY8', 'صلاة العشاء من الحرم المكي لفضيلة الشيخ د. بندر بليلة 22 رجب 1448هـ.')
  it('reads the prayer, the day, the mosque and the imam from a title', () => {
    expect(isha).toMatchObject({ date: '2026-12-31', place: 'makkah', prayer: 'isha', im: 'baleelah', url: 'https://haramain.prh.gov.sa/media/uploads/prh/yt/LDZVMbi8FY8.mp4' })
    expect(fromTitle('a', 'صلاة المغرب من الحرم المكي لفضيلة الشيخ أ.د. ماهر المعيقلي  22 رجب 1448هـ.')).toMatchObject({ prayer: 'maghrib', im: 'muaiqly' })
    expect(fromTitle('a', 'بسلام آمنين | صلاة العشاء للشيخ أحمد الحذيفي 22 رجب 1448هـ')).toMatchObject({ place: 'madinah', im: 'hudhaify-ahmad' })
    expect(fromTitle('a', 'خطبة الجمعة ١٦ رجب ١٤٤٨هـ  من الحرم المكي لفضيلة الشيخ د. أسامة خياط -حفظه الله-.')).toMatchObject({ prayer: 'khutbah', date: '2026-12-25', im: 'khayyat-usama', hijri: '16 رجب 1448' })
  })
  it('leaves out what it is not sure of', () => {
    // The second channel says no mosque, and he leads in Makkah; a call to prayer; no day; a name two imams share.
    for (const t of ['بسلام آمنين | صلاة العشاء للشيخ بندر بليلة 22 رجب 1448هـ', 'أذان الفجر الأول 15 رجب 1448هـ من الحرم المكي', 'صلاة العشاء من الحرم المكي لفضيلة الشيخ د. بندر بليلة', 'صلاة العشاء من الحرم المكي للشيخ صالح 22 رجب 1448هـ'])
      expect(fromTitle('a', t)).toBeNull()
  })
  it('adds only what the list lacks and their server has', async () => {
    const days = byMonth([item]).months['2026-12']
    const same = { ...isha, date: '2026-12-28', url: 'x' }
    await fillIn(days, [isha, same, { ...isha, place: 'madinah', url: 'gone' }], async (url: string) => url !== 'gone')
    expect(Object.fromEntries(Object.entries(days).map(([d, x]) => [d, (x as { id: string }[]).map((y) => y.id)]))).toEqual({ '2026-12-28': ['147290'], '2026-12-31': ['yt-LDZVMbi8FY8'] })
    expect((days['2026-12-31'] as { photo: string }[])[0].photo).toContain('p_30089642d7')
  })
})
