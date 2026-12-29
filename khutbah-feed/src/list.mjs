/** The Presidency's khutbahs and Qunut duas in the app's own short shape (the one scripts/khutbah/list.py writes). */
import { gregorian } from '../../worker/src/prayers.mjs'

export const SITE = 'https://haramain.prh.gov.sa'
const MEDIA = /^\/(media|audio|uploads)\/[^<>"'\s]+$/

/** The whole items in the first part of a list's text, or in all of it. */
export function itemsIn(text) {
  const from = text.indexOf('"items":[')
  if (from < 0) throw new Error('their list is not as it was')
  const body = text.slice(from + 8)
  const end = body.lastIndexOf('}]}')
  if (end > 0) {
    try {
      return JSON.parse(body.slice(0, end + 2))
    } catch {
      // Cut short: only the whole items below.
    }
  }
  const to = body.lastIndexOf('},{"id":"')
  if (to < 0) throw new Error('their list is not as it was')
  return JSON.parse(`${body.slice(0, to)}}]`)
}

const path = (p) => {
  const s = typeof p === 'string' ? p : (p?.url ?? p?.src ?? '')
  return MEDIA.test(s) || s.startsWith(`${SITE}/`) ? s.replace(SITE, '') : ''
}

export function compact(items, fetched) {
  const places = []
  const sheikhs = []
  const topics = []
  const at = (list, key, make = key) => {
    let i = list.findIndex((x) => (x.n ?? x) === key)
    if (i < 0) i = list.push(make) - 1
    return i
  }
  return {
    fetched,
    places,
    sheikhs,
    topics,
    items: items.map((x) => [
      String(x.id),
      x.title ?? '',
      x.date ?? '',
      x.place ? at(places, x.place) : -1,
      Array.isArray(x.kinds) ? x.kinds.join(' ') : (x.kinds ?? ''),
      (x.scholars ?? []).map((s) => at(sheikhs, s.name, { n: s.name, e: '', p: /^\/sheikhs\//.test(s.avatar ?? '') ? s.avatar : '' })),
      (x.topics ?? []).map((t) => t?.name ?? t).filter((t) => typeof t === 'string').map((t) => at(topics, t)),
      path(x.audio?.[0]),
      path(x.videoUrl),
      x.durations?.[0] ?? 0,
      Object.fromEntries((x.translations ?? []).filter((t) => /^[a-z]{2,3}$/.test(t.lang) && path(t.url)).map((t) => [t.lang, [path(t.url), t.duration ?? 0]])),
      x.transcript || x.hasTranscript ? 1 : 0,
    ]),
  }
}

/** Newest first by their own dates: a list that is not would hide a new khutbah. */
export const newestDay = (items) => items.map((x) => gregorian(x.date)).filter(Boolean).sort().at(-1) ?? null
