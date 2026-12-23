/**
 * Ahmad Issa Al-Maasrawi in eighteen riwayat (his Hafs comes a surah a file, from mp3quran): /masrawi/{riwayah}/{1-114}.mp3.
 *
 * archive.org holds each riwayah as 604 files, one a page of the Madinah mushaf, and a player wants one file a surah.
 * So a surah here is a list of byte ranges: from where it starts on its first page to where the next surah starts, less
 * each file's tags. Every file is constant bitrate with all its frames FRAME bytes long, so cutting on a frame and
 * joining end to end gives a plain MP3 whose length and seeking are right. Nothing is stored or re-encoded.
 *
 * The table is made by scripts/masrawi (heads.py, find.py, refine.py, join.py, build.py): `h` each page's ID3 length, `s` its size, `at` each surah's
 * [page, frame].
 */
import table from './masrawi.json'

const FRAME = 261
const TAIL = 128 // the ID3v1 tag at each file's end
export const RIWAYAT = Object.keys(table)

/** The byte ranges, end excluded, that make up a surah: [page, from, to]. */
export function piecesOf(t, surah) {
  const [p0, f0] = t.at[surah - 1]
  const [p1, f1] = surah < 114 ? t.at[surah] : [605, 0]
  const out = []
  for (let p = p0; p <= Math.min(604, p1); p++) {
    const from = t.h[p - 1] + (p === p0 ? f0 : 0) * FRAME
    const to = p === p1 ? t.h[p - 1] + f1 * FRAME : t.s[p - 1] - TAIL
    if (to > from) out.push([p, from, to])
  }
  return out
}
export const sizeOf = (pieces) => pieces.reduce((n, [, a, b]) => n + b - a, 0)

/** The part of the pieces from byte `from` to byte `to` of the whole, both included. */
export function slice(pieces, from, to) {
  const out = []
  let at = 0
  for (const [p, a, b] of pieces) {
    const n = b - a
    const x = Math.max(0, from - at)
    const y = Math.min(n, to + 1 - at)
    if (y > x) out.push([p, a + x, a + y])
    at += n
  }
  return out
}

/** A Range header as [from, to]; null for none (or one this does not speak: the whole is then the right answer); false when past the end. */
export function rangeOf(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? '')
  if (!m || (!m[1] && !m[2])) return null
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))
  const to = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1
  return from >= size || from > to ? false : [from, to]
}

export async function servePages(request, riwayah, surah, cors, ctx, memo) {
  const t = Object.hasOwn(table, riwayah) ? table[riwayah] : null
  if (!t || !(surah >= 1 && surah <= 114)) return new Response('Not found', { status: 404, headers: cors })
  const pieces = piecesOf(t, surah)
  const size = sizeOf(pieces)
  const etag = `"masrawi-3-${riwayah}-${surah}-${size}"`
  const headers = new Headers({ ...cors, 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', ETag: etag, 'Cache-Control': 'public, max-age=86400' })
  const tag = request.headers.get('If-Range')
  const range = tag && tag !== etag ? null : rangeOf(request.headers.get('Range'), size)
  if (range === false) {
    headers.set('Content-Range', `bytes */${size}`)
    return new Response(null, { status: 416, headers })
  }
  const [from, to] = range ?? [0, size - 1]
  headers.set('Content-Length', String(to - from + 1))
  if (range) headers.set('Content-Range', `bytes ${from}-${to}/${size}`)
  const status = range ? 206 : 200
  if (request.method === 'HEAD') return new Response(null, { status, headers })

  // The machine holding the item, asked for once: going through archive.org's redirect costs a second request a page, and
  // Al-Baqarah's 48 pages would then pass the 50 a Worker may make.
  const node = await memo(`masrawi/node/${t.item}`, 6 * 3600, ctx, async () => {
    const m = await (await fetch(`https://archive.org/metadata/${t.item}`)).json()
    if (!m.server || !m.dir) throw new Error(`${t.item} has no server`)
    return `https://${m.server}${m.dir}`
  }).catch(() => null)
  const get = async ([p, a, b]) => {
    const file = `Page_${String(p).padStart(3, '0')}.mp3`
    for (const base of [node, `https://archive.org/download/${t.item}`]) {
      if (!base) continue
      const r = await fetch(`${base}/${file}`, { headers: { Range: `bytes=${a}-${b - 1}` } }).catch(() => null)
      if (r?.status === 206) return r
      void r?.body?.cancel()
    }
    throw new Error(`page ${p} of ${t.item} did not answer`)
  }
  const want = slice(pieces, from, to)
  let first
  try {
    first = await get(want[0])
  } catch (e) {
    return new Response(e.message, { status: 502, headers: cors })
  }
  if (want.length === 1) return new Response(first.body, { status, headers })
  // Each next page is asked for only when the one before has been read, so a listener who stops costs nothing more.
  const { readable, writable } = new FixedLengthStream(to - from + 1)
  ctx.waitUntil(
    (async () => {
      try {
        await first.body.pipeTo(writable, { preventClose: true })
        for (const w of want.slice(1)) await (await get(w)).body.pipeTo(writable, { preventClose: true })
        await writable.close()
      } catch (e) {
        await writable.abort(e).catch(() => {})
      }
    })(),
  )
  return new Response(readable, { status, headers })
}
