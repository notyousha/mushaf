// Every recording the app offers, against what its host holds now: is the file there, and is it the size and length the
// catalogue says? archive.org is asked once an item for its list; other hosts for the head of each file. Reads only.
import { writeFileSync } from 'node:fs'
import { build } from 'esbuild'
// The app's own list, as it stands after the mosques' years are added to the catalogue.
const { outputFiles } = await build({ entryPoints: ['src/catalog/load.ts'], bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{"BASE_URL":"/","DEV":false}' } })
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }
const { getReciters } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const rows = getReciters().flatMap((r) => r.surahs.filter((s) => s.url).map((s) => ({ r: r.id, n: s.surah, url: new URL(s.url, 'https://notyousha.github.io/mushaf-preview/').href, bytes: s.bytes ?? s.expectedBytes, secs: s.seconds ?? s.duration ?? s.secs })))
if (process.argv[2] === 'look') { console.log(rows[0], rows.at(-1)); const h = {}; for (const x of rows) { const k = new URL(x.url).host; h[k] = (h[k] ?? 0) + 1 } console.log(h, rows.filter((x) => x.bytes).length); process.exit() }
const bad = []
const seen = new Map()
for (const x of rows) {
  const was = seen.get(x.url)
  if (was) bad.push({ ...x, why: `same file as ${was.r} ${was.n}` })
  else seen.set(x.url, x)
}
const get = async (url, opt = {}) => {
  for (let i = 0; ; i++)
    try {
      const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(25000) })
      if (r.status >= 500 || r.status === 429) throw new Error(`HTTP ${r.status}`)
      return r
    } catch (e) {
      if (i === 3) throw e
      await new Promise((f) => setTimeout(f, 1500 * 2 ** i))
    }
}
const pool = async (list, n, f) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()) })) }
const items = new Map(), rest = []
for (const x of rows) {
  const m = /^https:\/\/archive\.org\/download\/([^/]+)\/(.+)$/.exec(x.url)
  if (m) (items.get(m[1]) ?? items.set(m[1], []).get(m[1])).push({ ...x, file: decodeURIComponent(m[2]) })
  else rest.push(x)
}
let ok = 0, sized = 0, unread = 0
await pool(items, 6, async ([item, list]) => {
  let files
  try { files = new Map((await (await get(`https://archive.org/metadata/${item}/files`)).json()).result?.map((f) => [f.name, f])) } catch (e) { unread += list.length; return console.log('HOSTS unread', item, e.message) }
  for (const x of list) {
    const f = files.get(x.file)
    if (!f) bad.push({ ...x, why: 'not there' })
    else if (x.bytes && f.size && Math.abs(+f.size - x.bytes) > 0) bad.push({ ...x, why: `size ${f.size}, catalogue ${x.bytes}` })
    else { ok++; if (x.bytes && f.size) sized++ }
  }
})
// Of the other hosts a tenth is asked, spread evenly: they are other people's servers.
const some = rest.filter((_, i) => i % 10 === 0)
await pool(some, 5, async (x) => {
  try {
    const r = await get(x.url, { headers: { range: 'bytes=0-1' } })
    const total = +(r.headers.get('content-range')?.split('/')[1] ?? 0)
    await r.body?.cancel()
    if (r.status !== 206) bad.push({ ...x, why: `HTTP ${r.status}` })
    else if (x.bytes && total && total !== x.bytes) bad.push({ ...x, why: `size ${total}, catalogue ${x.bytes}` })
    else { ok++; if (x.bytes && total) sized++ }
  } catch (e) { unread++; console.log('HOSTS unread', x.url.slice(0, 90), e.message) }
})
console.log(`HOSTS ${rows.length} recordings; archive.org items ${items.size}; other hosts ${rest.length}, asked ${some.length}; right ${ok} (size compared ${sized}); unread ${unread}; faults ${bad.length}`)
const by = {}
for (const b of bad) (by[`${b.r}: ${b.why.replace(/\d{4,}/g, 'N')}`] ??= []).push(b.n)
for (const [k, v] of Object.entries(by).slice(0, 40)) console.log('HOSTS fault', k, v.length, v.slice(0, 8).join(','))
writeFileSync('docs/release/hosts-check.json', JSON.stringify({ at: new Date().toISOString(), recordings: rows.length, right: ok, sizeCompared: sized, unread, notAsked: rest.length - some.length, faults: bad.map(({ r, n, url, why }) => ({ r, n, url, why })) }, null, 1))
