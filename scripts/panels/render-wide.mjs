// node scripts/panels/render-wide.mjs en|ar tablet|ipad|desk|fold            the connected pictures of one size
// node scripts/panels/render-wide.mjs en|ar film <part>/<parts>         that part of the film, a picture a frame
// node scripts/panels/render-wide.mjs en|ar film at 1.2,5,9             only those seconds, to look at
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
const [lang = 'en', set = 'tablet', part = '1/1', at] = process.argv.slice(2)
const out = `panels/work/${lang}-${set}`, film = set === 'film', FPS = 30
mkdirSync(out, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const ROOTS = { fonts: 'src/v2/fonts', three: 'node_modules/three', raw: 'panels/raw' }
const server = createServer((q, s) => {
  const p = new URL(q.url, 'http://x').pathname.slice(1), [top, ...rest] = p.split('/')
  try {
    if (top === 'list') {
      const names = JSON.stringify(readdirSync(join('panels/raw', ...rest)))
      return s.writeHead(200, { 'content-type': 'application/json' }).end(names)
    }
    const file = readFileSync(ROOTS[top] ? join(ROOTS[top], ...rest) : join('scripts/panels', p))
    s.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'text/html' }).end(file)
  } catch { s.writeHead(404).end() }
}).listen(4199)
// The App Store's 13-inch iPad picture is 2064 by 2752.
const scale = { tablet: 1.5, ipad: 2752 / 1440, desk: 1.5, fold: 2, film: 1.5, banner: 1.5, duo: 2853 / 1440, duoc: (2 * 2034) / 1440 }[set]
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: set === 'banner' ? 2949 : 2560, height: 1440 }, deviceScaleFactor: scale })
let bad = ''
page.on('pageerror', (e) => { bad = String(e); console.log('page error', bad) })
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 300)))
await page.goto(`http://localhost:4199/wide.html?lang=${lang}&set=${set}&ss=${film ? 2.25 : 2.5}`)
for (let i = 0; !(await page.evaluate(() => window.ready)); i++) { if (i > 200 || bad) throw new Error('the scene never came'); await page.waitForTimeout(1000) }
const keep = async (name, lens) => {
  writeFileSync(`${out}/${name}.json`, JSON.stringify(lens))
  await page.screenshot({ path: `${out}/${name}.png`, timeout: 240000 })
}
const t0 = Date.now()
if (film) {
  const seconds = await page.evaluate(() => window.seconds), all = Math.round(seconds * FPS)
  const [k, n] = part.split('/').map(Number)
  const frames = part === 'at' ? at.split(',').map((s) => Math.round(s * FPS)) : Array.from({ length: all }, (_, f) => f).filter((f) => Math.floor((f * n) / all) === k - 1)
  for (const f of frames) await keep(String(f).padStart(5, '0'), await page.evaluate((t) => window.moment(t), f / FPS))
  console.log('film of', seconds.toFixed(2), 's;', frames.length, 'pictures')
} else {
  const panels = await page.evaluate(() => window.panels)
  writeFileSync(`${out}/panels.json`, JSON.stringify({ scale, panels }))
  for (const [i, { w }] of panels.entries()) {
    await page.setViewportSize({ width: w, height: 1440 })
    await keep(String(i), await page.evaluate((i) => window.panel(i), i))
  }
}
console.log('drawn in', Math.round((Date.now() - t0) / 1000), 's')
await browser.close()
server.close()
