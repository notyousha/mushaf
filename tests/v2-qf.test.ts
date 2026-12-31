import { describe, expect, it, vi } from 'vitest'
import { indoAsked, indoPage, indoWords, loadQf, paletteOf, qfPageOf, rowsOf, type QfWord } from '../src/v2/qf'

const w = (k: string): QfWord => ({ k, g: 'x', t: 'x' })

describe('rowsOf: empty lines are heading slots', () => {
  it('name then bismillah above a surah, nothing for At-Tawbah but its name', () => {
    const lines = new Map([
      [1, [w('8:75:1')]],
      [3, [w('9:1:1')]],
      [6, [w('10:1:1')]],
    ])
    const kinds = rowsOf(lines, 6).map((r) => (r.kind === 'name' ? `name${r.surah}` : r.kind))
    expect(kinds).toEqual(['words', 'name9', 'words', 'name10', 'bismillah', 'words'])
  })
  it('a slot at the foot names the surah overleaf, and none after An-Nas', () => {
    expect(rowsOf(new Map([[1, [w('2:286:1')]]]), 2)[1]).toEqual({ kind: 'name', surah: 3 })
    expect(rowsOf(new Map([[1, [w('114:6:1')]]]), 2)[1]).toEqual({ kind: 'blank' })
  })
})

describe('loadQf', () => {
  // The API types 2:181's ayah number (١٨١) as a word; Recite would wait for it forever.
  it('never gives an ayah number a word key', async () => {
    const words = [
      { position: 13, char_type_name: 'word', code_v2: 'a', line_number: 15, text_uthmani: 'عَلِيمٌۭ' },
      { position: 14, char_type_name: 'word', code_v2: 'b', line_number: 15, text_uthmani: '١٨١' },
    ]
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ verses: [{ verse_key: '2:181', words }], pagination: { next_page: null } }))))
    const p = await loadQf('v4', 27)
    vi.unstubAllGlobals()
    const keys = p.rows.flatMap((r) => (r.kind === 'words' ? r.words.map((x) => x.k) : []))
    expect(keys).toEqual(['2:181:13', undefined])
  })
})

describe('the IndoPak 16-line print', () => {
  it('has the name and the bismillah on one line, and no name at the foot of a page', () => {
    const lines = new Map([[1, [w('29:69:1')]], [3, [w('30:1:1')]], [6, [w('31:1:1')]], [8, [w('9:1:1')]]])
    expect(rowsOf(lines, 9, 1, true).map((r) => (r.kind === 'name' ? `${r.surah}${r.bism ? '+' : ''}` : r.kind))).toEqual(['words', '30+', 'words', '31', 'bismillah', 'words', '9', 'words', 'blank'])
  })
  it('keeps only the words of an ayah that are on the page, and finds the page of each', async () => {
    // 30:6 starts at the foot of page 364 and ends on 365.
    const words = [1, 2, 3, 4].map((position) => ({ position, char_type_name: 'word', page_number: position < 3 ? 364 : 365, line_number: position < 3 ? 15 : 1, text_indopak_nastaleeq: 'x', text_uthmani: 'x' }))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ verses: [{ verse_key: '30:6', words }], pagination: { next_page: null } }))))
    const p = await loadQf('indopak16', 364)
    expect([p.first, p.last, p.rows.length]).toEqual(['30:6:1', '30:6:2', 16])
    expect(await qfPageOf('indopak16', '30:6:3', 364)).toBe(365)
    expect(await qfPageOf('indopak16', '30:6', 365)).toBe(364)
    vi.unstubAllGlobals()
  })
})

describe('without internet', () => {
  it('still says which King Fahd page an ayah is on, so a recitation can turn to it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))))
    await expect(qfPageOf('v4', '106:1:1', 602)).resolves.toBe(602)
    vi.unstubAllGlobals()
  })
})

it('keeps the IndoPak words of a page by word, and an ayah\'s pause signs without its number', async () => {
  const code = (...c: number[]) => String.fromCodePoint(...c)
  const words = [
    { position: 1, char_type_name: 'word', line_number: 1, text_uthmani: 'x', text_indopak_nastaleeq: 'one' },
    { position: 2, char_type_name: 'end', line_number: 1, text_uthmani: 'x', text_indopak_nastaleeq: code(0x6df, 0x6da, 0xf500) },
  ]
  vi.stubGlobal('fetch', vi.fn(async (u: string) => new Response(JSON.stringify(String(u).includes('by_page') ? { verses: [{ verse_key: '2:6', words }], pagination: { next_page: null } } : {}))))
  Object.defineProperty(document, 'fonts', { value: { load: async () => [1] }, configurable: true })
  await indoPage(3)
  vi.unstubAllGlobals()
  expect(indoAsked(3)).toBe(true)
  expect(indoWords.get('2:6:1')).toBe('one')
  expect(indoWords.get('2:6')).toBe(code(0x6da))
})

describe('the rules for all 604 pages', () => {
  // Written out for every line and every tinted word, they took a third of a second of each page opened on a slow phone.
  it('are written once for a colour, not at each asking', () => {
    const ask = (n: number) => paletteOf(n, false, 'light', '#123456', '#fedcba')
    const sheets = document.head.querySelectorAll('style').length
    const first = ask(1)
    expect(document.head.querySelectorAll('style').length).toBe(sheets + 1)
    const from = vi.spyOn(Array, 'from')
    const names = [1, 2, 604].map(ask)
    const written = from.mock.calls.length
    from.mockRestore()
    expect(written).toBe(0)
    expect(names[0]).toBe(first)
    expect(new Set(names).size).toBe(3)
    expect(document.head.querySelectorAll('style').length).toBe(sheets + 1)
    expect([...document.head.querySelectorAll('style')].at(-1)!.textContent).toContain(`@font-palette-values ${names[2]}{`)
  })
})
