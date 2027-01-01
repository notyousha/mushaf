/**
 * /khutbahs  the newest khutbahs; the app joins them to the whole list it carries
 * /duas      every Qunut dua
 * /sound/<id>-<lang>.mp3   sound only, from our own store, with ranges
 *            PUT with ?start=<seconds> adds one we do not hold; only the timer may (sender.mjs)
 * /text/<id>.json   an approved khutbah word by word; `texts` in /khutbahs names them. PUT adds or mends one, `{}` takes it away
 * The two lists are kept five minutes; if the Presidency's site fails, the last good answer of up to a week is given.
 */
import { compact, itemsIn, newestDay, SITE, withChannels } from './list.mjs'
import { mayAdd } from './sender.mjs'

const ORIGINS = ['https://notyousha.github.io', 'capacitor://localhost', 'https://localhost', 'http://localhost:5177', 'http://127.0.0.1:5177', 'http://localhost:4173']
const KINDS = {
  '/khutbahs': { page: '/ar/speeches', name: 'speeches', most: 90e3 }, // 1.2 MB in all; the top is weeks of Fridays
  '/duas': { page: '/ar/speeches', name: 'qunut', most: 4e5 },
}

const ask = async (p) => {
  const r = await fetch(SITE + p, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(25e3) })
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`)
  return r
}

/** The list's file changes its name with every edition; the page's own scripts say which. */
async function edition({ page, name }) {
  const scripts = [...new Set((await (await ask(page)).text()).match(/\/assets\/[\w-]+\.js/g))].sort((a, b) => b.includes('sections') - a.includes('sections'))
  for (const s of scripts.slice(0, 30)) {
    const at = new RegExp(`/assets/${name}_live-\\w+\\.json`).exec(await (await ask(s)).text())
    if (at) return at[0]
  }
  throw new Error(`their page no longer names its list of ${name}`)
}

async function newest(kind, env) {
  const reader = (await ask(await edition(kind))).body.pipeThrough(new TextDecoderStream()).getReader()
  let text = ''
  while (text.length < kind.most) {
    const { done, value } = await reader.read()
    if (done) break
    text += value
  }
  void reader.cancel().catch(() => {})
  let items = itemsIn(text)
  if (items.length < 10 || !newestDay(items)) throw new Error('their list could not be read')
  if (kind.name === 'speeches') items = await withChannels(items)
  // {"146605-ur": 240}: the recordings we hold, and the second the khutbah starts after the adhan.
  const held = kind.name === 'speeches' ? await env.SOUND.get('sounds.json') : null
  const texts = kind.name === 'speeches' ? await env.SOUND.get('texts.json') : null
  return JSON.stringify({ ...compact(items, new Date().toISOString(), kind.name === 'qunut'), sounds: held ? await held.json() : {}, texts: texts ? await texts.json() : {} })
}

const key = (k) => new Request(`https://khutbah.internal${k}`)
const keep = (k, body, seconds) => caches.default.put(key(k), new Response(body, { headers: { 'Cache-Control': `max-age=${seconds}` } }))

async function list(pathname, env, ctx) {
  const fresh = await caches.default.match(key(pathname))
  if (fresh) return fresh.text()
  try {
    const body = await newest(KINDS[pathname], env)
    ctx.waitUntil(Promise.all([keep(pathname, body, 300), keep(`${pathname}/last`, body, 7 * 86400)]))
    return body
  } catch (err) {
    const last = await caches.default.match(key(`${pathname}/last`))
    if (last) return last.text()
    throw err
  }
}

async function add(request, name, start, env) {
  if (!(await mayAdd(request.headers.get('Authorization'), env.REPO))) return [403, 'Not allowed']
  const body = await request.arrayBuffer()
  if (!/^\d{1,5}(\.\d)?$/.test(start ?? '') || body.byteLength < 1e5 || body.byteLength > 6e7) return [400, 'Not a sound with its start']
  const marks = await env.SOUND.get('sounds.json')
  const held = marks ? await marks.json() : {}
  const id = name.replace('.mp3', '')
  if (id in held) return [409, 'Already held']
  await env.SOUND.put(name, body, { httpMetadata: { contentType: 'audio/mpeg' } })
  // shortcut: two at once could lose a mark, so the timer sends one at a time; use a Durable Object if there are ever more senders
  await env.SOUND.put('sounds.json', JSON.stringify({ ...held, [id]: Number(start) }), { httpMetadata: { contentType: 'application/json' } })
  return [201, 'Added']
}

/** Only approved texts are ever sent here. {"146868": "its English title"} in texts.json. */
async function write(request, id, env) {
  if (!(await mayAdd(request.headers.get('Authorization'), env.REPO))) return [403, 'Not allowed']
  const body = await request.text()
  let x
  try {
    x = JSON.parse(body)
  } catch {
    return [400, 'Not a text']
  }
  const marks = await env.SOUND.get('texts.json')
  const { [id]: _, ...rest } = marks ? await marks.json() : {}
  const gone = JSON.stringify(x) === '{}'
  if (!gone) {
    const sound = (p) => Array.isArray(p.w) && p.w.length && Array.isArray(p.s) && Array.isArray(p.t) && (!p.t.length || p.t.length === p.w.length)
    if (body.length > 1e6 || typeof x.en !== 'string' || !x.en || !Array.isArray(x.p) || !x.p.length || !x.p.every(sound)) return [400, 'Not a text']
    await env.SOUND.put(`text/${id}.json`, body, { httpMetadata: { contentType: 'application/json' } })
  }
  await env.SOUND.put('texts.json', JSON.stringify(gone ? rest : { ...rest, [id]: x.en }), { httpMetadata: { contentType: 'application/json' } })
  return [200, gone ? 'Taken away' : 'Added']
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') ?? ''
    const cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range, If-Range',
      'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, ETag',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const { pathname, searchParams } = new URL(request.url)
    if (request.method === 'PUT') {
      const name = /^\/sound\/(\d{1,10}-[a-z]{2,3}\.mp3)$/.exec(pathname)?.[1]
      const text = /^\/text\/(\d{1,10})\.json$/.exec(pathname)?.[1]
      const [status, said] = text ? await write(request, text, env) : name ? await add(request, name, searchParams.get('start'), env) : [404, 'Not found']
      return new Response(said, { status })
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: cors })

    if (KINDS[pathname]) {
      const json = { ...cors, 'Content-Type': 'application/json; charset=utf-8' }
      try {
        return new Response(await list(pathname, env, ctx), { headers: { ...json, 'Cache-Control': 'max-age=120' } })
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 502, headers: json })
      }
    }

    const text = /^\/text\/(\d{1,10})\.json$/.exec(pathname)?.[1]
    if (text) {
      const marks = await env.SOUND.get('texts.json')
      const o = marks && text in (await marks.json()) ? await env.SOUND.get(`text/${text}.json`) : null
      // Short, so that a mended word reaches everyone the same day.
      return o ? new Response(o.body, { headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'max-age=600' } }) : new Response('Not found', { status: 404, headers: cors })
    }

    const sound = /^\/sound\/(\d{1,10}-[a-z]{2,3}\.mp3)$/.exec(pathname)
    if (sound) {
      if (request.method === 'HEAD') {
        const o = await env.SOUND.head(sound[1])
        return new Response(null, { status: o ? 200 : 404, headers: o ? { ...cors, 'Content-Type': 'audio/mpeg', 'Content-Length': String(o.size), 'Accept-Ranges': 'bytes', ETag: o.httpEtag } : cors })
      }
      const ranged = /^bytes=(\d+-\d*|-\d+)$/.test(request.headers.get('Range') ?? '')
      let o
      try {
        o = await env.SOUND.get(sound[1], ranged ? { range: request.headers } : {})
      } catch {
        return new Response('Range not satisfiable', { status: 416, headers: cors })
      }
      if (!o) return new Response('Not found', { status: 404, headers: cors })
      const headers = new Headers({ ...cors, 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', ETag: o.httpEtag, 'Cache-Control': 'public, max-age=31536000, immutable' })
      if (!ranged) return new Response(o.body, { headers })
      const from = o.range.offset ?? o.size - o.range.suffix
      const length = o.range.length ?? o.size - from
      headers.set('Content-Range', `bytes ${from}-${from + length - 1}/${o.size}`)
      return new Response(o.body, { status: 206, headers })
    }
    return new Response('Not found', { status: 404, headers: cors })
  },
}
