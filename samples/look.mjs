import { webkit } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('pics', { recursive: true })
const at = 'file://' + process.cwd()
const b = await webkit.launch()
const errs = []
const open = async (w, h, scheme) => { const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 1.5 }); p.on('pageerror', (e) => errs.push(String(e))); await p.goto(at + '/samples/panel.html'); await p.waitForTimeout(900); return p }
const phone = (p, n) => p.locator('#phone').screenshot({ path: `pics/${n}.png` })
const wide = (p, n) => p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.up .sheet button')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.checkVisibility()).map((e) => e.textContent.slice(0, 20))].join('|')).then((x) => console.log('LOOK', n, 'over the edge:', x))
await Promise.all([
  (async () => { const p = await open(1000, 860, 'light'); await p.screenshot({ path: 'pics/desk.png' }); await wide(p, 'desk'); await p.click('.a [data-view="1"]'); await p.click('.a [data-paper="3"]'); await p.click('.a [data-step="3"]'); await p.click('.a [data-mem]'); await p.waitForTimeout(700); await phone(p, 'a-green'); await p.click('.a [data-go="more"]'); await p.waitForTimeout(700); await phone(p, 'a-more') 
    await p.click('#more [data-back]'); await p.waitForTimeout(500); const g = await p.locator('.a [data-grip] b').boundingBox(); await p.mouse.move(g.x + 5, g.y + 8); await p.mouse.down(); await p.mouse.move(g.x + 5, g.y + 200, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(700); console.log('LOOK dragged shut', await p.evaluate(() => !document.querySelector('.up'))); await phone(p, 'shut') })(),
  (async () => { const p = await open(375, 900, 'dark'); await wide(p, 'phone a'); await phone(p, 'a-dark'); await p.locator('#k-b').check({ force: true }); for (const t of ['view', 'paper', 'size', 'use']) { await p.click(`[data-dock=${t}]`); await p.waitForTimeout(600); await phone(p, 'b-' + t) } await wide(p, 'phone b') })(),
])
// The app's own silk, with its own styles.
const pill = (c, l) => `<button class="listen-pill ${c}"><span class="flow" style="--lvl:${l}">${'<i><b></b></i>'.repeat(4)}</span><span class="stop"><span class="stop-square"></span></span></button>`
writeFileSync('samples/silk.html', `<link rel=stylesheet href="../src/v2/tokens.css"><link rel=stylesheet href="../src/v2/glass.css"><link rel=stylesheet href="../src/v2/reader/bars.css"><style>:root{--r-pill:999px}body{margin:0;display:grid;grid-template-columns:1fr 1fr;width:760px}div{padding:22px;display:flex;gap:16px;height:100px;align-items:center;--bar:48px}</style>${['#fbf6ea', '#101114'].map((c, n) => `<div style="background:${c}">${pill('off', 0)}${pill('', 0.9)}</div>`).join('')}${['', 'pg-night'].map((c, n) => `<div class="rd ${c}" style="position:static;display:flex;min-height:0;background:${n ? '#101114' : '#fbf6ea'}"><span class="rd-bar" style="position:static;opacity:1;display:flex;gap:14px;width:auto">${pill('', 0)}${pill('', 1)}</span></div>`).join('')}`)
const p = await b.newPage({ viewport: { width: 760, height: 200 }, deviceScaleFactor: 2 })
await p.goto(at + '/samples/silk.html')
for (const n of [1, 2]) { await p.waitForTimeout(900); await p.screenshot({ path: `pics/silk-${n}.png` }) }
console.log('LOOK errors', errs.length, errs.join(' / '))
await b.close()
