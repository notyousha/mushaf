// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import catalog from '../data/catalog.json'
import type { Layout } from '../src/mushaf/data'
import { OutOfSpaceError } from '../src/download/chunked'
import { aboutOf, leadOf } from '../src/v2/bios'
import { pauseDownloads, restoreDownloads, saveAll, stopAll, untilSaved } from '../src/v2/downloads'
import { TranslationView } from '../src/v2/TranslationView'
import type { Reciter } from '../src/catalog/types'
import { lsKey } from '../src/storage/ns'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const on = () => new AbortController().signal

describe('a download on a bad connection', () => {
  it('waits out dropped connections and finishes', async () => {
    let n = 0
    expect(await untilSaved(async () => (++n < 4 ? Promise.reject(new TypeError('Failed to fetch')) : 'ok'), on(), 1)).toBe('ok')
    expect(n).toBe(4)
  })
  it('does not count tries while the phone is offline', async () => {
    const line = vi.spyOn(navigator, 'onLine', 'get')
    let n = 0
    // Drops nine times with the signal gone each time, back a moment later.
    const run = async () => {
      if (++n >= 10) return 'ok'
      line.mockReturnValueOnce(false)
      throw new TypeError('Failed to fetch')
    }
    line.mockReturnValue(true)
    expect(await untilSaved(run, on(), 1)).toBe('ok')
    line.mockRestore()
  })
  it('gives up at once on a missing file or a full disk', async () => {
    for (const e of [new Error('HTTP 404 for x'), new OutOfSpaceError()]) {
      const run = vi.fn(async () => Promise.reject(e))
      await expect(untilSaved(run, on(), 1)).rejects.toBe(e)
      expect(run).toHaveBeenCalledTimes(1)
    }
  })
})

describe('the waiting line', () => {
  it('is remembered, and a stopped recording leaves it', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    const r = { id: 'x', surahs: [1, 2, 3].map((surah) => ({ surah, url: `https://a.test/${surah}.mp3`, bytes: 10 })) } as unknown as Reciter
    restoreDownloads(new Map())
    expect(await saveAll(r)).toEqual({ ok: true })
    pauseDownloads()
    const kept = () => JSON.parse(localStorage.getItem(lsKey('v2-dl-queue'))!)
    expect(kept().paused).toBe(true)
    expect(kept().jobs.map((j: [string, number]) => j[1]).sort()).toEqual([1, 2, 3])
    stopAll('x')
    await vi.waitFor(() => expect(kept().jobs).toEqual([]))
    vi.unstubAllGlobals()
  })
})

describe('biographies', () => {
  it('every studio reciter has one, with a short lead', () => {
    for (const r of catalog.reciters.filter((x) => !/^(makkah|madinah|nabawi)-\d/.test(x.id))) {
      const a = aboutOf(r.id, r.name)
      expect(a, r.id).toBeTruthy()
      expect(a!.lead.length, `${r.id}: ${a!.lead}`).toBeLessThanOrEqual(260)
    }
  })
  it('splits after one or two sentences', () => {
    expect(leadOf('One. Two. Three.')).toEqual(['One. Two.', 'Three.'])
    expect(leadOf('One.')).toEqual(['One.', ''])
  })
})

describe('the translation view', () => {
  it('shows each ayah with its reference, meaning, menu and page number', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ '1:1': 'In the name', '1:2': 'All praise' }) })))
    const layout = { pages: Array.from({ length: 604 }, (_, i) => [{ n: 1, w: [['a', `${i + 1}:1:1`], ['١', null], ['b', `${i + 1}:2:1`], ['٢', null]] }]) } as unknown as Layout
    const div = document.createElement('div')
    document.body.append(div)
    const root = createRoot(div)
    const onMenu = vi.fn()
    await act(async () => root.render(<TranslationView layout={layout} page={5} jump={0} size={30} meaning="en-sahih" current={null} ayahNow={null} onPage={() => {}} onMenu={onMenu} heading={(n) => `Surah ${n}`} />))
    const pages = () => [...div.querySelectorAll<HTMLElement>('[data-page]')].map((e) => e.dataset.page)
    // The page asked for is there at once; those beside it follow when it has settled.
    expect(pages()).toEqual(['5'])
    await act(async () => new Promise((r) => setTimeout(r, 300)))
    await act(async () => new Promise((r) => setTimeout(r, 300)))
    expect(pages()).toEqual(['4', '5', '6'])
    expect(div.querySelector('[data-page="5"] .vs-ref')?.textContent).toBe('5:1')
    expect(div.querySelector('[data-page="5"] .tv-foot b')?.textContent).toBe('Page 5')
    await act(async () => div.querySelector<HTMLElement>('[data-page="5"] .vs-more')!.click())
    expect(onMenu).toHaveBeenCalledWith(5, 1, expect.any(Boolean))
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  })
})
