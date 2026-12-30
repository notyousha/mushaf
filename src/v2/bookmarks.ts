import { useSyncExternalStore } from 'react'
import { getPref } from '../db/prefs'
import { lsKey, lsPut } from '../storage/ns'

/**
 * Bookmarks: any number of pages and ayahs, each with an optional note, newest first,
 * on this device. The single bookmark the Mushaf kept before (`v2-bookmark`)
 * becomes the first entry and is left in place, so nothing stored is lost.
 */
/** `ayah` ("18:60"): a mark on that ayah; without it, on the whole page. */
export type Bookmark = { page: number; note: string; at: number; ayah?: string }
export const sameMark = (b: Bookmark, page: number, ayah?: string) => (ayah ? b.ayah === ayah : !b.ayah && b.page === page)
const KEY = lsKey('v2-bookmarks')
const OLD = lsKey('v2-bookmark')

const listeners = new Set<() => void>()
const read = (): Bookmark[] => {
  try {
    const v = localStorage.getItem(KEY)
    if (v) return JSON.parse(v) as Bookmark[]
  } catch {
    return []
  }
  const old = Number(localStorage.getItem(OLD))
  return old >= 1 && old <= 604 ? [{ page: old, note: '', at: 0 }] : []
}
const write = (list: Bookmark[]) => {
  lsPut(KEY, JSON.stringify(list))
  listeners.forEach((f) => f())
}

/** The pages kept in the release of November, brought in once. They stay where they were as well. */
const CARRIED = lsKey('v2-bookmarks-carried')
export async function carryBookmarks() {
  if (localStorage.getItem(CARRIED)) return
  const old = await getPref<number[]>('pageBookmarks', [])
  const have = read()
  const more = old.filter((p) => p >= 1 && p <= 604 && !have.some((b) => sameMark(b, p)))
  if (more.length) write([...have, ...more.map((page) => ({ page, note: '', at: 0 }))])
  lsPut(CARRIED, '1')
}
if (typeof indexedDB !== 'undefined') void carryBookmarks().catch(() => {})

export const bookmarks = read
export const isBookmarked = (page: number) => read().some((b) => sameMark(b, page))
export function toggleBookmark(page: number, ayah?: string) {
  const list = read()
  write(list.some((b) => sameMark(b, page, ayah)) ? list.filter((b) => !sameMark(b, page, ayah)) : [{ page, note: '', at: Date.now(), ...(ayah && { ayah }) }, ...list])
}
export function setNote(page: number, note: string, ayah?: string) {
  write(read().map((b) => (sameMark(b, page, ayah) ? { ...b, note } : b)))
}

/** The ayah of the bookmark just opened: the page shows it for a moment, as it shows one being recited. */
let pointed: string | null = null
let pointing = 0
export function pointAt(ayah?: string) {
  clearTimeout(pointing)
  pointed = ayah ?? null
  if (pointed) pointing = window.setTimeout(() => pointAt(), 6000)
  listeners.forEach((f) => f())
}
export const usePointed = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => pointed,
  )

export const useBookmarks = (): Bookmark[] =>
  JSON.parse(
    useSyncExternalStore(
      (f) => {
        listeners.add(f)
        return () => listeners.delete(f)
      },
      () => JSON.stringify(read()),
    ),
  ) as Bookmark[]
