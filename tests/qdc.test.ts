import { describe, expect, it } from 'vitest'
import catalog from '../data/catalog.json'
import { loadSurahTimings, qdcAudioUrl, qdcAyahs, qdcSurah, qdcWords, timedReader, timingGranularity, wordSchedule } from '../src/mushaf/data'

const URL = 'https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/114.mp3'
const file = (verse_timings: { verse_key: string; segments: number[][] }[], audio_url = URL) => ({ audio_url, verse_timings })

describe('QDC word timings (Quran Foundation chapter files)', () => {
  it('reads first starts per word, dropping entries without times and keeping the first start of a repeat', () => {
    const rows = qdcSurah(
      file([
        { verse_key: '114:1', segments: [[1, 0, 500], [1], [2, 500, 900], [3, 900, 1400]] },
        // Husary 2:2 style: word 2 read again.
        { verse_key: '114:2', segments: [[1, 1500, 1900], [2, 1900, 2300], [2, 2320, 2700], [3, 2700, 3000]] },
      ]),
      URL,
      114,
    )
    expect(rows).toEqual([
      [1, [0, 500, 900]],
      [2, [1500, 1900, 2700]],
    ])
  })

  it('shows nothing for a file other than the one we play', () => {
    expect(qdcSurah(file([{ verse_key: '114:1', segments: [[1, 0, 500]] }], 'https://example.org/114.mp3'), URL, 114)).toBeNull()
  })

  it('shows nothing when a word has no time (Minshawi 9:15 lacks word 1)', () => {
    expect(qdcSurah(file([{ verse_key: '114:1', segments: [[2, 0, 500], [3, 500, 900]] }]), URL, 114)).toBeNull()
  })

  it('shows nothing when starts go backwards across ayahs, or an ayah is missing', () => {
    expect(
      qdcSurah(file([{ verse_key: '114:1', segments: [[1, 900, 1000]] }, { verse_key: '114:2', segments: [[1, 800, 1200]] }]), URL, 114),
    ).toBeNull()
    expect(qdcSurah(file([{ verse_key: '114:2', segments: [[1, 0, 500]] }]), URL, 114)).toBeNull()
  })

  it('every qdc-* catalog surah plays the exact file its timings were made for', () => {
    const qdc = (catalog as { reciters: { id: string; surahs: { surah: number; url: string }[] }[] }).reciters.filter((r) => r.id.startsWith('qdc-'))
    expect(qdc.map((r) => r.id).sort()).toEqual(['qdc-afasy', 'qdc-husary', 'qdc-minshawi', 'qdc-sudais'])
    for (const r of qdc) for (const s of r.surahs) expect(s.url).toBe(qdcAudioUrl(r.id, s.surah))
    // Our own copies of these sheikhs never get QDC timings.
    for (const id of ['afasy', 'sudais', 'husary', 'minshawi']) expect(qdcAudioUrl(id, 1)).toBeNull()
  })
})

describe('ayah starts, where a word has no time', () => {
  const at = (from: (number | undefined)[]) => ({ audio_url: URL, verse_timings: from.map((timestamp_from, i) => ({ verse_key: `114:${i + 1}`, timestamp_from, segments: [] })) })
  it('are read as they stand', () => expect(qdcAyahs(at([0, 900, 2000]), URL, 114)).toEqual([[1, [0]], [2, [900]], [3, [2000]]]))
  it('are refused for another file, out of order, or with one missing', () => {
    expect(qdcAyahs(at([0, 900]), 'https://example.org/114.mp3', 114)).toBeNull()
    expect(qdcAyahs(at([0, 900, 800]), URL, 114)).toBeNull()
    expect(qdcAyahs(at([0, undefined]), URL, 114)).toBeNull()
  })
  it('follow by ayah in a reciter timed by word, and a busy server is asked again', async () => {
    const real = globalThis.fetch
    let busy = true
    globalThis.fetch = (async () => (busy ? new Response('', { status: 429 }) : Response.json({ audio_files: [{ audio_url: qdcAudioUrl('qdc-afasy', 36), verse_timings: [{ verse_key: '36:1', timestamp_from: 5, segments: [[1, 5, 9]] }] }] }))) as typeof fetch
    try {
      await expect(loadSurahTimings('qdc-afasy', 36)).rejects.toThrow('429')
      busy = false
      const t = await loadSurahTimings('qdc-afasy', 36)
      expect(timingGranularity('qdc-afasy', 36)).toBe('ayah')
      expect(wordSchedule(t, 36)).toEqual([])
    } finally {
      globalThis.fetch = real
    }
  })
})

describe('who reads a slip out', () => {
  const load = (all: Record<string, [number, number[]][] | null>) => (async (id: string) => {
    if (!(id in all)) throw new Error('offline')
    return all[id] && { surahs: { 3: all[id] } }
  }) as never
  const whole: [number, number[]][] = [[1, [0]], [2, [900]]]
  const words: [number, number[]][] = [[1, [0, 400]], [2, [900, 1200, 1500]]]
  it('is the first whose words are timed, before one timed by ayah', async () =>
    expect((await timedReader(['a', 'b'], 3, 2, 3, load({ a: whole, b: words })))?.id).toBe('b'))
  it('is another reciter when the usual one has not that surah, or cannot be reached', async () =>
    expect((await timedReader(['a', 'gone', 'b', 'c'], 3, 2, 3, load({ a: null, b: whole, c: whole })))?.id).toBe('b'))
  it('is no one when none has the ayah', async () => expect(await timedReader(['a', 'gone'], 3, 7, 1, load({ a: whole }))).toBeNull())
})

describe('words timed in a surah where some are not', () => {
  const v = (a: number, from: number, segments: number[][]) => ({ verse_key: `3:${a}`, timestamp_from: from, segments })
  const file = { audio_url: 'x', verse_timings: [
    v(1, 0, [[1, 0, 400], [2, 400, 900]]),
    v(2, 900, [[1, 900, 1000], [2], [3, 1500, 1800]]), // the second has no time
    v(3, 2000, [[1, 2000, 2300], [2, 2300, 2600], [1, 2600, 2700], [2, 2700, 2900], [3, 2900, 3000]]), // said again
    v(4, 3000, [[1, 3000, 3100], [2, 3900, 4000]]), // runs into the next ayah
    v(5, 3800, [[1, 3700, 3900]]), // begins before its ayah
  ] }
  it('cost their own ayah only', () => expect(qdcWords(file)).toEqual([[1, [0, 400]], [3, [2000, 2300, 2900]]]))
  it('are used to read a slip out, while the page still follows by ayah', async () => {
    const surahs = { 3: [[1, [0]], [2, [900]], [3, [2000]]] as [number, number[]][] }
    const load = (async () => ({ surahs, words: { 3: qdcWords(file) } })) as never
    expect((await timedReader(['a'], 3, 3, 3, load))?.rows).toEqual([[1, [0, 400]], [2, [900]], [3, [2000, 2300, 2900]]])
    expect(surahs[3][2]).toEqual([3, [2000]])
  })
})
