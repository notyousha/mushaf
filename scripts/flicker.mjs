// Films the launch and every switch (theme, mosque, tabs) in Chromium and WebKit, so a flash can be seen and
// counted (scripts/flicker.py). Runs in CI: .github/workflows/flicker.yml.
import { chromium, devices, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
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
    const ctx = await browser.newContext({ ...d, defaultBrowserType: undefined, deviceScaleFactor: 1, colorScheme: scheme, recordVideo: { dir: 'flicker', size: d.viewport } })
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
      await tap('back from hifz', '.rd-top a[aria-label="Back"]', 3000)
      await page.screenshot({ path: `flicker/${name}-${scheme}-back.png` })
      console.log(name, browser.version(), scheme, await page.evaluate(() => {
        const seen = (e) => { let o = 1; for (; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o }
        const list = [...document.querySelectorAll('.h-top, .hs-stage, .hs-sec, .hs-bento, .h-row')].map((e) => [e.className, Math.round(e.getBoundingClientRect().top), +seen(e).toFixed(2)])
        return JSON.stringify({ hash: location.hash, y: scrollY, nav: document.documentElement.dataset.nav ?? null, list })
      }))
      // Stills of what the owner reported, with the overlaps measured rather than judged by eye.
      const shot = (what) => page.screenshot({ path: `flicker/look-${name}-${scheme}-${what}.png` })
      const go = async (hash, ms = 3000) => {
        await page.evaluate((h) => (location.hash = h), hash)
        await wait(ms)
      }
      const box = await page.locator('.sh-dock').first().boundingBox()
      const y = box.y + box.height / 2
      await page.mouse.move(box.x + box.width / 2, y)
      await page.mouse.down()
      await page.mouse.move(box.x - 200, y, { steps: 12 })
      await wait(500)
      const out = await page.evaluate(() => {
        const l = document.querySelector('.dock-lens').getBoundingClientRect(), b = document.querySelector('.sh-dock').getBoundingClientRect()
        return `lens ${Math.round(l.left)} to ${Math.round(l.right)}, dock ${Math.round(b.left)} to ${Math.round(b.right)}`
      })
      console.log('LOOK', name, scheme, out)
      await shot('lens')
      await page.mouse.up()
      await wait(1500)
      await go('#/2/ramadan/makkah/1440')
      await shot('ramadan')
      await page.locator('.fd-go').click({ timeout: 4000 }).catch((e) => console.log('LOOK play', String(e).slice(0, 90)))
      await wait(1500)
      await go('#/2/player')
      for (const [w, h] of [[390, 844], [390, 664], [375, 560]]) {
        await page.setViewportSize({ width: w, height: h })
        await wait(900)
        console.log('LOOK', name, scheme, `${w}x${h}`, await page.evaluate(() => {
          const r = (q) => document.querySelector(q)?.getBoundingClientRect()
          const c = r('.pl-controls'), b = r('.pl-bar'), a = r('.pl-ayah')
          return JSON.stringify({ controls: c && [Math.round(c.top), Math.round(c.bottom)], bar: b && [Math.round(b.top), Math.round(b.bottom)], ayah: a && [Math.round(a.top), Math.round(a.bottom)], scrolls: document.querySelector('.pl')?.scrollHeight - innerHeight })
        }))
        await shot(`player-${h}`)
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await page.evaluate(() => (location.hash = '#/2/hifz/604'))
      await wait(3000)
      console.log('LOOK', name, scheme, await page.evaluate(() => `edge ${getComputedStyle(document.documentElement).backgroundColor} body ${getComputedStyle(document.body).backgroundColor} meta ${document.querySelector('meta[name="theme-color"]')?.content}`))
      await shot('hifz')
      await page.setViewportSize({ width: 1280, height: 800 })
      await go('#/2/mushaf/2')
      await shot('pages-1-2')
      await go('#/2/mushaf/76')
      await shot('pages-75-76')
    } finally {
      const v = page.video()
      await ctx.close()
      renameSync(await v.path(), `flicker/${name}-${scheme}.webm`)
      writeFileSync(`flicker/${name}-${scheme}.json`, JSON.stringify(marks))
    }
  }
  await browser.close()
}
server.close()
