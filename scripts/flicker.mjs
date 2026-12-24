// Films the launch and every switch (theme, mosque, tabs) in Chromium and WebKit, so a flash can be seen and
// counted (scripts/flicker.py). Runs in CI: .github/workflows/flicker.yml.
import { settled } from './lib/settled.mjs'
import { chromium, devices, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('flicker', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

for (const [name, type, args] of [
  ['chromium', chromium, ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']],
  ['webkit', webkit, []],
]) {
  const browser = await type.launch({ args })
  for (const scheme of ['dark', 'light']) {
    const d = devices['iPhone 14']
    const ctx = await browser.newContext({ storageState: settled, ...d, defaultBrowserType: undefined, deviceScaleFactor: 1, colorScheme: scheme, recordVideo: { dir: 'flicker', size: d.viewport } })
    // The opening is skipped under automation; here it is the thing being filmed.
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }))
    const t0 = Date.now()
    const page = await ctx.newPage()
    const marks = []
    const mark = (what) => marks.push([what, (Date.now() - t0) / 1000])
    try {
      mark('launch')
      await page.goto('http://localhost:4173' + BASE + '#/2')
      await wait(7000)
      const tap = async (what, sel, ms = 2600) => {
        mark(what)
        await page.locator(sel).first().click({ timeout: 4000 }).catch((e) => console.log(name, scheme, what, String(e).slice(0, 90)))
        await wait(ms)
      }
      await tap('theme', '.th-btn')
      await tap('theme back', '.th-btn')
      await tap('madinah', 'button:has-text("Madinah")', 3600)
      await tap('studio', 'button:has-text("Studio")', 3600)
      await tap('listen', '.sh-dock a:has-text("Listen")')
      await tap('home', '.sh-dock a:has-text("Home")')
      await tap('recite', '.sh-dock a:has-text("Recite")', 3500)
      await page.evaluate(() => (location.hash = '#/2'))
      mark('home again')
      await wait(2500)
      // Down Home, into Hifz, and back with the arrow: the browser puts the old scroll position back as well.
      await page.evaluate(() => scrollTo(0, 1400))
      await wait(900)
      await page.screenshot({ path: `flicker/${name}-${scheme}-before.png` })
      await page.evaluate(() => (location.hash = '#/2/hifz/604'))
      mark('hifz')
      await wait(3000)
      await tap('back from hifz', '.rd-bar a[aria-label="Home"]', 3000)
      await page.screenshot({ path: `flicker/${name}-${scheme}-back.png` })
      console.log(name, browser.version(), scheme, await page.evaluate(() => {
        const seen = (e) => { let o = 1; for (; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o }
        const list = [...document.querySelectorAll('.h-top, .hs-stage, .hs-sec, .hs-bento, .h-row')].map((e) => [e.className, Math.round(e.getBoundingClientRect().top), +seen(e).toFixed(2)])
        return JSON.stringify({ hash: location.hash, y: scrollY, nav: document.documentElement.dataset.nav ?? null, list })
      }))
    } finally {
      const v = page.video()
      await ctx.close()
      renameSync(await v.path(), `flicker/${name}-${scheme}.webm`)
      writeFileSync(`flicker/${name}-${scheme}.json`, JSON.stringify(marks))
    }
  }
  // Large ayahs followed word by word: does a mark ever drop out of a word as the glass passes it?
  for (const verseSize of [40]) {
    const size = { width: 390, height: 844 }
    const ctx = await browser.newContext({ storageState: settled, viewport: size, colorScheme: 'light', recordVideo: { dir: 'flicker', size } })
    await ctx.addInitScript((s) => { if (!sessionStorage.set) localStorage.setItem('mushaf-preview:v2-reader', JSON.stringify({ ...JSON.parse(localStorage.getItem('mushaf-preview:v2-reader') ?? '{}'), view: 'verses', verseSize: s })), (sessionStorage.set = 1) }, verseSize)
    const t0 = Date.now()
    const page = await ctx.newPage()
    await page.goto('http://localhost:4173' + BASE + '#/2/reciter/qdc-husary')
    await wait(4000)
    await page.locator('[data-warm]').first().click().catch((e) => console.log(name, 'marks', String(e).slice(0, 90)))
    await wait(1500)
    await page.evaluate(() => (location.hash = '#/2/mushaf/1'))
    await wait(3000)
    const from = (Date.now() - t0) / 1000
    await wait(24000)
    console.log(name, 'marks', await page.evaluate(() => `${document.querySelectorAll('.rp-read').length} words read, ${document.querySelectorAll('.bubble').length} glass, ${document.querySelectorAll('.vs-ayah').length} ayahs`))
    await ctx.close()
    renameSync(await page.video().path(), `flicker/marks-${name}.webm`)
    writeFileSync(`flicker/marks-${name}.json`, JSON.stringify([['followed', from]]))
  }
  // A computer's opening is its own: the book settles into the whole name.
  if (name === 'chromium') {
    const size = { width: 1366, height: 768 }
    const ctx = await browser.newContext({ storageState: settled, viewport: size, colorScheme: 'light', recordVideo: { dir: 'flicker', size } })
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }))
    const page = await ctx.newPage()
    await page.goto('http://localhost:4173' + BASE + '#/2')
    await wait(7000)
    await ctx.close()
    renameSync(await page.video().path(), 'flicker/chromium-pc.webm')
    writeFileSync('flicker/chromium-pc.json', JSON.stringify([['launch', 0]]))
  }
  await browser.close()
}
server.close()
