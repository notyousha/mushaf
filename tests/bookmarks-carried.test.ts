// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'

const old = vi.hoisted(() => ({ pages: [] as number[] }))
vi.mock('../src/db/prefs', () => ({ getPref: async () => old.pages }))
import { bookmarks, carryBookmarks, toggleBookmark } from '../src/v2/bookmarks'

beforeEach(() => localStorage.clear())

it("November's bookmarks join those made here, once", async () => {
  old.pages = [50, 255, 900]
  toggleBookmark(50)
  await carryBookmarks()
  expect(bookmarks().map((b) => b.page)).toEqual([50, 255])
  // Taken away afterwards, it does not come back at the next opening.
  toggleBookmark(255)
  await carryBookmarks()
  expect(bookmarks().map((b) => b.page)).toEqual([50])
})

it('Arabic chosen in November stays Arabic, and a choice made in 2.0 wins', async () => {
  localStorage.setItem('mushaf:lang', 'ar')
  vi.resetModules()
  await import('../src/v2/words')
  expect(document.documentElement.dataset.v2Lang).toBe('ar')
  localStorage.setItem('mushaf:v2-lang', 'en')
  vi.resetModules()
  await import('../src/v2/words')
  expect(document.documentElement.dataset.v2Lang).toBe('en')
})
