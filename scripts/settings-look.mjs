// Side branch only: the reading card, every page of it, on small, usual and wide screens, by day, night and in Arabic.
import { createServer } from 'node:http'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, extname } from 'node:path'
import { webkit, chromium } from 'playwright'
const BASE = '/mushaf-preview/'
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
createServer((q, r) => { const p = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(BASE.length) || 'index.html'); if (!existsSync(p)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': T[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p)) }).listen(4173)
mkdirSync('pics', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const RUNS = [['day', 393, 852, 'cream', 'en', webkit], ['night', 393, 852, 'black', 'en', webkit], ['small', 360, 640, 'rose', 'en', chromium], ['ar', 393, 852, 'cream', 'ar', webkit]]
let bad = 0
await Promise.all(RUNS.map(async ([name, width, height, paper, lang, kind]) => {
  const b = await kind.launch()
  const page = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' })).newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  const step = async (what, f) => { try { await f() } catch (e) { bad++; console.log('FAIL', name, what, e.message.split('\n')[0]) } }
  const shot = async (n) => {
    await wait(1300)
    await page.screenshot({ path: `pics/${name}-${n}.png` })
    const o = await page.evaluate(() => {
      const c = document.querySelector('.rd-card2'), r = c.getBoundingClientRect(), out = []
      for (const e of c.querySelectorAll('*')) { if (getComputedStyle(e).visibility === 'hidden') continue; const q = e.getBoundingClientRect(); if (q.width && (q.left < r.left - 1 || q.right > r.right + 1)) out.push(e.className || e.tagName) }
      for (const e of c.querySelectorAll('.rc-row > span')) if (getComputedStyle(e).visibility !== 'hidden' && e.scrollWidth > e.clientWidth + 1) out.push('cut: ' + e.textContent)
      return { top: Math.round(r.top), height: Math.round(r.height), scrolls: c.scrollHeight > c.clientHeight + 1, out }
    })
    console.log('LOOK', name, n, JSON.stringify(o))
    if (o.out.length) bad++
  }
  await page.goto('http://localhost:4173' + BASE + '#/2')
  await page.evaluate(([paper, lang]) => { for (const [k, v] of Object.entries({ 'v2-paper': paper, 'v2-welcomed': '1', lang })) for (const ns of ['mushaf-preview:', 'mushaf-preview-', 'mushaf-preview.']) localStorage.setItem(ns + k, v) }, [paper, lang])
  console.log('KEYS', name, await page.evaluate(() => Object.keys(localStorage).join(' ').slice(0, 300)))
  await page.goto('http://localhost:4173' + BASE + '#/2/mushaf/50')
  await page.reload()
  await wait(5000)
  await page.screenshot({ path: `pics/${name}-0page.png` })
  const open = () => page.locator('.rd-tools button, .rd-bar button').filter({ has: page.locator('rect[x="6.200"]') }).first().click({ timeout: 8000 })
  const tab = (n) => page.locator('.rc-top [role=tab]').nth(n).click({ timeout: 5000 })
  const row = (pane, n) => page.locator('.rc-pane').nth(pane).locator('.rc-row').nth(n).click({ timeout: 5000 })
  const back = async () => { await page.locator('.rc-head .rc-x').first().click({ timeout: 5000 }); await wait(400) }
  await step('open', open)
  await step('reading', () => shot('1reading'))
  await step('heights', async () => { const h = await page.evaluate(() => [...document.querySelectorAll('.rc-pane')].map((p) => { const l = p.lastElementChild.getBoundingClientRect(), q = p.getBoundingClientRect(); return [Math.round(q.height), Math.round(q.bottom - l.bottom), Math.round(p.scrollHeight)] })); console.log('HEIGHTS', name, JSON.stringify(h)); if (h.some(([a, gap]) => gap > 2)) throw new Error('empty space') })
  await step('theme', async () => { await row(0, 0); await shot('2theme'); await page.locator('.rc-tiles button').nth(3).click(); await shot('3theme-picked'); await page.locator('.rc-list button.rc-row').last().click(); await shot('4ink'); await page.locator('.rc-dots').last().locator('button').nth(3).click(); await shot('4silk'); await back(); await back() })
  await step('font', async () => { await row(0, 1); await shot('5font'); await back() })
  await step('marks', async () => { await row(0, 3); await shot('6marks'); await back() })
  await step('screen', async () => { await row(0, 6); await shot('7screen'); await back() })
  await step('slide', async () => { const i = page.locator('.rc-pane').nth(0).locator('input[type=range]'); const r = await i.boundingBox(); await page.mouse.move(r.x + 14, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width * 0.62, r.y + r.height / 2, { steps: 6 }); await shot('8held'); await page.mouse.up(); await shot('8size') })
  await step('translation', async () => { const was = await page.locator('.rc-top').boundingBox(); await tab(1); await wait(1500); await shot('9translation'); const is = await page.locator('.rc-top').boundingBox(); if (Math.abs(was.y - is.y) > 1) throw new Error(`tabs moved ${was.y} to ${is.y}`); await row(1, 4); await page.locator('.rd-card2 [role=radio]').last().click(); await shot('a-gap'); await back(); })
  await step('words', async () => { await tab(2); await wait(2500); await shot('c-words'); await page.locator('.rc-pane').nth(2).locator('.rd-switch input').first().click({ force: true }); await shot('d-no-meaning') })
  await step('close', async () => { await page.locator('.rc-top .rc-x').click(); await wait(900); if (await page.locator('.rd-card2').count()) throw new Error('still open'); await page.screenshot({ path: `pics/${name}-e-closed.png` }) })
  if (name === 'day') await step('pill', async () => {
    await page.goto('http://localhost:4173' + BASE + '#/lab'); await page.reload(); await wait(3500)
    const pill = page.locator('.lab-pill-stage'); await pill.scrollIntoViewIfNeeded({ timeout: 6000 })
    for (const h of ['mauiza', 'emerald', 'gold', 'rose', 'night']) { await page.evaluate((h) => { document.documentElement.dataset.silk = h; document.querySelector('.listen-pill').classList.remove('off'); document.querySelector('.listen-pill .flow').style.setProperty('--lvl', '0.8') }, h); await wait(500); await pill.screenshot({ path: `pics/pill-${name}-${h}.png` }) }
  })
  if (errs.length) { bad++; console.log('ERRORS', name, errs.slice(0, 3).join(' | ')) }
  await b.close()
}))
console.log(bad ? `${bad} faults` : 'all right')
process.exit(bad ? 1 : 0)
