/*
 * The daily prayers of the two Haramain: Fajr, Maghrib and Isha, from both mosques, every day since 2006.
 *
 * Haramain Recordings (haramain.info) posts each prayer as it is prayed, with the passage recited and the
 * imam, and the audio sits on Quran.com's own CDN (mirrors.quranicaudio.com/haramain). The blog's feed has
 * no CORS headers, so the app cannot read it; this reads it here and hands back one day as plain data.
 * Nothing is copied: the app streams the audio from the Quran.com CDN, credited on the screen.
 */
import surahMeta from '../../data/surahs.json' with { type: 'json' }

const FEED = 'https://www.blogger.com/feeds/2770201362269837489/posts/default'
// Quran.com's mirror since about 2023; archive.org before. Nothing else is handed to the app.
const AUDIO = /^https:\/\/(mirrors\.quranicaudio\.com\/haramain|archive\.org\/download)\/[\w\-./%']+\.mp3$/i
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const PRAYERS = ['fajr', 'maghrib', 'isha', 'jumuah']

/**
 * A surah name as the blog writes it, reduced so its many spellings meet ours: Al-Taubah, At-Tawbah and
 * Surahs Tawbah: Ayaah all become "tawba". Checked against 566 spellings from 3,000 posts (tests/salah.test.ts).
 */
export function normalise(name) {
  let s = name.toLowerCase().replace(/[’‘`]/g, "'")
  s = s.replace(/^[\s-]+/, '').replace(/^(surahh?s?|suras?)\s+/, '')
  s = s.split(/:|\bayaah?\b|\bfrom verse\b|\(|\d/)[0].trim()
  s = s.replace(/^(aal|ale|ali|al-e|al-i)[- ']+(?='?imr)/, '')
  s = s.replace(/^(al|an|at|ad|adh|ar|as|ash|az|ath)[- ]/, '')
  s = s.replace(/[^a-z]/g, '')
  for (const [a, b] of [['thth', 'th'], ['aa', 'a'], ['ee', 'i'], ['oo', 'u'], ['ou', 'u'], ['ii', 'i'], ['uu', 'u'], ['au', 'aw']]) s = s.split(a).join(b)
  return s.replace(/(.)\1+/g, '$1').replace(/h$/, '')
}

/** Spellings our names do not reach by normalising: other transliterations, and the blog's own typos. */
const ALIASES = { imran: 3, mumtahina: 60, takier: 81, layl: 92, duha: 93, inshira: 94, zilzal: 99, qurays: 106, ikhals: 112 }
const NAMES = new Map([...surahMeta.map((m) => [normalise(m.nameEn), m.surah]), ...Object.entries(ALIASES)])

function lev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const q = [i]
    for (let j = 1; j <= b.length; j++) q.push(Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])))
    p = q
  }
  return p[b.length]
}

/** The surah a written name means, or null: exact after normalising, else one letter off a single name. */
export function surahOf(name) {
  const k = normalise(name)
  if (!k || k === 'sura') return null
  if (NAMES.has(k)) return NAMES.get(k)
  if (k.length < 4) return null
  const near = [...NAMES.keys()].map((t) => [lev(k, t), t]).sort((x, y) => x[0] - y[0])
  return near[0][0] <= 1 && near[1][0] > near[0][0] ? NAMES.get(near[0][1]) : null
}

const text = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#039;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** One post as a prayer, or null when it is not one we can play under a surah's name. */
export function parsePost(title, html) {
  // "Makkah Fajr - 10th December 2026" now; "4th Ramadan 1441 ~ 26th April 2020" before, the mosque and prayer then only in the body.
  const d = [...title.matchAll(/(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\s+(\d{4})/gi)].find((m) => MONTHS.includes(m[2].toLowerCase()))
  if (!d) return null
  const date = `${d[3]}-${String(MONTHS.indexOf(d[2].toLowerCase()) + 1).padStart(2, '0')}-${String(Number(d[1])).padStart(2, '0')}`
  const body = text(html)
  const t = /\b(makkah|madeenah|madinah|madina)\s+'?(fajr|maghrib|isha|jumu'?ah)\b/i.exec(`${title} ${body}`)
  if (!t) return null
  // In brackets since about 2010; before that, the words between the prayer and the imam.
  const passage = (/\(([^)]*)\)/.exec(body)?.[1] ?? /\b(?:fajr|maghrib|isha|jumu'?ah)\b\s*(.*?)\s*,?\s*Sheikh\b/i.exec(body)?.[1] ?? '').trim()
  const surahs = [...new Set(passage.split(/&|,|\band\b/).map(surahOf).filter((s) => s !== null))]
  const url = (html.match(/https?:\/\/[^"'<>\s]+\.mp3/gi) ?? []).map((u) => u.replace(/^http:\/\//, 'https://').replace('://www.archive.org/', '://archive.org/')).filter((u) => AUDIO.test(u))
    .sort((x, y) => /32kbps/i.test(x) - /32kbps/i.test(y))[0] // the 128 kbps copy when the post offers both
  // A Jumu'ah khutbah, or a post with its passage left blank, has no surah to play it under: left out rather than mislabelled.
  if (!surahs.length || !url) return null
  const imam = (/(Sheikh\b.*?)\s*(?:Download|Listen)\b/i.exec(body)?.[1] ?? '').slice(0, 80)
  return {
    date,
    place: t[1].toLowerCase() === 'makkah' ? 'makkah' : 'madinah',
    prayer: t[2].toLowerCase().replace("'", ''),
    imam,
    passage: passage.replace(/^Suras?h?s?\s+/i, ''),
    surahs,
    url,
  }
}

const day = (d) => new Date(`${d}T00:00:00Z`).getTime()
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)

async function entries(params) {
  const res = await fetch(`${FEED}?alt=json&${params}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`feed ${res.status}`)
  return (await res.json()).feed?.entry ?? []
}
const parse = (es) => es.map((e) => parsePost(e.title?.$t ?? '', e.content?.$t ?? '')).filter(Boolean)
const feed = async (params) => parse(await entries(params))

/** One day's prayers, Makkah then Madinah, in the order they are prayed. */
export async function prayersOn(date) {
  // Posted through the day in Makkah time, sometimes the next morning.
  const from = `${date}T00:00:00%2B03:00`
  const to = `${iso(day(date) + 3 * 86400e3)}T00:00:00%2B03:00`
  const all = await feed(`max-results=60&published-min=${from}&published-max=${to}`)
  const seen = new Set()
  return all
    .filter((p) => p.date === date && !seen.has(p.place + p.prayer) && seen.add(p.place + p.prayer))
    .sort((a, b) => (a.place === b.place ? PRAYERS.indexOf(a.prayer) - PRAYERS.indexOf(b.prayer) : a.place === 'makkah' ? -1 : 1))
}

/** How many prayers each day of a month ("YYYY-MM") has that the app can play: the calendar's marks. */
export async function monthOf(ym) {
  const [y, m] = ym.split('-').map(Number)
  const from = `${ym}-01T00:00:00%2B03:00`
  const to = `${iso(Date.UTC(y, m, 1) + 3 * 86400e3)}T00:00:00%2B03:00` // Date.UTC's month is 0-based, so this is the 1st of next month
  const seen = {}
  // The feed gives at most 150 posts a request; a month holds about 190, a Ramadan more.
  for (let start = 1; start <= 901; start += 150) {
    const es = await entries(`max-results=150&start-index=${start}&published-min=${from}&published-max=${to}`)
    for (const p of parse(es)) if (p.date.startsWith(ym)) (seen[p.date] ??= new Set()).add(p.place + p.prayer)
    if (es.length < 150) break
  }
  return Object.fromEntries(Object.entries(seen).sort().map(([d, set]) => [d, set.size]))
}

/** A month the archive could hold: September 2006 to this one. */
export const monthOk = (ym) => /^\d{4}-(0[1-9]|1[0-2])$/.test(ym) && ym >= '2006-09' && ym <= iso(Date.now() + 3 * 3600e3).slice(0, 7)

/** The newest day with a prayer posted. */
export async function latestDate() {
  const recent = await feed('max-results=12')
  return recent.map((p) => p.date).sort().at(-1) ?? iso(Date.now())
}

/** A day the archive could hold: from its first posts in 2006 to tomorrow. */
export const dateOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && day(d) >= day('2006-01-01') && day(d) <= Date.now() + 86400e3
