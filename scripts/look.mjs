// Stills of a computer's window and of the reader's states, with what they claim measured (.github/workflows/look.yml).
// Serves the built app and drives it in Chromium; the page data and fonts come from the live services.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('look', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const NS = 'mushaf-preview'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })

async function open(name, w, h, scheme, prefs, steps) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('LOOK error', name, String(e).slice(0, 200)))
  await page.goto('http://localhost:4173' + BASE + '#/2')
  await page.evaluate((o) => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)), prefs)
  await page.reload()
  await wait(3000)
  const go = async (hash, ms = 3500) => {
    await page.evaluate((h) => (location.hash = h), hash)
    await wait(ms)
  }
  const shot = (what, full = false) => page.screenshot({ path: `look/${name}-${what}.png`, fullPage: full })
  try {
    await steps(page, go, shot)
  } catch (e) {
    console.log('LOOK failed', name, String(e).slice(0, 200))
  }
  await ctx.close()
}
const key = (k) => `${NS}:${k}`
const spread = (page) =>
  page.evaluate(() => {
    const q = [...document.querySelectorAll('.rd-page > .qf')].map((e) => [Math.round(e.getBoundingClientRect().left), +getComputedStyle(e).opacity, !!e.querySelector('[data-now]'), e.querySelector('[data-k]')?.dataset.k])
    return JSON.stringify({ title: document.querySelector('.rd-title')?.textContent, pages: q })
  })

for (const [w, h, scheme] of [[1920, 945, 'light'], [1366, 768, 'dark']])
  await open(`${w}`, w, h, scheme, {}, async (page, go, shot) => {
    await wait(4000)
    await shot('home')
    await page.evaluate(() => scrollTo(0, 1500))
    await wait(900)
    await shot('home-down')
    for (const [id, hash] of [['listen', '#/2/library'], ['haramain', '#/2/haramain'], ['ramadan', '#/2/ramadan/makkah/1440'], ['settings', '#/2/settings'], ['reciter', '#/2/library/studio']]) {
      await go(hash)
      await shot(id)
      console.log('LOOK', w, id, await page.evaluate(() => {
        const m = document.querySelector('.sh-main').getBoundingClientRect()
        return `main ${Math.round(m.left)} to ${Math.round(m.right)} of ${innerWidth}, sideways scroll ${document.documentElement.scrollWidth - innerWidth}`
      }))
    }
    await go('#/2/ramadan/makkah/1440', 2000)
    await page.locator('.fd-go').click()
    await wait(1500)
    await go('#/2/player')
    await shot('player')
    await go('#/2/mushaf/2')
    console.log('LOOK', w, 'playing', await spread(page))
    await shot('playing')
    await page.locator('.rd-ico[aria-expanded]').click()
    await wait(600)
    await shot('panel')
  })
for (const script of ['indopak', 'amiri', 'tajweed'])
  await open(script, 1920, 945, 'light', { [key('v2-script')]: script }, async (page, go, shot) => {
    await go('#/2/mushaf/2', 5000)
    console.log('LOOK', script, await spread(page))
    await shot('pages')
    await page.keyboard.press('ArrowLeft')
    await wait(4000)
    console.log('LOOK', script, 'turned', await spread(page))
    await shot('turned')
  })
// Both pages of an opening wait together while a voice is followed, with and without "Dim all but the line being read".
for (const focus of [false, true])
  await open(focus ? 'follow-focus' : 'follow', 1920, 945, 'light', { [key('v2-reader')]: JSON.stringify({ focus }) }, async (page, go, shot) => {
    await go('#/2/reciter/qdc-afasy')
    await page.locator('.sh-surah').first().click()
    await wait(1500)
    await go('#/2/mushaf/1', 5000)
    const ink = await page.evaluate(() => {
      const row = document.querySelector('.qf-row:not([data-now])')
      return `words ahead ${[...new Set([...document.querySelectorAll('.qf-row:not([data-now]) > .qf-ahead')].map((e) => +getComputedStyle(e).opacity * +getComputedStyle(e.parentElement).opacity))]}, other lines ${row && getComputedStyle(row).opacity}`
    })
    console.log('LOOK follow, focus', focus, await spread(page), ink)
    await shot('playing')
  })
const T = JSON.stringify({ view: 'translation' })
await open('translation', 390, 844, 'dark', { [key('v2-reader')]: T }, async (page, go, shot) => {
  for (const mode of ['recite', 'hifz']) {
    await go(`#/2/${mode}/2`)
    if (mode === 'hifz') for (let i = 0; i < 4; i++) await page.locator('.vs-ar').first().click()
    await wait(500)
    await shot(mode)
    console.log('LOOK', mode, await page.evaluate(() => `${document.querySelectorAll('.vs-ayah').length} ayahs, ${document.querySelectorAll('.vs-tr').length} meanings, ${document.querySelectorAll('.rp-hidden').length} hidden words, ${document.querySelectorAll('.rp-shown').length} shown`))
  }
  // The print cannot load: its ayahs show large instead.
  await page.route(/qurancdn|quran\.foundation/, (r) => r.abort())
  await page.evaluate(() => localStorage.removeItem('mushaf-preview:v2-reader'))
  await page.reload()
  await go('#/2/mushaf/50', 3000)
  await shot('offline')
  console.log('LOOK offline', await page.evaluate(() => `${document.querySelectorAll('.vs-ayah').length} ayahs, ${document.querySelectorAll('.qf').length} printed pages`))
})
await browser.close()
server.close()
