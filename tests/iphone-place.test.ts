import { beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { canRemind, placeNow, remindIphone } from '../src/native/iphone'
import { plainQf } from '../src/v2/qf'
import { LAST_AYAH_KEY, LAST_READ_KEY } from '../src/v2/stopped'

const w = window as { MushafNative?: { ready: boolean; remind?: unknown; postMessage: (m: string) => void } }
beforeEach(() => localStorage.clear())

it('the widget is told nothing before a page has been read', async () => expect(await placeNow()).toBeNull())

it('goes on from the ayah kept, and from the first to begin on the page when that ayah is elsewhere', async () => {
  localStorage.setItem(LAST_READ_KEY, '305')
  localStorage.setItem(LAST_AYAH_KEY, '19:1')
  expect(await placeNow()).toMatchObject({ page: 305, surah: 19, ayah: 1 })
  localStorage.setItem(LAST_READ_KEY, '2')
  expect(await placeNow()).toMatchObject({ page: 2, surah: 2, ayah: 1 })
}, 30_000)

it('every surah but two has the basmala set before its first ayah, four words, as the widget expects', () => {
  const all: Record<string, string[]> = JSON.parse(readFileSync('data/quran-text.json', 'utf8'))
  const bare = (s: string) => s.replace(/[^\u0621-\u064a\u0671 ]/g, '')
  const four = bare(all['1'][0])
  for (let s = 2; s <= 114; s++) expect(bare(all[s][0].split(' ').slice(0, 4).join(' ')) === four, String(s)).toBe(s !== 9)
})

it('a reminder is kept only once the iPhone allows it', async () => {
  const sent: string[] = []
  w.MushafNative = { ready: true, postMessage: (m) => sent.push(m) }
  expect(canRemind()).toBe(false)
  w.MushafNative.remind = true
  expect(canRemind()).toBe(true)
  for (const ok of [false, true]) {
    const said = remindIphone(1200)
    ;(w.MushafNative.remind as (a: boolean) => void)(ok)
    expect(await said).toBe(ok)
    expect(localStorage.getItem('mushaf:v2-reminder')).toBe(ok ? '1200' : null)
  }
  expect(JSON.parse(sent[0])).toEqual({ kind: 'remind', payload: 1200 })
  delete w.MushafNative
  vi.restoreAllMocks()
})

it('without internet Home has its ayah from the text in the app, letter for letter', async () => {
  const { page } = await plainQf(305)
  expect([page.first.split(':').slice(0, 2).join(':'), page.n]).toEqual(['19:1', 305])
  const all: Record<string, string[]> = JSON.parse(readFileSync('data/quran-text.json', 'utf8'))
  const said = page.rows.flatMap((r) => (r.kind === 'words' ? r.words : [])).filter((w) => w.k?.startsWith('19:3:')).map((w) => w.t)
  expect(said.join(' ')).toBe(all['19'][2])
}, 30_000)
