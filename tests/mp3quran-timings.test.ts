import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSurahTimings, timingGranularity } from '../src/mushaf/data'

afterEach(() => vi.unstubAllGlobals())

describe('mp3quran ayah timings, fetched per surah', () => {
  it('merges a checked surah, dropping the opening (ayah 0)', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify([{ ayah: 0, start_time: 0 }, { ayah: 1, start_time: 900 }, { ayah: 2, start_time: 4100 }])))
    vi.stubGlobal('fetch', fetch)
    const t = await loadSurahTimings('muhanna', 112)
    expect(fetch).toHaveBeenCalledWith('https://www.mp3quran.net/api/v3/ayat_timing?surah=112&read=159')
    expect(t?.surahs['112']).toEqual([[1, [900]], [2, [4100]]])
    expect(timingGranularity('muhanna', 112)).toBe('ayah')
  })
  it('never fetches a surah that failed the check', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const t = await loadSurahTimings('qatami', 89)
    expect(fetch).not.toHaveBeenCalled()
    expect(t?.surahs['89']).toBeUndefined()
  })
})
