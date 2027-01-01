import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { openDB } from 'idb'
import { getDB } from '../src/db'
import { carry } from '../src/storage/fromPreview'

// A tester's bookmarks and mistakes must still be there when the iPhone app moves to the live site.
it('copies what the preview kept, overwrites nothing, and runs once', async () => {
  const kept: Record<string, string> = {
    'mushaf-preview:v2-bookmark': '300',
    'mushaf-preview:v2-theme': 'dark',
    'mushaf-preview.remotelog': '[]',
    'mushaf-preview:v2-recite-model': '1',
    'mushaf:v2-theme': 'light',
  }
  for (const k in kept) localStorage.setItem(k, kept[k])
  const old = await openDB('mushaf-preview', 4, { upgrade: (d) => ['prefs', 'pages', 'audio'].forEach((s) => d.createObjectStore(s)) })
  await old.put('pages', { n: 1 }, 7)
  await old.put('prefs', 'old', 'both')
  await old.put('prefs', 'mine', 'only')
  old.close()
  const db = await getDB()
  await db.put('prefs', 'new', 'both')

  expect(await carry(db)).toBe(true)
  expect(localStorage.getItem('mushaf:v2-bookmark')).toBe('300')
  expect(localStorage.getItem('mushaf.remotelog')).toBe('[]')
  expect(localStorage.getItem('mushaf:v2-theme')).toBe('light')
  expect(localStorage.getItem('mushaf:v2-recite-model')).toBeNull()
  expect(await db.get('pages', 7)).toEqual({ n: 1 })
  expect([await db.get('prefs', 'both'), await db.get('prefs', 'only')]).toEqual(['new', 'mine'])
  expect(localStorage.getItem('mushaf-preview:v2-bookmark')).toBe('300')
  // Done once: the page is not read again and again.
  expect(await carry(db)).toBe(false)
})

it('reads nothing again for somebody who never had the preview', async () => {
  localStorage.clear()
  expect(await carry(await getDB())).toBe(false)
  expect(localStorage.getItem('mushaf:from-preview')).toBe('1')
})
