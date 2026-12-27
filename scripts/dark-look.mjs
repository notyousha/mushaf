// Side branch only: a phone browser that forces pages dark, over each paper, with the fix and as it was.
import { createServer } from 'node:http'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, extname } from 'node:path'
import { chromium } from 'playwright'
const BASE = '/mushaf-preview/'
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
createServer((q, r) => { const p = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(BASE.length) || 'index.html'); if (!existsSync(p)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': T[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p)) }).listen(4173)
mkdirSync('pics', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const b = await chromium.launch()
await Promise.all([['light', 'rose'], ['dark', 'rose'], ['light', 'black'], ['light', 'cream'], ['dark', 'black'], ['dark', 'cream']].map(async ([theme, paper]) => {
  const name = `${theme}-${paper}`
  try {
    const page = await (await b.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' })).newPage()
    const cdp = await page.context().newCDPSession(page)
    await page.goto('http://localhost:4173' + BASE + '#/2')
    await page.evaluate(([paper, theme]) => { for (const [k, v] of Object.entries({ 'v2-paper': paper, 'v2-theme': theme, 'v2-welcomed': '1', lang: 'en' })) for (const ns of ['mushaf-preview:', 'mushaf-preview-', 'mushaf-preview.']) localStorage.setItem(ns + k, v) }, [paper, theme])
    await page.goto('http://localhost:4173' + BASE + '#/2/mushaf/562')
    await page.reload()
    await wait(6000)
    const shot = async (n) => { await wait(900); return (await page.screenshot({ path: `pics/${name}-${n}.png` })).toString('base64') }
    // The page's ground, read off the picture itself: a browser's darkening does not show in computed styles.
    const ground = (png) => page.evaluate(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [...x.getImageData(3, 300, 1, 1).data].slice(0, 3) }, png)
    const plain = await ground(await shot('1-plain'))
    await cdp.send('Emulation.setAutoDarkModeOverride', { enabled: true })
    const fixed = await ground(await shot('2-forced-fixed'))
    await page.evaluate(() => { document.documentElement.style.colorScheme = 'light'; for (const e of document.querySelectorAll('.v2')) e.style.colorScheme = 'light' })
    const before = await ground(await shot('3-forced-before'))
    const same = plain.every((v, i) => Math.abs(v - fixed[i]) < 4)
    if (!same) bad++
    console.log(same ? 'OK' : 'FAIL', name, JSON.stringify({ plain, fixed, before }))
  } catch (e) { bad++; console.log('FAIL', name, e.message.split('\n')[0]) }
}))
await b.close()
process.exit(bad ? 1 : 0)
