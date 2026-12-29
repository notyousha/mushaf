/** The Presidency's khutbahs and Qunut duas in the shape scripts/khutbah/list.py writes, which the app reads; `languages` comes after. */
import { gregorian } from '../../worker/src/prayers.mjs'

export const SITE = 'https://haramain.prh.gov.sa'
const PLACES = ['المسجد الحرام', 'المسجد النبوي']
const KINDS = { الجمعة: 0, العيدان: 1, الاستسقاء: 2, 'الخسوف والكسوف': 3 }
const MEDIA = /^\/(media|audio|uploads|sheikhs)\/[^<>"'\s]+$/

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

const bare = (name) => (name ?? '').replace(/^(فضيلة|معالي|سماحة|الشيخ|الأستاذ|الدكتور|\s)+/, '').trim()

/** The English names are the app's own, so they are empty here. A Qunut dua is kind 4. */
export function compact(items, fetched, dua = false) {
  const sheikhs = []
  const topics = []
  const at = (rows, row) => {
    const i = rows.findIndex((x) => x.n === row.n)
    return i < 0 ? rows.push(row) - 1 : i
  }
  const rows = []
  for (const x of items) {
    const sound = path(x.audio?.[0])
    const video = path(x.videoUrl)
    const place = PLACES.indexOf(x.place)
    if ((!sound && !video) || place < 0) continue
    rows.push([
      String(x.id),
      (x.title ?? '').trim(),
      (x.date ?? '').replace(/\s*هـ$/, ''),
      place,
      dua ? 4 : (KINDS[x.kinds?.[0]] ?? 0),
      (x.scholars ?? []).map((s) => at(sheikhs, { n: bare(s.name), e: '', p: path(s.avatar) })),
      (x.topics ?? []).map((t) => at(topics, { n: t, e: '' })),
      sound,
      video,
      Math.round(x.durations?.[0] ?? 0),
      '',
      Object.fromEntries((x.translations ?? []).filter((t) => /^[a-z]{2,3}$/.test(t.lang) && path(t.url)).map((t) => [t.lang, [path(t.url), t.duration ?? 0]])),
    ])
  }
  return { fetched, places: PLACES, sheikhs, topics, items: rows }
}

/** Newest first by their own dates: a list that is not would hide a new khutbah. */
export const newestDay = (items) => items.map((x) => gregorian(x.date)).filter(Boolean).sort().at(-1) ?? null
