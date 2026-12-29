import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSurahTimings, mp3quranWords, timingGranularity } from '../src/mushaf/data'

vi.setConfig({ testTimeout: 30_000 }) // The first to ask loads the printed page.
afterEach(() => vi.unstubAllGlobals())

const V4 = 'https://api.mp3quran.net/v4/recitations/'
const V3 = 'https://www.mp3quran.net/api/v3/ayat_timing'
/** Al-Ikhlas as API v4 sends it: 4, 2, 4 and 5 words, 100 ms each. */
const ikhlas = [4, 2, 4, 5].flatMap((n, a) => Array.from({ length: n }, (_, w) => [a + 1, w + 1, (a * 10 + w) * 100, (a * 10 + w) * 100 + 90, 1]))
const answers = (v4: () => Response) =>
  vi.fn(async (url: string) => (url.startsWith(V4) ? v4() : new Response(JSON.stringify([{ ayah: 0, start_time: 0 }, { ayah: 1, start_time: 900 }, { ayah: 2, start_time: 4100 }]))))

describe('mp3quran timings, fetched per surah', () => {
  it('follows by the word when every printed word has a time', async () => {
    const fetch = answers(() => new Response(JSON.stringify({ data: { words: ikhlas } })))
    vi.stubGlobal('fetch', fetch)
    const t = await loadSurahTimings('maasrawi', 112)
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([`${V4}ahmad-masarawi/r1/surahs/112/word-timings`])
    expect(t?.surahs['112'][1]).toEqual([2, [1000, 1100]])
    expect(timingGranularity('maasrawi', 112)).toBe('word')
  })
  it('follows by the ayah when a word is missing or the server fails, dropping the opening (ayah 0)', async () => {
    for (const [id, v4] of [['muhanna', () => new Response(JSON.stringify({ data: { words: ikhlas.slice(1) } }))], ['bukhatir', () => new Response('', { status: 503 })]] as const) {
      const fetch = answers(v4)
      vi.stubGlobal('fetch', fetch)
      const t = await loadSurahTimings(id, 112)
      expect(String(fetch.mock.calls[1][0])).toContain(`${V3}?surah=112&read=`)
      expect(t?.surahs['112']).toEqual([[1, [900]], [2, [4100]]])
      expect(timingGranularity(id, 112)).toBe('ayah')
    }
  })
  it('keeps our own ayah times when the words cannot be had, and takes the words when they can', async () => {
    vi.stubGlobal('fetch', answers(() => new Response('', { status: 503 })))
    expect((await loadSurahTimings('ajmy', 112))?.surahs['112']).toHaveLength(4)
    expect(timingGranularity('ajmy', 112)).toBe('ayah')
    vi.stubGlobal('fetch', answers(() => new Response(JSON.stringify({ data: { words: ikhlas } }))))
    expect((await loadSurahTimings('ajmy', 112))?.surahs['112'][1]).toEqual([2, [1000, 1100]])
    expect(timingGranularity('ajmy', 112)).toBe('word')
  })
  it('never asks for the ayahs of a surah that failed the check', async () => {
    const fetch = answers(() => new Response('', { status: 404 }))
    vi.stubGlobal('fetch', fetch)
    const t = await loadSurahTimings('qatami', 89)
    expect(fetch.mock.calls.some((c) => String(c[0]).startsWith(V3))).toBe(false)
    expect(t?.surahs['89']).toBeUndefined()
  })
  it('asks again later when there is nothing else to follow by', async () => {
    vi.stubGlobal('fetch', answers(() => new Response('', { status: 503 })))
    await expect(loadSurahTimings('qurashi', 112)).rejects.toThrow('503')
  })
})

describe('a surah of word times', () => {
  it('keeps the first start of a word gone back to', () => expect(mp3quranWords([[1, 1, 0], [1, 2, 500], [1, 1, 900], [1, 2, 1300]], 200, [2])).toEqual([[1, [0, 500]]]))
  it('is refused with a word missing, a word over, or times that fall', () => {
    expect(mp3quranWords([[1, 1, 0]], 200, [2])).toBeNull()
    expect(mp3quranWords([[1, 1, 0], [1, 2, 5], [1, 3, 9]], 200, [2])).toBeNull()
    expect(mp3quranWords([[1, 1, 900], [1, 2, 500]], 200, [2])).toBeNull()
  })
  it('joins what our page prints as one word', () => {
    // 37:130 alone, in a surah made short: theirs has four words where the page has three.
    const counts = Array(130).fill(1)
    counts[129] = 3
    const words = counts.slice(0, 129).map((_, a) => [a + 1, 1, a]).concat([[130, 1, 200], [130, 2, 210], [130, 3, 220], [130, 4, 230]])
    expect(mp3quranWords(words, 37, counts)?.[129]).toEqual([130, [200, 210, 220]])
  })
  it('joins only where the page does print one', () => {
    const page = readFileSync('data/timings-burhaji-nabawi.json', 'utf8')
    const n = (s: number, a: number) => JSON.parse(page).surahs[s][a - 1][1].length
    expect([n(2, 181), n(8, 6), n(13, 37), n(37, 130)]).toEqual([13, 11, 19, 3])
  })
})
