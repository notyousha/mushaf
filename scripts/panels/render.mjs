// The connected store pictures: node scripts/panels/render.mjs en|ar [play]. Needs panels/raw/<lang> (store-shots.mjs … raw).
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
const [lang = 'en', kind = ''] = process.argv.slice(2)
// Google Play takes up to 3840 a side and twice as tall as wide: 2160x3840. Apple's size is fixed.
const [H, scale] = kind === 'play' ? [2347, 2160 / 1320] : [2868, 1]
const out = `panels/work/${lang}${kind}`
mkdirSync(out, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const ROOTS = { fonts: 'src/v2/fonts', three: 'node_modules/three', raw: 'panels/raw' }
const server = createServer((q, s) => {
  const p = new URL(q.url, 'http://x').pathname.slice(1), [top, ...rest] = p.split('/')
  try {
    const body = readFileSync(ROOTS[top] ? join(ROOTS[top], ...rest) : join('scripts/panels', p || 'index.html'))
    s.writeHead(200, { 'content-type': TYPES[extname(p) || '.html'] }).end(body)
  } catch { s.writeHead(404).end() }
}).listen(4199)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1320, height: H }, deviceScaleFactor: scale })
let bad = ''
page.on('pageerror', (e) => console.log('page error', (bad = String(e))))
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 300)))
await page.goto(`http://localhost:4199/?lang=${lang}${kind ? `&${kind}` : ''}`)
for (let i = 0; !(await page.evaluate(() => window.ready)); i++) { if (i > 150 || bad) throw new Error('the scene never came'); await page.waitForTimeout(1000) }
const names = await page.evaluate(() => window.pictures)
writeFileSync(`${out}/names.json`, JSON.stringify(names))
for (let i = 0; i < names.length; i++) {
  const t = Date.now()
  const lens = await page.evaluate((i) => window.panel(i), i)
  writeFileSync(`${out}/${i}.json`, JSON.stringify(lens))
  await page.screenshot({ path: `${out}/${i}-base.png`, timeout: 240000 })
  console.log('panel', i, Math.round((Date.now() - t) / 1000), 's')
}
await browser.close()
server.close()
