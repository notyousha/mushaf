// Is the glass clipped to its pill? Close-ups of the tab bar and the mini player in WebKit on a Mac: at rest, over
// scrolled content, just after a change of tab and while pulled. 'was' is the published preview, 'now' this build.
import { settled } from './lib/settled.mjs'
import { devices, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { films } from './lens.mjs'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('corners', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await webkit.launch()
console.log('CORNERS WebKit', browser.version())
for (const [when, origin] of [['was', 'https://notyousha.github.io'], ['now', 'http://localhost:4173']])
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ storageState: settled, ...devices['iPhone 15 Pro'], colorScheme: scheme, serviceWorkers: 'block' })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.log('CORNERS error', when, String(e).slice(0, 200)))
    try {
      await page.goto(origin + BASE + '#/2/haramain')
      await wait(5000)
      const close = async (what) => {
        const m = await page.locator('.sh-mini').boundingBox().catch(() => null)
        const d = await page.locator('.sh-dock').boundingBox()
        const y = Math.max(0, (what.startsWith('mini') && m ? m.y : d.y) - 24)
        await page.screenshot({ path: `corners/${scheme}-${what}-${when}.png`, clip: { x: 0, y, width: 393, height: Math.min(d.y + d.height + 12, page.viewportSize().height) - y } })
      }
      for (const y of [0, 130, 260, 900]) {
        await page.evaluate((v) => scrollTo(0, v), y)
        await wait(700)
        await close(`dock-${y}`)
      }
      await page.locator('.dock-tab').nth(0).click()
      await wait(120)
      await close('dock-moving')
      await wait(1500)
      await page.evaluate(() => scrollTo(0, 500))
      await wait(700)
      await close('dock-home')
      await page.evaluate(() => (location.hash = '#/2/ramadan/makkah/1440'))
      await wait(2500)
      await page.locator('.fd-go').click()
      await wait(2000)
      await page.evaluate(() => (location.hash = '#/2/haramain'))
      await wait(3000)
      await page.evaluate(() => scrollTo(0, 260))
      await wait(700)
      await close('mini-rest')
      const b = await page.locator('.sh-mini').boundingBox({ timeout: 3000 })
      await page.mouse.move(b.x + 120, b.y + 20)
      await page.mouse.down()
      for (let i = 1; i <= 6; i++) await page.mouse.move(b.x + 120 + i * 8, b.y + 20)
      await wait(300)
      await close('mini-pulled')
      await page.mouse.up()
    } catch (e) {
      console.log('CORNERS failed', when, scheme, String(e).slice(0, 300))
    }
    await ctx.close()
  }
{
  const ctx = await browser.newContext({ storageState: settled, ...devices['iPhone 15 Pro'], colorScheme: 'dark', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('CORNERS error lens', String(e).slice(0, 200)))
  await page.goto('http://localhost:4173' + BASE + '#/2')
  await wait(3000)
  const go = async (hash) => {
    await page.evaluate((h) => (location.hash = h), hash)
    await wait(3500)
  }
  await films(page, go, 'corners', 'lens', (...x) => console.log('CORNERS', ...x)).catch((e) => console.log('CORNERS failed lens', String(e).slice(0, 200)))
  await ctx.close()
}
await browser.close()
server.close()
