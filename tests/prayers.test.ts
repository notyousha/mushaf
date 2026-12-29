import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS script
import { byMonth, gregorian } from '../scripts/prayers.mjs'

const item = {
  id: '147290', title: 'صلاة العشاء', date: '١٩ رجب ١٤٤٨ هـ', place: 'المسجد الحرام',
  scholars: [{ name: 'فضيلة الشيخ الدكتور بندر بن عبدالعزيز بليلة' }], videoUrl: '/media/uploads/prh/yt/O2ehSv8mwr0.mp4',
}
describe("the Presidency's list of prayers (scripts/prayers.mjs)", () => {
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
      { id: '147290', date: '2026-12-28', place: 'makkah', prayer: 'isha', im: 'baleelah', imam: 'Bandar Baleelah', ar: 'بندر بن عبدالعزيز بليلة', url: 'https://haramain.prh.gov.sa/media/uploads/prh/yt/O2ehSv8mwr0.mp4' },
    ] } } })
  })
  it('leaves out what it cannot read, and any file that is not theirs', () => {
    expect(byMonth([{ ...item, date: null }, { ...item, videoUrl: 'https://elsewhere.example/a.mp4' }, { ...item, title: 'درس' }]).left).toBe(3)
  })
})
