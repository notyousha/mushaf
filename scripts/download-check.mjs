// The download button, for one short surah from every place the app fetches sound from: pressed, the bytes counted against the
// host's own number, played with the internet off, removed on the row, saved again and removed in Settings, and nothing left behind.
//   node scripts/download-check.mjs [chromium|webkit]     (a built app in dist/)
import { settled } from './lib/settled.mjs'
import * as pw from 'playwright'
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

// One reciter and surah for each host in the catalogue.
const FROM = [
  ['maasrawi-khalaf', 112], ['burhaji-nabawi', 97], ['turki', 112], ['nabawi-1420', 108],
  ['qdc-husary', 108], ['luhaidan', 112], ['muhanna', 108], ['abu-zaid', 112],
]
const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  const body = readFileSync(p)
  const r = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '')
  const type = { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' }
  if (!r) return res.writeHead(200, type).end(body)
  const end = Math.min(r[2] ? +r[2] : body.length - 1, body.length - 1)
  res.writeHead(206, { ...type, 'content-range': `bytes ${r[1]}-${end}/${body.length}` }).end(body.subarray(+r[1], end + 1))
})
await new Promise((r) => server.listen(4175, r))
const engine = process.argv[2] || 'chromium'
const browser = await pw[engine].launch()
let bad = 0

/** What the device holds of a surah: its record, and the bytes of its pieces. */
const held = (page, key) =>
  page.evaluate(
    (key) =>
      new Promise((ok, no) => {
        const o = indexedDB.open('mushaf-preview')
        o.onerror = () => no(o.error)
        o.onsuccess = () => {
          const tx = o.result.transaction(['downloads', 'chunks'])
          const m = tx.objectStore('downloads').get(key)
          const c = tx.objectStore('chunks').getAll(IDBKeyRange.bound(`${key}:`, `${key};`))
          tx.oncomplete = () => {
            o.result.close()
            ok({ url: m.result?.url, state: m.result?.state, total: m.result?.totalBytes, bytes: c.result.reduce((n, x) => n + (x.buf.byteLength ?? x.buf.size), 0) })
          }
        }
      }),
    key,
  )
const until = async (page, what, fn, ms = 60_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(300)) if (await fn()) return
  throw new Error(`${what}: not within ${ms / 1000} s`)
}

async function one([id, surah]) {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 402, height: 874 }, serviceWorkers: 'block' })
  await ctx.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      window.__sound = this
      return play.call(this)
    }
  })
  // The app's own sound server answers only the app's address, and this is not it: its bytes are real, its leave is given here.
  await ctx.route(/workers\.dev/, async (route) => {
    const res = await route.fetch()
    await route.fulfill({ response: res, headers: { ...res.headers(), 'access-control-allow-origin': '*' } })
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20_000)
  const asked = []
  page.on('dialog', (d) => (asked.push(d.message()), void d.accept()))
  let step = 'open'
  const key = `${id}:${surah}`
  try {
    await page.goto(`http://localhost:4175${BASE}#/2/reciter/${id}`)
    const row = page.locator('li', { has: page.locator('.sh-num', { hasText: new RegExp(`^${surah}$`) }) }).first()
    const save = row.locator('.sv-one')
    const on = () => row.locator('.sv-one.on').count()
    step = 'download'
    await save.click()
    await until(page, 'the tick', on)
    const got = await held(page, key)
    const host = +(await fetch(new URL(got.url, `http://localhost:4175${BASE}`), { headers: { range: 'bytes=0-0' } })).headers.get('content-range')?.split('/')[1]
    if (got.state !== 'complete' || got.bytes !== got.total || got.bytes !== host) throw new Error(`holds ${got.bytes} of ${got.total}, the host says ${host}, ${got.state}`)
    step = 'play with no internet'
    await ctx.setOffline(true)
    await row.locator('.sh-item').click()
    await until(page, 'sound moving', () => page.evaluate(() => (window.__sound?.currentTime ?? 0) > 1), 20_000)
    const src = await page.evaluate(() => window.__sound.currentSrc.slice(0, 5))
    if (src !== 'blob:') throw new Error(`played from ${src}, not from the device`)
    await page.evaluate(() => window.__sound.pause())
    step = 'remove on the row'
    await save.click()
    await until(page, 'the arrow again', async () => !(await on()), 10_000)
    const left = await held(page, key)
    if (left.state || left.bytes) throw new Error(`${left.bytes} bytes left behind`)
    step = 'download again'
    await ctx.setOffline(false)
    await save.click()
    await until(page, 'the tick', on)
    step = 'remove in Settings'
    await page.evaluate(() => (location.hash = '#/2/settings/offline'))
    const gone = page.locator('.st-line', { hasText: /1 surah · / }).locator('.st-remove')
    await gone.click()
    await gone.waitFor({ state: 'detached' })
    const last = await held(page, key)
    if (last.state || last.bytes) throw new Error(`${last.bytes} bytes left behind`)
    if (asked.length !== 2) throw new Error(`asked ${asked.length} times before removing, not twice`)
    console.log(`DOWNLOAD ok   ${engine} ${key} ${new URL(got.url, 'http://the-app').host}: ${got.bytes} bytes, played offline, removed both ways`)
  } catch (e) {
    bad++
    console.log(`DOWNLOAD FAIL ${engine} ${key} at "${step}": ${String(e).split('\n')[0]}`)
    await page.screenshot({ path: `download-${id}.png` }).catch(() => {})
  }
  await ctx.close()
}
const todo = [...FROM]
await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) await one(todo.shift()) }))
await browser.close()
server.close()
console.log(bad ? `${bad} of ${FROM.length} failed` : `all ${FROM.length} hosts`)
process.exit(bad ? 1 : 0)
