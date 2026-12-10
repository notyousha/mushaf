// Renders the Cairo app mark (owner's pick, 10 Dec 2026) to every icon file.
//   node scripts/icons/render.mjs <out-dir>
// Runs in CI (.github/workflows/icons.yml): Chromium shapes the Arabic with
// the real Cairo font, which Pillow cannot. New file names on purpose: iOS
// bakes a Home Screen icon in and Safari caches by URL (scripts/make-app-icons.py).
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const WORD = 'الْمَوْعِظَة'
const NIGHT = '#0f1218'
const CREAM = '#efe6d2'
const GOLD = '#c9a66b'

// Proportions from the approved board: a 300 px tile, 64 px word, 44 x 4 gold rule.
// `scale` shrinks the word for crops that only keep the centre (maskable: inner 80% circle).
const page = (size, scale = 1, radius = 0) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@800&display=block" rel="stylesheet">
<style>html,body{margin:0;background:transparent}
.t{width:${size}px;height:${size}px;border-radius:${radius}px;background:${NIGHT};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${(size * 4) / 300 * scale}px}
.w{font:800 ${((size * 64) / 300) * scale}px/1.5 Cairo;color:${CREAM}}
.r{width:${((size * 44) / 300) * scale}px;height:${Math.max(1, ((size * 4) / 300) * scale)}px;border-radius:9px;background:${GOLD}}</style></head>
<body><div class="t"><span class="w" dir="rtl" lang="ar">${WORD}</span><span class="r"></span></div></body></html>`

const OUT = process.argv[2] ?? 'icons-out'
mkdirSync(OUT, { recursive: true })
const jobs = [
  // Platforms crop these themselves: full-bleed squares.
  ['app-cairo-180.png', 180],
  ['app-cairo-192.png', 192],
  ['app-cairo-512.png', 512],
  ['app-cairo-maskable-512.png', 512, 0.78],
  // Lock-screen fallback artwork.
  ['np-cairo-512.png', 512],
  ['np-cairo-1024.png', 1024],
  // The brand object for the splash (168 px) and header (40-48 px); they round it themselves.
  ['logo-cairo.png', 336],
]
// The header wordmark: the word and its rule on transparency, drawn at 3x the 44 px it shows at.
const wordmark = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@800&display=block" rel="stylesheet">
<style>html,body{margin:0;background:transparent}
.t{display:inline-flex;flex-direction:column;align-items:center;gap:4px;padding:0 6px}
.w{font:800 78px/1.5 Cairo;color:${CREAM}}.r{width:54px;height:5px;border-radius:3px;background:${GOLD}}</style></head>
<body><div class="t"><span class="w" dir="rtl" lang="ar">${WORD}</span><span class="r"></span></div></body></html>`
const browser = await chromium.launch()
const tab = await browser.newPage()
for (const [name, size, scale = 1, radius = 0] of jobs) {
  await tab.setViewportSize({ width: size, height: size })
  await tab.setContent(page(size, scale, radius), { waitUntil: 'networkidle' })
  await tab.evaluate(() => document.fonts.ready)
  const ok = await tab.evaluate(() => document.fonts.check('800 40px Cairo'))
  if (!ok) throw new Error('Cairo did not load; refusing to render a fallback font')
  await tab.locator('.t').screenshot({ path: join(OUT, name), omitBackground: true })
  console.log('ok', name)
}
await tab.setViewportSize({ width: 800, height: 300 })
await tab.setContent(wordmark, { waitUntil: 'networkidle' })
await tab.evaluate(() => document.fonts.ready)
await tab.locator('.t').screenshot({ path: join(OUT, 'wordmark-cairo.png'), omitBackground: true })
console.log('ok wordmark-cairo.png')
await browser.close()
