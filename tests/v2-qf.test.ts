import { describe, expect, it, vi } from 'vitest'
import { loadQf, qfPageOf, rowsOf, type QfWord } from '../src/v2/qf'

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

describe('without internet', () => {
  it('still says which King Fahd page an ayah is on, so a recitation can turn to it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))))
    await expect(qfPageOf('v4', '106:1:1', 602)).resolves.toBe(602)
    vi.unstubAllGlobals()
  })
})
