import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { getDB } from '../src/db'
import { putBack, whatIsHere } from '../src/storage/ownCopy'

beforeEach(() => localStorage.clear())

it('an offline session is told without the notes that belong to the phone', async () => {
  const db = await getDB()
  await db.put('prefs', { surah: 18 }, 'position')
  localStorage.setItem('mushaf:v2-name', 'A')
  localStorage.setItem('mushaf:from-preview', '1')
  localStorage.setItem('other', 'x')
  const k = await whatIsHere(db)
  expect(k.ls).toEqual({ 'mushaf:v2-name': 'A' })
  expect(k.db.prefs).toEqual([['position', { surah: 18 }]])
})

it('it is put back, what is already here wins, and the app is told only in the live site', async () => {
  const db = await getDB()
  await db.put('pages', { page: 1, here: true }, 1)
  const sent: string[] = []
  const w = window as unknown as { MushafNative?: unknown; MauizaKept?: unknown }
  for (const own of [true, false]) {
    w.MushafNative = { ready: true, own, postMessage: (m: string) => sent.push(JSON.parse(m).kind) }
    w.MauizaKept = { ls: {}, db: { pages: [[1, { page: 1 }], [2, { page: 2 }]] } }
    await putBack(db)
    expect(sent).toEqual(own ? [] : ['kept'])
  }
  expect([await db.get('pages', 1), await db.get('pages', 2)]).toEqual([{ page: 1, here: true }, { page: 2 }])
  delete w.MushafNative
})
