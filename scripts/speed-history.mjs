// The same steps on several builds, taking turns on one machine, so a slow machine is slow for all of them (speed-history.yml).
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const [root, ...names] = process.argv.slice(2)
const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' }
let on = names[0]
createServer((q, s) => {
  const p = join(root, on, new URL(q.url, 'http://x').pathname.slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return s.writeHead(404).end()
  s.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
}).listen(4173)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const mid = (a) => Math.round([...a].sort((x, y) => x - y)[a.length >> 1] ?? 0)
const LEGS = [
  ['Listen', '#/2/library/makkah', '.ya-stage, .fd-hero, .fd'],
  ['Mushaf', '#/2/mushaf/50', '.pg-page .qf, .pg-page .rp'],
  ['Settings', '#/2/settings', '.st-group'],
  ['Year', '#/2/ramadan/makkah/1440', '.sh-surah'],
  ['Search', '#/2/search', '.sh-input'],
  ['Home', '#/2', '.nh-card, .hs-stage'],
]
const got = {}
const browser = await chromium.launch()
for (let round = 0; round < 3; round++) for (const name of round % 2 ? [...names].reverse() : names) {
  if (!existsSync(join(root, name, 'index.html'))) continue
  on = name
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
  await ctx.addInitScript(() => {
    window.__long = 0
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__long += e.duration - 50))).observe({ type: 'longtask', buffered: true })
  })
  const page = await ctx.newPage()
  await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto(`http://localhost:4173${BASE}#/2`)
  await wait(5000)
  const put = (k, v) => ((got[k] ??= {})[name] ??= []).push(v)
  put('opening held', await page.evaluate(() => window.__long))
  for (let i = 0; i < 2; i++) for (const [leg, h, sel] of LEGS) {
    const r = await page.evaluate(async ([h, sel]) => {
      const long = window.__long
      const t = performance.now()
      location.hash = h
      while (!document.querySelector(sel) && performance.now() - t < 8000) await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const ms = performance.now() - t
      await new Promise((r) => setTimeout(r, 900))
      return { ms, held: window.__long - long }
    }, [h, sel])
    if (i) { put(leg, r.ms); put(`${leg} held`, r.held) }
  }
  await ctx.close()
}
console.log('SPEED ' + ['ms'.padEnd(16), ...names.map((n) => n.slice(0, 10).padStart(11))].join(''))
for (const [k, by] of Object.entries(got)) console.log('SPEED ' + [k.padEnd(16), ...names.map((n) => String(by[n] ? mid(by[n]) : '-').padStart(11))].join(''))
await browser.close()
process.exit(0)
