// How fast the app is, in numbers (.github/workflows/perf.yml): the same steps on two builds, on a phone-sized Chromium
// slowed four times, over a 10 Mbit line. A runner in a data centre is not a phone: compare the two columns, not one with a promise.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const DIR = process.argv[2] || 'dist'
const NAME = process.argv[3] || 'now'
const SLOW = Number(process.env.SLOW ?? 4)
const ROUNDS = 11
const PORT = Number(process.argv[4] || 4173)
const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' }
const zipped = new Map()
createServer((req, res) => {
  const p = join(DIR, decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  const text = /\.(html|m?js|css|json|svg)$/.test(p)
  // GitHub Pages sends text zipped.
  if (text && !zipped.has(p)) zipped.set(p, gzipSync(readFileSync(p)))
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', ...(text ? { 'content-encoding': 'gzip' } : {}) }).end(text ? zipped.get(p) : readFileSync(p))
}).listen(PORT)
const URL0 = `http://localhost:${PORT}${BASE}`
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const at = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]
const mid = (a) => at(a, 0.5)
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] })
const out = {}
const put = (k, v) => {
  out[k] = Math.round(v)
  console.log(`PERF ${NAME} ${k}: ${out[k]}`)
}

async function open(serviceWorkers = 'block') {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers })
  await ctx.addInitScript(() => {
    window.__long = 0
    window.__lcp = 0
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__long += Math.max(0, e.duration - 50)))).observe({ type: 'longtask', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true })
  })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW })
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 1.25e6, uploadThroughput: 4e5 })
  return { ctx, page, cdp }
}
const vitals = (page) => page.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0, lcp: window.__lcp, long: window.__long, sent: performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0) / 1024, n: performance.getEntriesByType('resource').length, twice: (() => { const c = {}; for (const r of performance.getEntriesByType('resource')) c[r.name] = (c[r.name] ?? 0) + 1; return Object.entries(c).filter(([, n]) => n > 1).map(([u, n]) => `${n}x ${u.slice(-60)}`) })() }))

// Cold and warm.
{
  const cold = []
  for (let i = 0; i < 3; i++) {
    const { ctx, page } = await open()
    await page.goto(URL0 + '#/2')
    await wait(7000)
    cold.push(await vitals(page))
    await ctx.close()
  }
  for (const k of ['fcp', 'lcp', 'long', 'sent', 'n']) put(`cold ${{ fcp: 'first paint ms', lcp: 'largest paint ms', long: 'blocked ms', sent: 'fetched KB', n: 'requests' }[k]}`, mid(cold.map((x) => x[k])))
  if (cold[0].twice.length) console.log(`PERF ${NAME} asked for twice: ${cold[0].twice.slice(0, 6).join(' | ')}`)
  const { ctx, page } = await open('allow')
  await page.goto(URL0 + '#/2')
  await wait(12000)
  const warm = []
  for (let i = 0; i < 3; i++) {
    await page.reload()
    await wait(4000)
    warm.push(await vitals(page))
  }
  put('warm first paint ms', mid(warm.map((x) => x.fcp)))
  put('warm blocked ms', mid(warm.map((x) => x.long)))
  await ctx.close()
}
// Steps within the app: from the tap to the new screen drawn.
{
  const { ctx, page, cdp } = await open()
  await page.goto(URL0 + '#/2')
  await wait(6000)
  /** Until `sel` is there and a frame with it has been drawn, and the time the main thread was held meanwhile. */
  const step = async (act, sel) =>
    page.evaluate(
      async ([a, s]) => {
        const long = window.__long
        const t = performance.now()
        new Function(a)()
        while (!document.querySelector(s) && performance.now() - t < 15000) await new Promise((r) => requestAnimationFrame(r))
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const ms = performance.now() - t
        await new Promise((r) => setTimeout(r, 900))
        return { ms, long: window.__long - long }
      },
      [act, sel],
    )
  const to = (h) => `location.hash=${JSON.stringify(h)}`
  const LEGS = [
    ['Listen', to('#/2/library/makkah'), '.ya-stage'],
    ['Mushaf page', to('#/2/mushaf/50'), '.pg-page .qf, .pg-page .rp'],
    // The page turned from is marked: it is still there when the turn begins, and was taken for the new one.
    ['next page', `document.querySelectorAll('.pg-page .qf:not(.pg-side):not(.pg-held)').forEach((x) => x.setAttribute('data-was', ''));${to('#/2/mushaf/51')}`, '.pg-page .qf:not(.pg-side):not(.pg-held):not(.qf-loading):not([data-was])'],
    ['Me', to('#/2/me'), '.me, .me-top'],
    ['Settings', to('#/2/settings'), '.st-group'],
    ['an archive year', to('#/2/ramadan/makkah/1440'), '.sh-surah'],
    ['search', to('#/2/search'), '.sh-input'],
    ['Home', to('#/2'), '.nh-card'],
  ]
  const got = Object.fromEntries(LEGS.map(([n]) => [n, []]))
  for (let i = 0; i < ROUNDS; i++) for (const [n, act, sel] of LEGS) got[n].push(await step(act, sel))
  // The first time a screen is opened it is fetched too; after that it is the app alone.
  for (const [n] of LEGS) {
    put(`${n}: first time ms`, got[n][0].ms)
    put(`${n}: again ms`, mid(got[n].slice(1).map((x) => x.ms)))
  }
  // The nine in ten of the slowest legs, and the main thread held, a change.
  for (const [n] of LEGS) {
    put(`${n}: 95 in 100 within ms`, at(got[n].slice(1).map((x) => x.ms), 0.95))
    put(`${n}: held, a time ms`, mid(got[n].slice(1).map((x) => x.long)))
  }
  put('blocked in 32 screen changes ms', LEGS.flatMap(([n]) => got[n].slice(0, 4)).reduce((a, x) => a + x.long, 0))
  // A finger on the tabs: from the touch to the next picture drawn, as the browser itself reports it.
  await page.evaluate(() => {
    window.__taps = []
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.interactionId && window.__taps.push([e.interactionId, e.duration]))).observe({ type: 'event', durationThreshold: 16 })
  })
  const tapped = async () => {
    const by = new Map()
    for (const [id, d] of await page.evaluate(() => window.__taps.splice(0))) by.set(id, Math.max(by.get(id) ?? 0, d))
    return [...by.values()]
  }
  await page.evaluate(() => (location.hash = '#/2'))
  await wait(1500)
  for (let i = 0; i < 20; i++) {
    const t = page.locator('.sh-dock .dock-tab').nth([1, 0, 4, 0][i % 4])
    await t.tap({ timeout: 5000 }).catch(() => {})
    await wait(900)
    if (!(await page.locator('.sh-dock .dock-tab').count())) await page.evaluate(() => (location.hash = '#/2'))
  }
  const taps = await tapped()
  if (taps.length) {
    put('a tap on a tab, to the next picture ms', mid(taps))
    put('a tap on a tab, 95 in 100 within ms', at(taps, 0.95))
  }
  // Typing in search: from the last letter to its results drawn.
  const found = []
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => (location.hash = '#/2/search'))
    await wait(1200)
    const word = ['kahf', 'mulk', 'yaseen', 'husary', 'rahman', 'sudais'][i]
    found.push(await page.evaluate(async (w) => {
      const el = document.querySelector('.sh-input')
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      const before = document.querySelector('main').textContent
      const t = performance.now()
      set.call(el, w)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      while (document.querySelector('main').textContent === before && performance.now() - t < 8000) await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      return performance.now() - t
    }, word))
    await page.evaluate(() => (location.hash = '#/2'))
    await wait(500)
  }
  put('search, typed to found ms', mid(found))
  put('search, slowest of six ms', Math.max(...found))
  // Sound: from the tap to it being heard.
  await page.evaluate(() => (location.hash = '#/2/ramadan/makkah/1440'))
  await wait(2500)
  const heard = await page.evaluate(async () => {
    const t = performance.now()
    document.querySelector('.fd-go').click()
    while (performance.now() - t < 20000) {
      if (navigator.mediaSession?.playbackState === 'playing' || document.querySelector('[aria-label="Pause"]')) return performance.now() - t
      await new Promise((r) => setTimeout(r, 20))
    }
    return 20000
  })
  put('sound after a tap ms (the archive host included)', heard)
  // Memory: fifty rounds of the five tabs.
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6
  }
  const nodes = async () => (await cdp.send('Memory.getDOMCounters')).nodes
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  const round = async (k) => { for (let i = 0; i < k; i++) for (const h of ['#/2', '#/2/library/makkah', '#/2/mushaf/50', '#/2/recite/50', '#/2/me']) { await page.evaluate((x) => (location.hash = x), h); await wait(140) } await wait(1500) }
  await round(5)
  const [h0, n0] = [await heap(), await nodes()]
  await round(30)
  put('memory after 5 rounds of the tabs MB', h0)
  put('memory after 30 more MB', await heap())
  put('page elements kept, after less before', (await nodes()) - n0)
  await ctx.close()
}
mkdirSync('perf', { recursive: true })
writeFileSync(`perf/${NAME}.json`, JSON.stringify(out, null, 1))
await browser.close()
process.exit(0)
