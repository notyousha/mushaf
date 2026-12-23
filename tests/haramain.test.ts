import { describe, expect, it } from 'vitest'
import imams from '../data/imams.json'
import catalog from '../data/catalog.json'
import { awaited,
  IMAMS,
  MUADHINS,
  hhmm,
  hijriLabel,
  latestOf,
  prayerTimes,
  profileOf,
  profileOfReciter,
  recPrayers,
  saudiNow,
  scheduled,
  todayStrip,
  weekFor,
  weekTable,
  type Feed,
  type Rec,
  type Week,
} from '../src/v2/haramain'
import { makkahToday, prayerReciter } from '../src/v2/salah'

const week = (c: 'mk' | 'md', from: string, to: string, at: string, fajr: string[]): Week => ({
  c,
  from,
  to,
  at,
  fajr,
  dhuhr: ['turki', 'juhany'],
  asr: ['', 'juhany'],
  maghrib: ['ghazzawi', 'dosari'],
  isha: ['turki', 'dosari'],
})
const rec = (d: string, p: string, im: string, extra: Partial<Rec> = {}): Rec => ({
  id: `mk-${d}-${p}`,
  c: 'mk',
  p,
  d,
  im: [im],
  s: [[5, '15-19']],
  parts: [{ im, u: `2026/12/makkah/Sheikh_${p}-${d}.mp3`, l: null, t: 700 }],
  yt: null,
  ...extra,
})

describe('prayer times (Umm al-Qura, as haramain.info works them out)', () => {
  it('matches haramain.info for Makkah on Monday 21 December 2026', () => {
    const t = prayerTimes('2026-12-21', 'mk')
    expect([t.fajr, t.dhuhr, t.asr, t.maghrib, t.isha].map(hhmm)).toEqual(['05:33', '12:20', '15:23', '17:45', '19:14'])
  })
  it('gives Isha two hours after Maghrib in Ramadan', () => {
    const t = prayerTimes('2026-02-25', 'md') // 8 Ramadan 1447
    expect(t.isha - t.maghrib).toBeGreaterThanOrEqual(119)
    expect(t.isha - t.maghrib).toBeLessThanOrEqual(121)
    const n = prayerTimes('2026-12-21', 'md')
    expect(n.isha - n.maghrib).toBeGreaterThanOrEqual(89)
    expect(n.isha - n.maghrib).toBeLessThanOrEqual(91)
  })
  it('dates by the Umm al-Qura calendar', () => expect(hijriLabel('2026-12-21')).toBe('12 Rajab 1448'))
})

describe('the Saudi day', () => {
  it('turns at midnight in Makkah (21:00 UTC), not on the device clock', () => {
    expect(makkahToday(Date.parse('2026-12-20T20:59:59Z'))).toBe('2026-12-20')
    expect(makkahToday(Date.parse('2026-12-20T21:00:00Z'))).toBe('2026-12-21')
    expect(saudiNow(Date.parse('2026-12-21T00:34:00Z'))).toEqual({ date: '2026-12-21', minute: 3 * 60 + 34 })
  })
})

describe('the schedule', () => {
  const weeks = [
    week('mk', '2026-12-13', '2026-12-19', '2026-12-12T10:00:00Z', ['sudais', 'turki']),
    week('mk', '2026-12-20', '2026-12-26', '2026-12-19T22:22:41.893Z', ['juhany', 'turki']),
    week('mk', '2026-12-20', '2026-12-26', '2026-12-20T09:00:00Z', ['baleelah', 'turki']),
    week('md', '2026-12-20', '2026-12-26', '2026-12-19T22:22:41.898Z', ['barhaji', 'budair']),
  ]
  it('takes the week whose dates hold the Saudi day, the newest published where two do', () => {
    expect(weekFor(weeks, 'mk', '2026-12-19')?.fajr[0]).toBe('sudais')
    expect(weekFor(weeks, 'mk', '2026-12-21')?.fajr[0]).toBe('baleelah')
    expect(weekFor(weeks, 'md', '2026-12-21')?.fajr[0]).toBe('barhaji')
    expect(weekFor(weeks, 'mk', '2026-12-27')).toBeNull()
  })
  it('names the backup imam only when no first is given', () => {
    const w = weekFor(weeks, 'mk', '2026-12-21')
    expect(scheduled(w, 'dhuhr')).toBe('turki')
    expect(scheduled(w, 'asr')).toBe('juhany')
  })
})

describe("today's strip", () => {
  const feed = {
    weeks: [week('mk', '2026-12-20', '2026-12-26', '2026-12-19T22:22:41Z', ['juhany', 'turki'])],
    recs: [rec('2026-12-21', 'fajr', 'shamsaan')],
  }
  it('at 03:34 in Makkah, Fajr is next, in 1 h 59 min, with its scheduled imam', () => {
    const s = todayStrip(feed, 'mk', Date.parse('2026-12-21T00:34:00Z'))
    expect(s.next).toEqual({ p: 'fajr', name: 'Fajr', wait: 119, imam: 'shamsaan' })
    expect(s.slots.map((x) => x.state)).toEqual(['next', 'later', 'later', 'later', 'later'])
  })
  it('a posted recording names who actually led, over the schedule', () => {
    const s = todayStrip(feed, 'mk', Date.parse('2026-12-21T06:00:00Z'))
    expect(s.slots[0]).toMatchObject({ state: 'past', imam: 'shamsaan' })
    expect(s.slots[0].rec?.id).toBe('mk-2026-12-21-fajr')
    expect(s.slots[1]).toMatchObject({ state: 'next', imam: 'turki' })
    expect(s.slots[0].fill).toBeGreaterThan(0)
    expect(s.slots[0].fill).toBeLessThan(1)
  })
  it('after Isha, counts down to tomorrow’s Fajr', () => {
    const s = todayStrip(feed, 'mk', Date.parse('2026-12-21T18:00:00Z'))
    expect(s.slots.every((x) => x.state === 'past')).toBe(true)
    expect(s.next.p).toBe('fajr')
    expect(s.next.wait).toBeGreaterThan(8 * 60)
    expect(s.next.imam).toBe('juhany')
    expect(todayStrip(feed, 'mk', Date.parse('2026-12-26T18:00:00Z')).next.imam).toBeNull()
  })
  it("calls Friday's Dhuhr Jumu'ah, and finds its recording", () => {
    const s = todayStrip({ weeks: feed.weeks, recs: [rec('2026-12-25', 'jumuah', 'binhumaid')] }, 'mk', Date.parse('2026-12-25T12:00:00Z'))
    expect(s.slots[1]).toMatchObject({ name: "Jumu'ah", imam: 'binhumaid' })
  })
})

describe('recordings', () => {
  it('a night in parts is one prayer a part, khutbahs left out, each with its own player id', () => {
    const r = rec('2026-03-01', 'taraweeh', 'turki', {
      parts: [
        { im: 'turki', u: 'a.mp3', l: '1st 4 Rakah', t: 1 },
        { im: 'shamsaan', u: 'b.mp3', l: 'Next 4 Rakah', t: 1 },
        { im: 'sudais', u: 'c.mp3', l: 'Witr', t: 1 },
      ],
    })
    const ps = recPrayers(r)
    expect(ps.map((p) => [p.n, p.part, p.imamId])).toEqual([
      [1, '1st 4 Rakah', 'turki'],
      [2, 'Next 4 Rakah', 'shamsaan'],
      [3, 'Witr', 'sudais'],
    ])
    expect(ps[0].url).toBe('https://mirrors.quranicaudio.com/haramain/a.mp3')
    expect(new Set(ps.map((p) => prayerReciter(p).id)).size).toBe(3)
    const j = rec('2026-12-18', 'jumuah', 'binhumaid', {
      parts: [
        { im: 'binhumaid', u: 'k.mp3', l: 'Khutbah', t: 1 },
        { im: 'binhumaid', u: 'p.mp3', l: 'Prayer', t: 1 },
      ],
    })
    expect(recPrayers(j).map((p) => p.url)).toEqual(['https://mirrors.quranicaudio.com/haramain/p.mp3'])
    expect(recPrayers(rec('2026-12-18', 'isha', 'turki', { s: [] }))).toEqual([])
  })
  it('the latest is the newest day’s latest prayer; the week table runs newest first', () => {
    const feed: Feed = { weeks: [], videos: [], recs: [rec('2026-12-19', 'isha', 'turki'), rec('2026-12-20', 'fajr', 'juhany'), rec('2026-12-20', 'maghrib', 'ghazzawi')] }
    expect(latestOf(feed, 'mk')?.id).toBe('mk-2026-12-20-maghrib')
    expect(weekTable(feed, 'mk', '2026-12-21').map((d) => d.date)).toEqual(['2026-12-20', '2026-12-19'])
  })
})

describe('people', () => {
  it('links each haramain.info imam to a person the app already has, by an id that exists', () => {
    const ids = new Set([...Object.keys(imams), ...catalog.reciters.map((r: { id: string }) => r.id)])
    const linked = Object.entries(IMAMS).filter(([, v]) => v.roster)
    expect(linked.length).toBeGreaterThanOrEqual(24)
    expect(linked.filter(([, v]) => !ids.has(v.roster!))).toEqual([])
    expect(profileOf('sudais')).toBe('sudais')
    expect(profileOf('altalib')).toBe('talib')
    expect(profileOf('humaid')).toBe('hameed-ahmad')
    expect(profileOfReciter('burhaji-nabawi')).toBe('barhaji')
    expect(profileOfReciter('ghamdi-saad')).toBeNull()
  })
  it('has every imam and muadhin, with a photo, and no 404 text as a summary', () => {
    expect(Object.keys(IMAMS)).toHaveLength(33)
    expect(Object.keys(MUADHINS)).toHaveLength(41)
    expect(JSON.stringify({ IMAMS, MUADHINS })).not.toMatch(/older version of the site/)
  })
})

describe('a prayer prayed and not posted yet', () => {
  const rec = { id: 'mk-2026-12-23-fajr', c: 'mk', p: 'fajr', d: '2026-12-23', im: ['juhany'], s: [[4, '1']], parts: [{ im: 'juhany', u: 'a.mp3', l: null, t: 0 }], yt: null }
  const at = (h: number, recs: unknown[]) => awaited(todayStrip({ recs, weeks: [] } as never, 'mk', Date.parse('2026-12-23T00:00:00+03:00') + h * 3600e3).slots)?.p ?? null
  it('is named from its time until its recording is up', () => {
    expect(at(2, [])).toBeNull()
    expect(at(8, [])).toBe('fajr')
    expect(at(8, [rec])).toBeNull()
    // Dhuhr and Asr are silent prayers: Fajr stays the last one there is anything to hear of.
    expect(at(16, [rec])).toBeNull()
    expect(at(23, [rec])).toBe('isha')
  })
})
