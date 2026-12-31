// The top of Home (src/v2/AboveScene.tsx) at five hours of the Makkah day, in both themes, and between the two mosques
// (.github/workflows/above.yml). The page must keep the reader's theme at every hour. Pictures go to above/.
import { settled } from './lib/settled.mjs'
import { chromium, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('above', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, ...x) => (ok || bad++, console.log(ok ? 'ok  ' : 'FAIL', ...x))
// Saudi hours of 30 December 2026.
const HOURS = { morning: '08:30', afternoon: '15:36', sunset: '17:36', prayer: '18:03', night: '21:30' }
const which = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'
const browser = await (which === 'webkit' ? webkit : chromium).launch()

/** Home's own ground as the reader sees it, from its CSS colours: the wash behind the drawing and the page under it. */
const grounds = () => {
  const lum = (c) => (([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255)(c.match(/[\d.]+/g).map(Number))
  const wash = document.querySelector('.ab-wash').style
  return [wash.getPropertyValue('--top'), wash.getPropertyValue('--ground'), getComputedStyle(document.documentElement).backgroundColor].map(lum)
}

async function open(theme, hour, more = {}) {
  // The phone says the opposite of what the reader chose: the choice must win.
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, colorScheme: theme === 'light' ? 'dark' : 'light', serviceWorkers: 'block', hasTouch: true, ...more })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, theme, hour, String(e).slice(0, 240)))
  await page.addInitScript(([theme, now]) => {
    localStorage.setItem('mushaf-preview:v2-theme', theme)
    const [real, from] = [Date.now.bind(Date), Date.now()]
    const Real = Date
    window.Date = class extends Real {
      constructor(...a) {
        a.length ? super(...a) : super(now + real() - from)
      }
      static now = () => now + real() - from
    }
  }, [theme, Date.parse(`2026-12-30T${HOURS[hour]}:00+03:00`)])
  await page.goto('http://localhost:4173' + BASE + '#/2')
  await page.waitForSelector('.ab canvas')
  await wait(3500)
  return { ctx, page, shot: (n, o) => page.screenshot({ path: `above/${which}-${theme}-${hour}-${n}.png`, ...o }) }
}

// WebKit has no graphics chip here: two pages at a time, or none of them moves.
const together = which === 'webkit' ? 2 : 5
for (const theme of ['light', 'dark'])
 for (let i = 0; i < 5; i += together) {
  await Promise.all(
    Object.keys(HOURS).slice(i, i + together).map(async (hour) => {
      const { ctx, page, shot } = await open(theme, hour)
      const lum = await page.evaluate(grounds)
      say(theme === 'light' ? Math.min(...lum) > 0.8 : Math.max(...lum) < 0.25, theme, hour, 'the ground keeps the theme:', lum.map((x) => x.toFixed(2)).join(' '))
      say(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), theme, hour, 'no sideways scroll')
      await shot('makkah')
      await page.locator('.ab-sw button').nth(1).click()
      await page.waitForFunction(() => document.querySelector('.ab').style.getPropertyValue('--p') === '1.0000', null, { timeout: 40000 })
      await wait(hour === 'night' ? 9000 : 1500)
      say((await page.locator('.ab-sw [aria-pressed=true]').textContent()) === 'Madinah', theme, hour, 'Madinah is reached')
      await shot('madinah')
      await ctx.close()
    }),
  )
}

// The change of place under a finger, held half way and let go, and what it costs.
{
  const { ctx, page, shot } = await open('dark', 'afternoon')
  // Frames a second at rest and between the two places, on a machine without a graphics card.
  const rate = (ms) => page.evaluate((ms) => new Promise((done) => {
    let [n, t0] = [0, performance.now()]
    const tick = () => (n++, performance.now() - t0 < ms ? requestAnimationFrame(tick) : done(Math.round((n * 1000) / (performance.now() - t0))))
    requestAnimationFrame(tick)
  }), ms)
  console.log('RATE', which, 'Makkah at rest', await rate(2000))
  await page.locator('.ab-sw button').nth(1).click()
  console.log('RATE', which, 'on the way', await rate(1500))
  await wait(4000)
  console.log('RATE', which, 'Madinah at rest', await rate(2000))
  await page.locator('.ab-sw button').nth(0).click()
  await page.waitForFunction(() => document.querySelector('.ab').style.getPropertyValue('--p') === '0.0000', null, { timeout: 40000 })
  await page.mouse.move(340, 260)
  await page.mouse.down()
  for (let i = 1; i <= 24; i++) {
    await page.mouse.move(340 - i * 8, 260)
    await wait(60)
    if (i % 6 === 0) await shot(`pull-${i}`)
  }
  const p = await page.evaluate(() => +document.querySelector('.ab').style.getPropertyValue('--p'))
  say(p > 0.3 && p < 0.7, 'the finger holds it between the two:', p)
  await page.mouse.move(130, 260)
  await page.mouse.up()
  // However slowly this machine draws.
  await page.waitForFunction(() => document.querySelector('.ab').style.getPropertyValue('--p') === '1.0000', null, { timeout: 25000 }).catch(() => {})
  say((await page.evaluate(() => document.querySelector('.ab').style.getPropertyValue('--p'))) === '1.0000', 'let go, it goes on to Madinah')
  const row = await page.locator('.ab-row button').count()
  say(row > 0, 'prayers to play:', row)
  await page.locator('.ab-play').click()
  await page.waitForFunction(() => /^Pause/.test(document.querySelector('.ab-play').ariaLabel), null, { timeout: 20000 }).catch(() => {})
  say(/^Pause/.test(await page.locator('.ab-play').getAttribute('aria-label')), 'play answers', await page.locator('.ab-play').getAttribute('aria-label'))
  await shot('playing')
  await page.evaluate(() => scrollTo(0, 420))
  await wait(600)
  await shot('scrolled')
  await ctx.close()
}
// Reduced motion: a still picture, and a still change.
{
  const { ctx, page, shot } = await open('light', 'afternoon', { reducedMotion: 'reduce' })
  await page.locator('.ab-sw button').nth(1).click()
  await wait(300)
  say((await page.evaluate(() => document.querySelector('.ab').style.getPropertyValue('--p'))) === '1.0000', 'reduced motion: there at once')
  await shot('still')
  await ctx.close()
}
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
