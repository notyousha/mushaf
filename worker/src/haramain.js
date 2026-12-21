/*
 * haramain.info's live feed (/api/recent/): the last nine days of every prayer in both mosques (Fajr to Isha,
 * Jumu'ah, Taraweeh and the rest), the adhan videos, and the week's schedule of imams. It sends no CORS
 * headers, so the app reads it through here. Used with Haramain Recordings' permission (docs/rebuild/LICENCES.md).
 *
 * Their own site asks every 180 s and, when Next.js says the copy it served was STALE, asks again with
 * ?again. This does the same, at once, and keeps the last copy that had recordings in it: the API
 * sometimes answers with an empty list for a minute, and an empty list must not wipe a day off the app.
 */
import surahMeta from '../../data/surahs.json' with { type: 'json' }
import people from '../../data/haramain.json' with { type: 'json' }

export const API = 'https://haramain.info/api/recent/'
export const STREAMS = 'https://haramain.info/data/streams.json'
export const AUDIO_BASE = 'https://mirrors.quranicaudio.com/haramain/'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const SLUG = /^[a-z][a-z0-9-]{0,40}$/
const YT = /^[\w-]{11}$/
const FILE = /^[\w\-./%']+\.mp3$/
const CITY = { mk: 'makkah', md: 'madinah' }
const slugs = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && SLUG.test(x)) : [])

/** The feed as the app may trust it: only the fields it uses, each checked. Adhan videos from both lists, once each. */
export function clean(body) {
  const recs = []
  const videos = new Map()
  const video = (v) => {
    if (!v || !YT.test(v.yt ?? '') || !CITY[v.c] || videos.has(v.yt)) return
    videos.set(v.yt, {
      yt: v.yt,
      c: v.c,
      d: DATE.test(v.d ?? '') ? v.d : String(v.pub ?? '').slice(0, 10),
      pa: SLUG.test(v.pa ?? '') ? v.pa : null,
      mu: SLUG.test(v.mu ?? '') ? v.mu : null,
      who: typeof v.who === 'string' ? v.who.slice(0, 80) : '',
      pub: typeof v.pub === 'string' ? v.pub.slice(0, 32) : '',
    })
  }
  for (const r of Array.isArray(body?.recs) ? body.recs : []) {
    if (!r || !CITY[r.c] || !DATE.test(r.d ?? '') || !SLUG.test(r.p ?? '')) continue
    if (r.p === 'adhan') {
      video(r)
      continue
    }
    recs.push({
      id: `${r.c}-${r.d}-${r.p}`,
      c: r.c,
      p: r.p,
      d: r.d,
      im: slugs(r.im),
      s: (Array.isArray(r.s) ? r.s : []).filter((x) => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 1 && x[0] <= 114).map((x) => [x[0], String(x[1] ?? '').slice(0, 20)]),
      parts: (Array.isArray(r.parts) ? r.parts : [])
        .filter((x) => x && FILE.test(x.u ?? '') && !x.u.includes('..'))
        .map((x) => ({ im: SLUG.test(x.im ?? '') ? x.im : null, u: x.u, l: typeof x.l === 'string' ? x.l.slice(0, 40) : null, t: Number(x.t) || 0 })),
      yt: YT.test(r.yt ?? '') ? r.yt : null,
    })
  }
  for (const v of Array.isArray(body?.videos) ? body.videos : []) video(v)
  const PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
  const weeks = (Array.isArray(body?.weeks) ? body.weeks : [])
    .filter((w) => w && CITY[w.c] && DATE.test(w.from ?? '') && DATE.test(w.to ?? ''))
    .map((w) => ({ c: w.c, from: w.from, to: w.to, at: String(w.at ?? ''), ...Object.fromEntries(PR.map((p) => [p, slugs(w[p]).slice(0, 2)])) }))
  return { recs, videos: [...videos.values()], weeks }
}

/** Asks haramain.info, and asks again (?again) when its cache served a stale copy or no recordings. */
export async function fetchRecent(fetchImpl = fetch) {
  const ask = (q) => fetchImpl(API + q, { headers: { Accept: 'application/json', 'User-Agent': 'mushaf-audio-worker (Al Mauiza Quran app)' } })
  const first = await ask('')
  if (!first.ok) throw new Error(`haramain.info ${first.status}`)
  let body = clean(await first.json())
  if (first.headers.get('x-nextjs-cache') === 'STALE' || !body.recs.length) {
    try {
      const again = await ask('?again')
      if (again.ok) {
        const b = clean(await again.json())
        if (b.recs.length || !body.recs.length) body = b
      }
    } catch {
      // The first answer stands.
    }
  }
  return body
}

/**
 * What /haramain hands the app. `last` is the previous answer that had recordings; it fills in when this one
 * has none (marked `held`), and its schedule weeks are kept where the new answer has none.
 */
export function withLastGood(fresh, last) {
  if (fresh.recs.length || !last) return fresh
  return { ...last, weeks: fresh.weeks.length ? fresh.weeks : last.weeks, held: true }
}

// ——— Recordings as the /salah day list's prayers ———

const NAMES = Object.fromEntries(surahMeta.map((m) => [m.surah, m.nameEn]))
const imamTitle = (slug) => people.imams[slug]?.title ?? (slug ? slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '')

/** One recording's passage as the day list writes it: "Al-Ma'idah 15-19 & Al-An'am 1-3". */
export const passageOf = (s) => s.map(([n, a]) => `${NAMES[n] ?? `Surah ${n}`}${a ? ` ${a}` : ''}`).join(' & ')

/**
 * The feed's recordings of one day as prayers the app can play. A recording in parts (a Taraweeh night, or
 * Jumu'ah's khutbah and prayer) gives one prayer a part; a khutbah, or a recording with no surah named, is left
 * out, as the Blogger path leaves it out: the player names a recording by its first surah, and those have none.
 */
export function recsToPrayers(recs, date) {
  const out = []
  for (const r of recs) {
    if (r.d !== date || !r.s.length) continue
    const parts = r.parts.filter((x) => !/khutbah/i.test(x.l ?? ''))
    parts.forEach((x, i) => {
      out.push({
        date: r.d,
        place: CITY[r.c],
        prayer: r.p,
        imam: imamTitle(x.im ?? r.im[0]),
        imamId: x.im ?? r.im[0] ?? null,
        passage: parts.length > 1 ? `${x.l ?? `Part ${i + 1}`} · ${passageOf(r.s)}` : passageOf(r.s),
        surahs: [...new Set(r.s.map(([n]) => n))],
        url: AUDIO_BASE + x.u,
        ...(parts.length > 1 ? { n: i + 1, part: x.l ?? `Part ${i + 1}` } : {}),
      })
    })
  }
  return out
}

/**
 * The day list from both sources, once each: where the live feed has a mosque's prayer, its version wins
 * (it is the newer and names the imam by id), and the Blogger posts for that mosque, day and prayer go.
 */
export function mergePrayers(feedPrayers, recPrayers) {
  const have = new Set(recPrayers.map((p) => `${p.place}|${p.date}|${p.prayer}`))
  return [...recPrayers, ...feedPrayers.filter((p) => !have.has(`${p.place}|${p.date}|${p.prayer}`))]
}
