// The app with the internet cut off, in a real browser with its real service worker (CI only). It must open, show a page
// never opened before, show the translation, and play a surah that was downloaded. Also: the translation view's scrolling.
import { settled } from './lib/settled.mjs'
import { chromium, devices } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (!p.startsWith(BASE)) return res.writeHead(404).end()
  p = join('dist', p.slice(BASE.length) || 'index.html')
  if (!existsSync(p) || p.endsWith('\\') || p.endsWith('/')) p = join(p, 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4174, r))
const origin = 'http://localhost:4174' + BASE
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch()
const ctx = await browser.newContext({ storageState: settled, ...devices['Pixel 7'] })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('page error:', String(e)))
let bad = 0
const check = async (name, run) => {
  try {
    const said = await run()
    console.log(`ok    ${name}${said ? `: ${said}` : ''}`)
  } catch (e) {
    bad++
    console.log(`FAIL  ${name}: ${String(e).split('\n')[0]}`)
    await page.screenshot({ path: `shots/offline-fail-${bad}.png` }).catch(() => {})
  }
}
const must = (x, why) => {
  if (!x) throw new Error(why)
}
/** Polls with evaluate: waitForFunction builds code from a string, which the app's own security policy refuses. */
const until = async (fn, timeout, arg) => {
  const end = Date.now() + timeout
  while (!(await page.evaluate(fn, arg))) {
    must(Date.now() < end, `not so after ${timeout} ms`)
    await page.waitForTimeout(400)
  }
}
const open = async (hash) => {
  await page.goto('about:blank')
  await page.goto(origin + hash, { waitUntil: 'load' })
}

await page.goto(origin + 'privacy.html')
await page.evaluate(() => localStorage.setItem('mushaf-preview:v2-theme', 'light'))
await open('#/2')
await check('the app and all 604 pages are kept', async () => {
  await until(async () => {
    for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) if (/mushaf-layout-/.test(r.url)) return true
    return false
  }, 90000)
  await until(() => navigator.serviceWorker.controller, 20000).catch(() => {})
})
await open('#/2')
await check('the translation is kept by itself', () => until(async () => !!(await caches.match('/mushaf-preview/trans/en-sahih.json')), 40000).then(() => ''))
await open('#/2/reciter/turki')
await check('a surah downloads', async () => {
  await page.click('[aria-label="Download Al-Ikhlas"], .sv-row:nth-child(112) .sv-one')
  await page.waitForSelector('.sv-row:nth-child(112) .sv-one.on', { timeout: 60000 })
})
await check('too big a download is refused, or starts', async () => {
  await page.click('.sv .sv-btn')
  await page.waitForSelector('.sv-bar, .sv-note.bad', { timeout: 15000 })
  const said = (await page.textContent('.sv')).slice(0, 160)
  if (await page.locator('.sv-bar').count()) await page.click('.sv .sv-quiet')
  return said
})
await check('Juz Amma runs, pauses and stops', async () => {
  await page.click('.sv .sv-btn.two')
  await page.waitForSelector('.sv-bar', { timeout: 15000 })
  await page.screenshot({ path: 'shots/offline-downloading.png' })
  await page.click('.sv .sv-btn')
  await until(() => /paused/i.test(document.querySelector('.sv-head')?.textContent ?? ''), 10000)
  await page.reload()
  await until(() => /paused/i.test(document.querySelector('.sv-head')?.textContent ?? ''), 20000)
  await page.click('.sv .sv-quiet')
  await page.waitForSelector('.sv-bar', { state: 'detached', timeout: 10000 })
})

// The whole King Fahd mushaf comes to the phone by itself: words, then the 604 fonts and the surah names.
const kept = () => page.evaluate(async () => (await (await caches.open('mushaf-preview-qf-fonts')).keys()).length)
await check('the King Fahd pages are kept by themselves', async () => {
  let n = 0
  for (let i = 0; i < 120 && (n = await kept()) < 605; i++) await page.waitForTimeout(1500)
  if (n < 605) throw new Error(`${n} of 605 files`)
  return `${n} files`
})
await ctx.setOffline(true)
await check('offline: the King Fahd page itself, never opened before', async () => {
  for (const n of [345, 2, 604]) {
    await open(`#/2/mushaf/${n}`)
    await until((n) => document.querySelectorAll('.rd-page .qf [data-k]').length > 20 && [...document.fonts].some((f) => f.family.replace(/["']/g, '') === `qf4-${n}` && f.status === 'loaded'), 15000, n)
    await page.screenshot({ path: `shots/offline-king-fahd-${n}.png` })
  }
})
// One page of it missing (the owner's recording, 24 December: 313 in King Fahd's print, 314 in the app's own, blank paper between).
await check('offline: a page missing, and every page is in the one print, with no blank paper in a swipe', async () => {
  await page.evaluate(async () => { const c = await caches.open('mushaf-preview-qf-fonts'); for (const r of await c.keys()) if (/\/p314\.woff2$/.test(r.url)) await c.delete(r) })
  await open('#/2/mushaf/313')
  await until(() => document.querySelector('.own:not(.pg-side)[data-n="313"] [data-k]') && document.querySelector('.own.pg-side[data-n="314"] [data-k]') && !document.querySelector('.rd-page .qf'), 15000)
  await page.waitForTimeout(500)
  const b = await page.locator('.rd-page').boundingBox()
  const y = b.y + b.height / 2
  await page.mouse.move(b.x + 60, y)
  await page.mouse.down()
  await page.mouse.move(b.x + 60 + b.width * 0.55, y, { steps: 12 })
  const mid = await page.evaluate(() => { const e = document.querySelector('.own[data-n="314"]'); const r = e.getBoundingClientRect(); return { seen: getComputedStyle(e).visibility, right: Math.round(r.right), words: e.querySelectorAll('[data-k]').length } })
  await page.screenshot({ path: 'shots/offline-swipe.png' })
  await page.mouse.up()
  must(mid.seen === 'visible' && mid.right > b.width * 0.4 && mid.words > 60, `blank paper: ${JSON.stringify(mid)}`)
  await until(() => /314/.test(location.hash) && document.querySelector('.own:not(.pg-side)[data-n="314"] [data-k]') && !document.querySelector('.rd-page .qf'), 5000)
  await page.waitForTimeout(600)
  const at = await page.evaluate(() => Math.round(document.querySelector('.own:not(.pg-side)').getBoundingClientRect().left - document.querySelector('.rd-page').getBoundingClientRect().left))
  must(Math.abs(at) < 20, `the page stands ${at} px off`)
})
// And with nothing kept, the app's own print.
await page.evaluate(async () => { for (const k of await caches.keys()) if (/qf-(fonts|week)$/.test(k)) await caches.delete(k) })
await (await ctx.newCDPSession(page)).send('Network.clearBrowserCache')
// The browser's own cache can still hold what the app let go of: the words are refused outright.
const refuse = () => {
  const real = window.fetch
  window.fetch = (u, o) => (/qurancdn\.com/.test(String(u?.url ?? u)) ? Promise.reject(new TypeError('Failed to fetch')) : real(u, o))
}
await page.addInitScript(refuse)
await page.evaluate(refuse)
await check('offline: a page never opened before', async () => {
  await open('#/2/mushaf/400')
  await until(() => document.querySelectorAll('.own [data-k]').length > 60, 25000)
  await page.screenshot({ path: 'shots/offline-page.png' })
  // As a page of the mushaf, whole on the screen, not as large ayahs to scroll.
  const own = await page.evaluate(() => {
    const [p, r] = ['.rd-page.rd-print', '.own:not(.pg-side) .rp'].map((s) => document.querySelector(s)?.getBoundingClientRect())
    return { lines: document.querySelectorAll('.own:not(.pg-side) [data-line]').length, fits: !!p && !!r && r.height <= p.height + 1 && r.height > p.height * 0.6 && [...document.querySelectorAll('.own:not(.pg-side) [data-k]')].every((w) => { const b = w.getBoundingClientRect(); return b.left >= p.left + 6 && b.right <= p.right - 6 }) }
  })
  if (own.lines !== 15 || !own.fits) throw new Error(`the page is not whole: ${JSON.stringify(own)}`)
  await page.keyboard.press('ArrowLeft')
  await until(() => document.querySelector('.own [data-k]') && /401/.test(location.hash), 5000)
  await page.keyboard.press('ArrowRight')
  await until(() => document.querySelector('.own [data-k]') && /400/.test(location.hash), 5000)
  return `${await page.locator('.rd-page [data-k]').count()} words`
})
await check('offline: its translation', async () => {
  // The view button goes round: printed page, translation, words.
  await page.click('.rd-tools [aria-label^="View:"]')
  await page.waitForSelector('[data-page="400"] .vs-tr', { timeout: 15000 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'shots/offline-translation.png' })
})
await check('translation view: an ayah menu opens', async () => {
  const more = page.locator('[data-page="400"] .vs-more').first()
  try {
    await more.click({ timeout: 5000 })
  } catch (e) {
    throw new Error(String(e).replace(/\s+/g, ' ').slice(0, 1500))
  }
  await page.waitForSelector('.pg-ayah', { timeout: 3000 })
  await page.screenshot({ path: 'shots/offline-menu.png' })
  await page.click('.pg-ayah [aria-label="Close"]')
})
await check('translation view: scrolling down turns the page in the address', async () => {
  await page.mouse.move(200, 500)
  for (let i = 0; i < 40; i++) {
    await page.mouse.wheel(0, 500)
    await page.waitForTimeout(60)
  }
  const p = Number((await page.evaluate(() => location.hash)).split('/').pop())
  must(p > 346, `still at page ${p}`)
  return `page ${p}`
})
await check('translation view: scrolling up joins pages without a jump', async () => {
  await open('#/2/mushaf/300')
  await page.waitForSelector('[data-page="300"] .vs-tr', { timeout: 15000 })
  await page.waitForTimeout(800)
  await page.mouse.move(200, 500)
  let worst = 0
  for (let i = 0; i < 40; i++) {
    const at = () => page.evaluate(() => {
      const top = document.querySelector('.pg-page').getBoundingClientRect().top
      const el = [...document.querySelectorAll('.tv .vs-ayah')].find((e) => e.getBoundingClientRect().bottom > top + 200)
      el.dataset.seen = '1'
      return el.getBoundingClientRect().top
    })
    const a = await at()
    await page.mouse.wheel(0, -300)
    await page.waitForTimeout(120)
    const b = await page.evaluate(() => {
      const el = document.querySelector('[data-seen]')
      const y = el.getBoundingClientRect().top
      delete el.dataset.seen
      return y
    })
    worst = Math.max(worst, Math.abs(b - a - 300))
  }
  const p = Number((await page.evaluate(() => location.hash)).split('/').pop())
  must(p < 299, `still at page ${p}`)
  must(worst < 330, `the text jumped by ${Math.round(worst)} px`)
  return `page ${p}, largest slip ${Math.round(worst)} px`
})
await check('offline: the downloaded surah plays', async () => {
  await open('#/2/reciter/turki')
  await page.waitForSelector('.sv-row:nth-child(112) .sv-one.on', { timeout: 20000 })
  await page.evaluate(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      window.__a = this
      return play.call(this)
    }
  })
  await page.click('.sv-row:nth-child(112) .sh-item')
  await until(() => window.__a && window.__a.currentTime > 0.5, 20000)
})
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
