// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { lsKey } from '../src/storage/ns'
import { backupFile, restoreBackup } from '../src/v2/me'

const file = (x: unknown) => {
  const text = typeof x === 'string' ? x : JSON.stringify(x)
  return { size: text.length, text: async () => text } as unknown as File
}
const made = (data: Record<string, unknown>, more = {}) => file({ kind: 'al-mauiza-backup', version: 1, made: '2026-11-01T00:00:00Z', data, ...more })
const all = () => JSON.stringify(Object.entries(localStorage).sort())

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(lsKey('v2-finished-pages'), '[1,2,3]')
  localStorage.setItem(lsKey('v2-khatm'), '40')
})

it('refuses what is not a copy, and changes nothing', async () => {
  const was = all()
  for (const bad of ['', 'null', '[]', '{"kind":', '<html>', {}, { kind: 'al-mauiza-backup', version: 2, data: { 'v2-khatm': '600' } }, { kind: 'other', version: 1, data: {} }]) {
    await expect(restoreBackup(file(bad))).rejects.toThrow()
    expect(all()).toBe(was)
  }
  await expect(restoreBackup({ size: 6e6, text: async () => '' } as unknown as File)).rejects.toThrow()
})

it('takes nothing away for a file of ours that is damaged inside', async () => {
  await restoreBackup(made({ 'v2-finished-pages': '{broken', 'v2-khatm': 'NaN', 'not-ours': '"x"', __proto__: '1' }, { position: { reciterId: 5, surah: 900, seconds: -1 } }))
  expect(JSON.parse(localStorage.getItem(lsKey('v2-finished-pages'))!)).toEqual([1, 2, 3])
  expect(localStorage.getItem(lsKey('v2-khatm'))).toBe('40')
  expect(localStorage.getItem(lsKey('not-ours'))).toBeNull()
})

it('brings an older phone into a newer one, twice over without harm', async () => {
  const copy = made({ 'v2-finished-pages': '[1,2,3]', 'v2-khatm': '40', 'v2-days': '["2026-10-01"]' })
  localStorage.clear()
  localStorage.setItem(lsKey('v2-finished-pages'), '[3,9]')
  for (let i = 0; i < 2; i++) {
    await restoreBackup(copy)
    expect(JSON.parse(localStorage.getItem(lsKey('v2-finished-pages'))!)).toEqual([1, 2, 3, 9])
    expect(JSON.parse(localStorage.getItem(lsKey('v2-khatm'))!)).toBe(40)
    expect(JSON.parse(localStorage.getItem(lsKey('v2-days'))!)).toEqual(['2026-10-01'])
  }
})

it('carries the single bookmark of before, and does not hide it on the device a copy is brought to', async () => {
  localStorage.clear()
  localStorage.setItem(lsKey('v2-bookmark'), '77')
  localStorage.setItem(lsKey('v2-tafsir'), 'x')
  // jsdom's files have no text() of their own.
  const text = await new Response(await new Promise<ArrayBuffer>((ok, no) => {
    void backupFile().then((made) => {
      const r = new FileReader()
      r.onload = () => ok(r.result as ArrayBuffer)
      r.onerror = no
      r.readAsArrayBuffer(made)
    }, no)
  })).text()
  const copy = { size: text.length, text: async () => text } as File
  expect(JSON.parse(text).data).toMatchObject({ 'v2-tafsir': 'x' })
  localStorage.clear()
  localStorage.setItem(lsKey('v2-bookmark'), '5')
  await restoreBackup(copy)
  expect(JSON.parse(localStorage.getItem(lsKey('v2-bookmarks'))!).map((b: { page: number }) => b.page).sort()).toEqual([5, 77])
})
