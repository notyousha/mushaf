// The claim "works offline", tried as a reader would: voice following saved in Settings with internet, then the server gone
// for good, and the app force-closed and opened again ten times, a real recitation of al-Ikhlas in the microphone each time.
// Then every page of the Quran, opened with no internet, against the app's own text, word for word. CI only (offline.yml).
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'

const BASE = '/mushaf-preview/'
// Split over machines: some take the recitations, one takes the pages.
const CYCLES = Number(process.env.CYCLES ?? 10)
/** Which quarter of the pages, 1 to 4; 0 for none. One tab at a time: a browser holds back the ones it does not show. */
const QUARTER = Number(process.env.PAGES ?? 1)
const PAGES = QUARTER > 0
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webp': 'image/webp', '.mp3': 'audio/mpeg' }
const server = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let f = join('dist', p.slice(BASE.length) || 'index.html')
  if (!p.startsWith(BASE) || !existsSync(f)) return res.writeHead(404).end()
  if (!extname(f)) f = join(f, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f))
})
await new Promise((r) => server.listen(4174, r))
const origin = 'http://localhost:4174' + BASE
const out = 'offline-proof'
mkdirSync(out, { recursive: true })
const profile = resolve('offline-profile')
rmSync(profile, { recursive: true, force: true })

/** Every request that left the browser for the network, by kind: with no internet, and while a voice is heard. */
let left = []
const launch = async (offline) => {
  const ctx = await chromium.launchPersistentContext(profile, {
    viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, offline,
    args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('voice.wav')}`],
  })
  ctx.on('request', (r) => left.push({ url: r.url(), method: r.method(), body: r.postDataBuffer()?.length ?? 0, type: r.resourceType() }))
  return ctx
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (page, fn, ms, why) => {
  const end = Date.now() + ms
  for (;;) {
    const x = await page.evaluate(fn)
    if (x) return x
    if (Date.now() > end) throw new Error(`${why}: not so after ${ms / 1000} s`)
    await wait(100)
  }
}
const report = { cycles: [], pages: null }
let bad = 0
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}`) }

// 1. With internet, once: the app, and voice following saved from Settings.
let ctx = await launch(false)
let page = ctx.pages()[0] ?? (await ctx.newPage())
await page.goto(origin + 'privacy.html')
await page.evaluate(() => { for (const k of ['v2-welcome', 'v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:' + k, '1') })
await page.goto(origin + '#/2')
await until(page, async () => {
  if (!navigator.serviceWorker.controller) return false
  for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) if (/mushaf-layout-/.test(r.url)) return true
  return false
}, 90000, 'the app is kept')
await page.goto('about:blank')
await page.goto(origin + '#/2/settings/offline')
const t0 = Date.now()
await page.locator('.st-voice button').click()
await until(page, () => document.querySelector('.st-voice .st-ok'), 120000, 'voice following is saved from Settings')
say(true, `voice following saved from Settings in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
await page.locator('.st-voice').screenshot({ path: `${out}/settings.png` })

// 2. Heard with internet: nothing of the voice may leave.
const recite = async (hash) => {
  await page.goto('about:blank')
  left = []
  const opened = Date.now()
  await page.goto(origin + hash)
  await until(page, () => document.querySelectorAll('[data-k^="112:"]').length >= 15, 30000, 'the page shows')
  const shows = Date.now() - opened
  await until(page, () => document.querySelector('.rd-recite:not([disabled]):not(.busy)'), 60000, 'the listener is ready')
  const ready = Date.now() - opened
  const hiddenBefore = await page.evaluate(() => document.querySelectorAll('[data-k^="112:"].rp-hidden').length)
  await page.locator('.rd-recite').click()
  const tapped = Date.now()
  const words = () => [...document.querySelectorAll('[data-k^="112:"].rp-shown')].length
  await until(page, words, 40000, 'a first word is heard')
  const first = Date.now() - tapped
  let n = 0
  try { await until(page, () => !document.querySelector('[data-k^="112:"].rp-hidden'), 40000, 'every word is heard') } catch { /* counted below */ }
  n = await page.evaluate(words)
  const wrong = await page.evaluate(() => [...document.querySelectorAll('[data-k^="112:"].rp-mistake, [data-k^="112:"].rp-harakat')].map((e) => e.dataset.k))
  return { shows, ready, first, words: n, hiddenBefore, wrong }
}
const online = await recite('#/2/hifz/604')
const strangers = left.filter((r) => !r.url.startsWith('http://localhost:4174') && !/^(data|blob|about):/.test(r.url))
const sent = left.filter((r) => r.body > 0 || r.method !== 'GET')
say(online.words === 15 && !online.wrong.length, `with internet: ${online.words} of 15 words heard, marked wrong: ${online.wrong.join(' ') || 'none'}`)
say(!sent.length, `while listening, requests that carried anything out: ${sent.length}; to other sites (page print and fonts): ${[...new Set(strangers.map((r) => new URL(r.url).host))].join(', ') || 'none'}`)
report.online = { ...online, sent, hosts: [...new Set(strangers.map((r) => new URL(r.url).host))] }

// 3. The internet goes in the middle of a recitation.
await page.goto('about:blank')
await page.goto(origin + '#/2/hifz/604')
await until(page, () => document.querySelector('.rd-recite:not([disabled]):not(.busy)') && document.querySelector('[data-k^="112:"].rp-hidden'), 60000, 'ready again')
await page.locator('.rd-recite').click()
await until(page, () => document.querySelectorAll('[data-k^="112:"].rp-shown').length > 2, 40000, 'heard before the cut')
await ctx.setOffline(true)
server.close()
server.closeAllConnections()
await until(page, () => !document.querySelector('[data-k^="112:"].rp-hidden'), 40000, 'heard to the end').then(() => say(true, 'the internet cut in the middle of a recitation: followed to the end'), (e) => say(false, String(e)))
await ctx.close()

// 4. Force-closed, opened with no internet and no server, again and again.
for (let i = 1; i <= CYCLES; i++) {
  ctx = await launch(true)
  page = ctx.pages()[0] ?? (await ctx.newPage())
  try {
    const r = await recite('#/2/hifz/604')
    report.cycles.push(r)
    say(r.words === 15 && !r.wrong.length && r.hiddenBefore === 15, `offline ${i}: page in ${r.shows} ms, listener ready in ${r.ready} ms, first word ${r.first} ms after the tap, ${r.words} of 15 words, marked wrong: ${r.wrong.join(' ') || 'none'}`)
  } catch (e) {
    report.cycles.push({ error: String(e) })
    say(false, `offline ${i}: ${String(e).split('\n')[0]}`)
    await page.screenshot({ path: `${out}/fail-${i}.png` }).catch(() => {})
  }
  await ctx.close()
}

// 5. A Hifz exam with no internet: a question on al-Ikhlas, answered by voice and marked.
if (QUARTER === 1) {
  ctx = await launch(true)
  page = ctx.pages()[0] ?? (await ctx.newPage())
  try {
    await page.goto(origin + '#/2/challenge')
    await page.locator('.ex-opts [role="radio"]').first().click()
    await page.locator('.ex-select').selectOption('112')
    for (const g of ['ex-count', 'ex-follow']) await page.locator(`[aria-labelledby="${g}"] [role="radio"]`).first().click()
    await page.locator('.rd-main').click()
    await until(page, () => document.querySelector('.listen-pill') && !document.querySelector('.listen-pill.busy') && !/ready…/.test(document.querySelector('.rd-foot')?.textContent ?? '…'), 60000, 'the exam listens')
    await page.locator('.listen-pill').click()
    const said = await until(page, () => document.querySelector('.ex-score[role="status"]')?.textContent, 60000, 'the answer is marked')
    say(true, `offline: a Hifz exam question asked, heard and marked (${said.slice(0, 90)})`)
  } catch (e) {
    say(false, `offline exam: ${String(e).split('\n')[0]}`)
  }
  await page.screenshot({ path: `${out}/exam.png` }).catch(() => {})
  await ctx.close()
}

// 6. All 604 pages with no internet, against the app's own text.
if (PAGES) {
ctx = await launch(true)
const layout = JSON.parse(readFileSync('data/mushaf-layout.json', 'utf8')).pages
const wrongPages = []
const tab = ctx.pages()[0] ?? (await ctx.newPage())
let checked = 0
let prints = 0
const from = Date.now()
await tab.goto(origin + `#/2/mushaf/${(QUARTER - 1) * 151 + 1}`)
  for (let n = (QUARTER - 1) * 151 + 1; n <= QUARTER * 151 && wrongPages.length < 8; n++) {
    checked++
    const want = layout[n - 1].flatMap((l) => l.w.map((w) => [w[1], w[0]])).filter(([k]) => k)
    await tab.evaluate((x) => { location.hash = `#/2/mushaf/${x}` }, n)
    let miss = null
    for (let k = 0; k < 60; k++) {
      miss = await tab.evaluate((want) => {
        // The print, still on the device from when it was opened with internet, is drawn in the codes of its own font:
        // there every word's place is checked, not its letters.
        const print = !!document.querySelector('.rd-page .qf:not(.pg-side, .pg-held):not(.qf-loading)')
        const el = new Map([...document.querySelectorAll('.rd-page [data-k]')].map((e) => [e.dataset.k, e.textContent]))
        const m = want.filter(([k, w]) => print ? !el.has(k) : (el.get(k) ?? '').replace(/\s|\u200c$/g, '') !== w.replace(/\s/g, ''))
        return m.length ? { missing: m.length, of: want.length, first: m[0], saw: el.get(m[0][0]) ?? null } : print ? 'print' : null
      }, want)
      if (!miss || miss === 'print') break
      await wait(150)
    }
    if (miss === 'print') prints++
    else if (miss) wrongPages.push({ page: n, ...miss })
  }
report.pages = { checked, wrong: wrongPages.length, list: wrongPages.slice(0, 20), seconds: Math.round((Date.now() - from) / 1000) }
say(!wrongPages.length, `offline: pages ${(QUARTER - 1) * 151 + 1} on, ${checked} opened, ${checked - wrongPages.length - prints} the same as the app's text word for word, ${prints} as the print fetched before with every word in place (${report.pages.seconds} s)${wrongPages.length ? ' ' + JSON.stringify(wrongPages.slice(0, 3)) : ''}`)
await tab.screenshot({ path: `${out}/page.png` })
await ctx.close()
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1))
process.exit(bad ? 1 : 0)
