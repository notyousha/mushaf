import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS module of the Worker
import { clean, fetchRecent, mergePrayers, recentFromHome, recsToPrayers, recsToVideos, withLastGood, withPosts } from '../worker/src/haramain.js'
// @ts-expect-error plain JS module of the Worker
import { nightDate, parseNight, parsePost } from '../worker/src/salah.js'

const REC = {
  id: 'mk-2026-12-20-isha',
  c: 'mk',
  p: 'isha',
  d: '2026-12-20',
  im: ['turki'],
  s: [[5, '15-19']],
  parts: [{ im: 'turki', u: '2026/12/makkah/SheikhBadr_al_Turki_Isha-2026-12-20.mp3', t: 771 }],
  yt: 'pgeWa4ns_2I',
}
/** Enough recordings for a whole answer, so the home page is not asked. */
const many = (over = {}) => Array.from({ length: 30 }, (_, i) => ({ ...REC, ...over, id: `mk-${i}` }))
const ADHAN = { id: 'yt-LE5hEAY6JUI', c: 'mk', p: 'adhan', d: '2026-12-20', im: [], s: [], parts: [], pub: '2026-12-20T16:48:29+00:00', yt: 'LE5hEAY6JUI', pa: 'isha', mu: 'ali-ahmed-mulla', who: "'Ali Mullah" }
const WEEK = { c: 'mk', from: '2026-12-20', to: '2026-12-26', at: '2026-12-19T22:22:41.893Z', fajr: ['juhany', 'turki'], dhuhr: ['turki', 'juhany'], asr: ['dosari', 'juhany'], maghrib: ['ghazzawi', 'dosari'], isha: ['turki', 'dosari'] }

const reply = (body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { headers })
function stub(...answers: Response[]) {
  const asked: string[] = []
  const f = async (url: string) => {
    asked.push(url)
    return answers.shift() ?? reply({ recs: [] })
  }
  return { f, asked }
}

describe('/haramain (worker/src/haramain.js)', () => {
  it('keeps only checked fields, and takes the adhan videos from both lists once each', () => {
    const out = clean({
      recs: [REC, ADHAN, { ...REC, c: 'xx' }, { ...REC, parts: [{ u: '../../etc.mp3' }, { u: 'https://evil.example/a.mp3' }] }],
      videos: [ADHAN, { ...ADHAN, yt: 'tUu09ibQIOU', c: 'md', mu: 'md-adil-katib' }],
      weeks: [WEEK, { c: 'mk', from: 'soon' }],
    })
    expect(out.recs.map((r: { id: string; parts: unknown[] }) => [r.id, r.parts.length])).toEqual([
      ['mk-2026-12-20-isha', 1],
      ['mk-2026-12-20-isha', 0],
    ])
    expect(out.videos.map((v: { yt: string; mu: string }) => [v.yt, v.mu])).toEqual([
      ['LE5hEAY6JUI', 'ali-ahmed-mulla'],
      ['tUu09ibQIOU', 'md-adil-katib'],
    ])
    expect(out.weeks).toHaveLength(1)
  })

  it('asks again with ?again when the copy is STALE, as their site does', async () => {
    const { f, asked } = stub(reply({ recs: many({ d: '2026-12-19' }), weeks: [WEEK] }, { 'x-nextjs-cache': 'STALE' }), reply({ recs: many(), weeks: [WEEK] }))
    const out = await fetchRecent(f)
    expect(asked).toEqual(['https://haramain.info/api/recent/', 'https://haramain.info/api/recent/?again'])
    expect(out.recs[0].d).toBe('2026-12-20')
  })

  it('asks again when the answer has no recordings, and keeps a full first answer over an empty second', async () => {
    const empty = stub(reply({ recs: [], weeks: [WEEK] }), reply({ recs: many(), weeks: [WEEK] }))
    expect((await fetchRecent(empty.f)).recs).toHaveLength(30)
    const stale = stub(reply({ recs: many() }, { 'x-nextjs-cache': 'STALE' }), reply({ recs: [] }))
    expect((await fetchRecent(stale.f)).recs).toHaveLength(30)
    const once = stub(reply({ recs: many(), weeks: [{ c: 'mk', from: '2026-12-20', to: '2026-12-26' }] }, { 'x-nextjs-cache': 'HIT' }))
    await fetchRecent(once.f)
    expect(once.asked).toHaveLength(1)
  })

  it('falls back to the feed in the home page when the API has no recordings or hardly any', async () => {
    const payload = JSON.stringify(`0:["$","$Le",null,{"recent":{"recs":${JSON.stringify([REC, ADHAN])},"streams":{},"schedule":${JSON.stringify([WEEK])}},"children":[]}]`)
    const html = `<html><script>self.__next_f.push([1,"0:hello"])</script><script>self.__next_f.push([1,${payload}])</script></html>`
    expect(recentFromHome(html).weeks).toHaveLength(1)
    const { f, asked } = stub(reply({ recs: [], weeks: [] }), reply({ recs: [] }), new Response(html))
    const out = await fetchRecent(f)
    expect(asked[2]).toBe('https://haramain.info/')
    expect([out.recs.length, out.videos.length, out.weeks.length]).toEqual([1, 1, 1])
    const short = await fetchRecent(stub(reply({ recs: [{ ...REC, d: '2026-12-21' }], weeks: [WEEK] }), new Response(html)).f)
    expect(short.recs.map((r: { id: string }) => r.id)).toEqual(['mk-2026-12-21-isha', REC.id])
  })

  it('an empty answer does not wipe the days: the last good one stands, with the newer schedule', () => {
    const last = clean({ recs: [REC], weeks: [] })
    const fresh = clean({ recs: [], weeks: [WEEK] })
    const out = withLastGood(fresh, last)
    expect(out.held).toBe(true)
    expect(out.recs).toHaveLength(1)
    expect(out.weeks).toHaveLength(1)
    expect(withLastGood(clean({ recs: [REC] }), null).held).toBeUndefined()
  })

  it('fills a short answer from the last good copy, the new one first, and lets what is older than ten days go', () => {
    const at = (d: string) => ({ ...REC, id: `mk-${d}-isha`, d })
    const last = clean({ recs: [at('2026-12-22'), at('2026-12-21'), at('2026-12-10')], weeks: [WEEK] })
    const out = withLastGood(clean({ recs: [at('2026-12-23'), at('2026-12-22')], weeks: [] }), last)
    expect(out.recs.map((r: { d: string }) => r.d)).toEqual(['2026-12-23', '2026-12-22', '2026-12-21'])
    expect(out.weeks).toHaveLength(1)
  })

  it('takes a prayer the blog has first, under the imam the file is named for, and never one it cannot name', () => {
    const body = clean({ recs: [REC], weeks: [WEEK] })
    const post = (file: string, over = {}) => ({ date: '2026-12-21', place: 'makkah', prayer: 'fajr', imam: 'Sheikh', passage: 'An-Nisa 170-176', surahs: [4], url: `https://mirrors.quranicaudio.com/haramain/2026/12/makkah/${file}`, ...over })
    const out = withPosts(body, [
      post('SheikhBadr_al_Turki_Fajr-2026-12-21.mp3'),
      post('SheikhSomeone_Isha-2026-12-21.mp3', { prayer: 'isha' }),
      post('SheikhBadr_al_Turki_Isha-2026-12-20.mp3', { date: '2026-12-20', prayer: 'isha' }),
    ])
    expect(out.recs.map((r: { id: string }) => r.id)).toEqual(['mk-2026-12-21-fajr', 'mk-2026-12-20-isha'])
    expect([out.recs[0].im, out.recs[0].s, out.recs[0].parts[0].u]).toEqual([['turki'], [[4, '170-176']], '2026/12/makkah/SheikhBadr_al_Turki_Fajr-2026-12-21.mp3'])
    expect(withPosts(body, [])).toBe(body)
  })

  it("merges the live feed into a day's Blogger posts, one of each prayer, the feed's version winning", () => {
    const recs = clean({
      recs: [
        REC,
        { ...REC, id: 'x', p: 'dhuhr', im: ['turki'] },
        { ...REC, p: 'taraweeh', parts: [{ im: 'turki', u: 'a.mp3', l: '1st 4 Rakah' }, { im: 'sudais', u: 'b.mp3', l: 'Witr' }] },
      ],
    }).recs
    const live = recsToPrayers(recs, '2026-12-20')
    const feed = [
      { date: '2026-12-20', place: 'makkah', prayer: 'isha', imam: 'Sheikh Badr Al Turki', passage: 'Al-Maidah 15-19', surahs: [5], url: 'https://mirrors.quranicaudio.com/haramain/x.mp3' },
      { date: '2026-12-20', place: 'makkah', prayer: 'fajr', imam: 'Sheikh Juhany', passage: "Al-Ma'idah 109-120", surahs: [5], url: 'https://mirrors.quranicaudio.com/haramain/f.mp3' },
      { date: '2026-12-20', place: 'madinah', prayer: 'isha', imam: 'Sheikh Qaasim', passage: 'Luqman 12-19', surahs: [31], url: 'https://mirrors.quranicaudio.com/haramain/q.mp3' },
    ]
    const out = mergePrayers(feed, live)
    const keys = out.map((p: { place: string; prayer: string; n?: number }) => `${p.place}-${p.prayer}${p.n ? `#${p.n}` : ''}`).sort()
    expect(keys).toEqual(['madinah-isha', 'makkah-dhuhr', 'makkah-fajr', 'makkah-isha', 'makkah-taraweeh#1', 'makkah-taraweeh#2'])
    const silent = clean({ recs: [{ id: 'mk-2026-12-20-dhuhr', c: 'mk', p: 'dhuhr', d: '2026-12-20', im: ['turki'], s: [], parts: [], yt: '_QWkoVqjNQs' }] }).recs
    expect(recsToPrayers(silent, '2026-12-20')).toEqual([])
    expect(recsToVideos(silent, '2026-12-20')).toEqual([{ date: '2026-12-20', place: 'makkah', prayer: 'dhuhr', imam: 'Sheikh Badr Al Turki', imamId: 'turki', yt: '_QWkoVqjNQs' }])
    const isha = out.find((p: { place: string; prayer: string }) => p.place === 'makkah' && p.prayer === 'isha')
    expect(isha.imamId).toBe('turki')
    expect(isha.url).toBe('https://mirrors.quranicaudio.com/haramain/2026/12/makkah/SheikhBadr_al_Turki_Isha-2026-12-20.mp3')
  })
})

describe('Ramadan nights on the Blogger feed (worker/src/salah.js)', () => {
  it('places a night on the evening before its Ramadan day', () => {
    expect(nightDate(1446, 12, '2025-03-12T06:00:00+03:00')).toBe('2025-03-11')
    expect(nightDate(1446, 28, '2025-03-29T06:33:00+03:00')).toBe('2025-03-27')
    expect(nightDate(1446, 1, '2025-03-01T10:00:00+03:00')).toBe('2025-02-28')
  })

  it('reads a 1446 night: each part with its imam, passage and the audio with the takbeer', () => {
    const html =
      '1st 6 Rakah led by Sheikh Baleelah<br/>Surah A’raaf: Ayaah 142-200<br/><a href="http://archive.org/download/r/12first_notakbeer.mp3">Download Audio: 128kbps w/out Takbeer</a> <a href="http://archive.org/download/r/12first.mp3">Download Audio: 128kbps w/ Takbeer</a> HD: ~~~~~~~~~~ Last 4 Rakah led by Sheikh Badr<br/>Surahs A’raaf: Ayaah 201-206 &amp; Anfaal: 1-40 <a href="http://archive.org/download/r/12last.mp3">Download</a> HD: Witr led by Sheikh Badr<br/>Surahs Duha, Qadr &amp; Ikhlaas <a href="http://archive.org/download/r/12witr.mp3">Download Audio: 128kbps</a>'
    const out = parseNight('Makkah Taraweeh 1446 - Night 12', html, '2025-03-12T05:00:00+03:00')
    expect(out.map((p: { part: string; imam: string; surahs: number[]; url: string; date: string; prayer: string }) => [p.date, p.prayer, p.part, p.imam, p.surahs, p.url])).toEqual([
      ['2025-03-11', 'taraweeh', '1st 6 Rakah', 'Sheikh Baleelah', [7], 'https://archive.org/download/r/12first.mp3'],
      ['2025-03-11', 'taraweeh', 'Last 4 Rakah', 'Sheikh Badr', [7, 8], 'https://archive.org/download/r/12last.mp3'],
      ['2025-03-11', 'taraweeh', 'Witr', 'Sheikh Badr', [93, 97, 112], 'https://archive.org/download/r/12witr.mp3'],
    ])
  })

  it("reads a 1447 night, its passage written once above the parts, and Tahajjud's ranges", () => {
    const html =
      'Suras Nuh through Mutaffifeen<br/>1st 6 Rakah led by Sheikh Mu\'ayqali <a href="https://mirrors.quranicaudio.com/haramain/2026/03/makkah/SheikhMaahir_TahajjudFirst6Rakah-2026-03-16.mp3">Download Audio: 128kbps</a> HD: ~~~~~ Last 4 Rakah led by Sheikh Baleela <a href="https://mirrors.quranicaudio.com/haramain/2026/03/makkah/SheikhBaleela_TahajjudLast4Rakah-2026-03-16.mp3">Download</a>'
    const out = parseNight('Makkah Tahajjud - Night 28 ~ Mar 16th, 2026', html, '2026-03-17T13:19:50+03:00')
    expect(out.map((p: { date: string; prayer: string; n: number; surahs: number[] }) => [p.date, p.prayer, p.n, p.surahs])).toEqual([
      ['2026-03-16', 'tahajjud', 1, [71, 83]],
      ['2026-03-16', 'tahajjud', 2, [71, 83]],
    ])
  })

  it('dates a Ramadan post titled by its Hijri day, or by a short month', () => {
    const body = (u: string) => `<b>Makkah Isha</b> (Surah Al-Fath 1-10)<br/>Sheikh Baleelah <a href="${u}">Download 128kbps Audio</a>`
    const a = parsePost("Makkah 'Isha - 27th Ramadan 1446", body('https://archive.org/download/x/isha.mp3'), '2025-03-27T23:00:00+03:00')
    expect(a?.date).toBe('2025-03-27')
    const b = parsePost('Makkah Isha - 13th Ramadan - 1st Mar 2026', body('https://mirrors.quranicaudio.com/haramain/2026/03/makkah/i.mp3'))
    expect(b?.date).toBe('2026-03-01')
  })
})
