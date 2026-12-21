import { describe, expect, it } from 'vitest'
import catalog from '../data/catalog.json'
import { qdcAudioUrl, qdcSurah } from '../src/mushaf/data'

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
