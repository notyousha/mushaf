/*
 * haramain.info's live feed (/api/recent/): the last nine days of every prayer in both mosques (Fajr to Isha,
 * Jumu'ah, Taraweeh and the rest), the adhan videos, and the week's schedule of imams. It sends no CORS
 * headers, so the app reads it through here. See docs/rebuild/LICENCES.md.
 *
 * Their own site asks every 180 s and, when Next.js says the copy it served was STALE, asks again with
 * ?again. This does the same, at once, and keeps the last copy that had recordings in it: the API
 * sometimes answers with an empty list for a minute, and an empty list must not wipe a day off the app.
 */
import surahMeta from '../../data/surahs.json' with { type: 'json' }
import people from '../../data/haramain.json' with { type: 'json' }

export const API = 'https://haramain.info/api/recent/'
export const STREAMS = 'https://haramain.info/data/streams.json'
export const HOME = 'https://haramain.info/'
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
  // Since late December 2026 the site calls it `plan`, and keeps Friday's imam in an entry of its own (k: 'friday').
  // Since 26 December it names the day's muadhins there too (k: 'muadhins'): anything not said to be imams is left out.
  const plan = [body?.weeks, body?.plan].find((x) => Array.isArray(x) && x.length) ?? []
  const fridays = plan.filter((w) => w?.k === 'friday')
  const weeks = plan
    .filter((w) => w && (w.k ?? 'imams') === 'imams' && CITY[w.c] && DATE.test(w.from ?? '') && DATE.test(w.to ?? ''))
    .map((w) => ({ c: w.c, from: w.from, to: w.to, at: String(w.at ?? ''), ...Object.fromEntries(PR.map((p) => [p, slugs(w[p]).slice(0, 2)])) }))
  for (const w of weeks) {
    const f = fridays.find((x) => x.c === w.c && w.from <= x.from && x.from <= w.to)
    if (f) w.jumuah = slugs(f.jumuah).slice(0, 2)
  }
  return { recs, videos: [...videos.values()], weeks }
}

/** Nine days of both mosques are over a hundred entries; far fewer means the site is rebuilding its feed (23 Dec 2026: one). */
const FULL = 30

/** Two copies of the feed as one: the first's entry where both have it, nothing older than ten days before the newest. */
function joined(a, b) {
  const out = {}
  for (const k of ['recs', 'videos']) {
    const of = (x) => x.id ?? x.yt
    const have = new Set(a[k].map(of))
    const all = [...a[k], ...b[k].filter((x) => !have.has(of(x)))]
    const newest = all.reduce((d, x) => (x.d > d ? x.d : d), '')
    const oldest = newest && new Date(new Date(`${newest}T00:00:00Z`).getTime() - 10 * 86400e3).toISOString().slice(0, 10)
    out[k] = all.filter((x) => !x.d || x.d >= oldest)
  }
  return out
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
  if (body.recs.length < FULL || !body.weeks.length) {
    try {
      const page = await fetchImpl(HOME, { headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; mushaf-audio-worker)' } })
      const home = page.ok ? clean(recentFromHome(await page.text())) : null
      if (home?.recs.length) body = { ...body, ...joined(body, home), weeks: body.weeks.length ? body.weeks : home.weeks }
    } catch {
      // Nothing more to try; the last good copy stands in (withLastGood).
    }
  }
  return body
}

/** The JSON value starting at text[i] (an object or array), by matching brackets outside strings. */
function jsonAt(text, i) {
  let depth = 0
  let str = false
  for (let j = i; j < text.length; j++) {
    const ch = text[j]
    if (str) {
      if (ch === '\\') j++
      else if (ch === '"') str = false
    } else if (ch === '"') str = true
    else if (ch === '{' || ch === '[') depth++
    else if (ch === '}' || ch === ']') {
      if (--depth === 0) return JSON.parse(text.slice(i, j + 1))
    }
  }
  return null
}

/**
 * The same feed as the home page carries it, in the React Server Components payload of its HTML. When the
 * API answers with no recordings (it did for hours on 20 Dec 2026), the page still has them.
 */
export function recentFromHome(html) {
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    if (!m[1].includes('\\"recent\\":{')) continue
    const text = JSON.parse(m[1])
    const i = text.indexOf('"recent":{')
    const r = i >= 0 ? jsonAt(text, i + 9) : null
    // The page calls the weeks "schedule".
    if (r) return { ...r, weeks: r.weeks ?? r.schedule }
  }
  return null
}

/**
 * What /haramain hands the app. `last` is the previous answer that had recordings; it fills in when this one
 * has none (marked `held`) or is short, and its schedule weeks are kept where the new answer has none.
 */
export function withLastGood(fresh, last) {
  if (!last) return fresh
  if (fresh.recs.length >= FULL) return fresh.weeks.length ? fresh : { ...fresh, weeks: last.weeks }
  if (fresh.recs.length) return { ...fresh, ...joined(fresh, last), weeks: fresh.weeks.length ? fresh.weeks : last.weeks }
  return { ...last, weeks: fresh.weeks.length ? fresh.weeks : last.weeks, held: true }
}

/** Whose recording a file is, as the mirror names it: "SheikhBadr_al_Turki" of SheikhBadr_al_Turki_Isha-2026-12-22.mp3. */
const voiceOf = (u) => /([^/]+)_[^_/]+-\d{4}-\d{2}-\d{2}\.mp3$/.exec(u)?.[1] ?? null

/**
 * The feed with prayers Haramain Recordings has posted on its blog and the feed does not carry yet: whichever of
 * the two is first, the app has it. An imam is taken from his own files in the feed; one it does not hold is left out.
 */
export function withPosts(body, posts) {
  const have = new Set(body.recs.map((r) => r.id))
  const voices = new Map(body.recs.flatMap((r) => r.parts.map((x) => [voiceOf(x.u), x.im ?? r.im[0]])).filter((x) => x[0] && x[1]))
  const more = []
  for (const p of posts) {
    const c = p.place === 'makkah' ? 'mk' : 'md'
    const id = `${c}-${p.date}-${p.prayer}`
    const im = voices.get(voiceOf(p.url))
    if (have.has(id) || !im || !p.url.startsWith(AUDIO_BASE)) continue
    have.add(id)
    const parts = p.passage.split(/&|,|\band\b/)
    more.push({
      id,
      c,
      p: p.prayer,
      d: p.date,
      im: [im],
      s: p.surahs.map((n, i) => [n, (parts.length === p.surahs.length && /\d+(?:\s*-\s*\d+)?\s*$/.exec(parts[i])?.[0].replace(/\s/g, '')) || '']),
      parts: [{ im: null, u: p.url.slice(AUDIO_BASE.length), l: null, t: 0 }],
      yt: null,
    })
  }
  return more.length ? { ...body, recs: [...more, ...body.recs] } : body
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
 * Prayers posted as video only: Dhuhr and Asr are prayed silently, and haramain.info posts them as a YouTube
 * video with no audio file. Listed so the day is complete; the app shows them as videos.
 */
export function recsToVideos(recs, date) {
  return recs
    .filter((r) => r.d === date && r.yt && !recsToPrayers([r], date).length)
    .map((r) => ({ date: r.d, place: CITY[r.c], prayer: r.p, imam: imamTitle(r.im[0]), imamId: r.im[0] ?? null, yt: r.yt }))
}

/**
 * The day list from both sources, once each: where the live feed has a mosque's prayer, its version wins
 * (it is the newer and names the imam by id), and the Blogger posts for that mosque, day and prayer go.
 */
export function mergePrayers(feedPrayers, recPrayers) {
  const have = new Set(recPrayers.map((p) => `${p.place}|${p.date}|${p.prayer}`))
  return [...recPrayers, ...feedPrayers.filter((p) => !have.has(`${p.place}|${p.date}|${p.prayer}`))]
}
