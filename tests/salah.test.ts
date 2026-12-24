import { describe, expect, it } from 'vitest'
import names from './fixtures/salah-surah-names.json'
// @ts-expect-error plain JS module of the Worker
import { monthOk, parsePost, surahOf } from '../worker/src/salah.js'

describe('Haramain daily prayers (worker/src/salah.js)', () => {
  // Every spelling of a surah name in 3,000 haramain.info posts, with the surah it means (checked by hand).
  it('reads every surah spelling the blog has used', () => {
    const wrong = Object.entries(names as Record<string, number>).filter(([n, s]) => surahOf(n) !== s)
    expect(wrong).toEqual([])
  })

  it('reads a post into a prayer', () => {
    const p = parsePost(
      'Makkah Fajr - 10th December 2026',
      '<b>Makkah Fajr</b> (Surah Yasin 1-19 &amp; 20-35)<br/>Sheikh Dosary <a href="https://mirrors.quranicaudio.com/haramain/2026/12/makkah/SheikhDosary_Fajr-2026-12-10.mp3">Download 128kbps Audio</a>',
    )
    expect(p).toEqual({
      date: '2026-12-10',
      place: 'makkah',
      prayer: 'fajr',
      imam: 'Sheikh Dosary',
      passage: 'Yasin 1-19 & 20-35',
      surahs: [36],
      url: 'https://mirrors.quranicaudio.com/haramain/2026/12/makkah/SheikhDosary_Fajr-2026-12-10.mp3',
    })
  })

  it('keeps every surah of a passage, in order', () => {
    const p = parsePost("Madeenah 'Isha - 30th November 2026", "x (Surah Al-Ma'idah 119, At-Tawbah 100, Al-Mujadilah 22, &amp; Al-Bayyinah 8) Sheikh Buayjan Download https://mirrors.quranicaudio.com/haramain/2026/11/madinah/a.mp3")
    expect(p?.surahs).toEqual([5, 9, 58, 98])
    expect(p?.place).toBe('madinah')
    expect(p?.prayer).toBe('isha')
  })

  it('reads the older posts: Hijri date first, mosque in the body, audio on archive.org', () => {
    const p = parsePost(
      '4th Ramadan 1441 ~ 26th April 2020',
      "Madeenah 'Isha ( Surah Sajdah: Ayaah 18-30 ) Sheikh Bu'ayjaan <a href=\"http://archive.org/download/ramadan41441madeenahisha/4thRamadan1441MadeenahIshaSheikhBu%27ayjaan.mp3\">Download 128kbps Audio</a>",
    )
    expect(p).toMatchObject({ date: '2020-04-26', place: 'madinah', prayer: 'isha', surahs: [32], imam: "Sheikh Bu'ayjaan" })
    expect(p?.url).toBe('https://archive.org/download/ramadan41441madeenahisha/4thRamadan1441MadeenahIshaSheikhBu%27ayjaan.mp3')
  })

  it('reads the 2008 posts, which have no brackets', () => {
    const p = parsePost(
      '16th March 2008 ~ 10th Rabee al Awwal 1429',
      '<b>Madeenah Isha</b> Surah Zumar 67 to 75, Sheikh Hudhaify <a href="http://www.archive.org/download/March162008Madeenahisha/SheikhHudhaify_Isha_3-16-08.mp3">Download Audio</a>',
    )
    expect(p).toMatchObject({ date: '2008-03-16', place: 'madinah', prayer: 'isha', surahs: [39], imam: 'Sheikh Hudhaify' })
    expect(p?.url).toBe('https://archive.org/download/March162008Madeenahisha/SheikhHudhaify_Isha_3-16-08.mp3')
  })

  it('allows calendar months from September 2006 to this month only', () => {
    expect(['2006-09', '2020-04'].map(monthOk)).toEqual([true, true])
    expect(['2006-08', '2020-13', '2020-4', '9999-01'].map(monthOk)).toEqual([false, false, false, false])
  })

  it('leaves out what it cannot label or play from the Quran.com CDN', () => {
    expect(parsePost('Makkah Jumuah - 04th December 2026', 'Makkah Jumu\'ah Khutbah Sheikh Sudais Download https://mirrors.quranicaudio.com/haramain/x.mp3')).toBeNull()
    expect(parsePost('Makkah Maghrib - 18th September 2025', '(Surah ) Sheikh Download https://mirrors.quranicaudio.com/haramain/x.mp3')).toBeNull()
    expect(parsePost('Makkah Fajr - 1st May 2026', '(Surah Yasin) Sheikh Download https://evil.example/x.mp3')).toBeNull()
  })
})

describe('the prayers in Arabic', () => {
  it('says the surname the feed gives, and nothing for one it does not know', async () => {
    const { imamInArabic } = await import('../src/v2/salah')
    const say = ['Sheikh Dosary', 'Prof. Dr. Abdullah Juhany', "Sheikh Mu'ayqali", 'Dr. Ali Hudhaify', 'Sheikh Hudhayfi', 'Sheikh Ale Sheikh', "Sheikh Bu'ayjaan", 'Sheikh Thubayty', 'Dr. Salaah Al Budair', 'Sheikh Qaasim', 'Sheikh Somebody'].map(imamInArabic)
    expect(say).toEqual(['الشيخ الدوسري', 'الشيخ الجهني', 'الشيخ المعيقلي', 'الشيخ علي الحذيفي', 'الشيخ الحذيفي', 'الشيخ آل الشيخ', 'الشيخ البعيجان', 'الشيخ الثبيتي', 'الشيخ البدير', 'الشيخ القاسم', ''])
  })
})
