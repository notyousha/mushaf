// Safari's engine, posing as the iPhone app: on leaving a screen, is the shell told to take its glass away?
// A pill left behind stands over the next screen, and over the Quran's words. Looks at the preview.
import { settled } from './lib/settled.mjs'
import { webkit } from 'playwright'
const BASE = process.env.BASE ?? 'https://notyousha.github.io/mushaf-preview/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FROM = ['live/makkah', 'live/madinah', 'library/makkah', 'salah', 'search', '']
const TO = ['', 'me', 'library', 'mushaf/2']
const browser = await webkit.launch()
let bad = 0
await Promise.all([0, 1, 2].map(async (k) => {
  for (const from of FROM.filter((_, i) => i % 3 === k)) {
    for (const to of TO.filter((t) => t !== from.split('/')[0])) {
      const ctx = await browser.newContext({ storageState: settled, viewport: { width: 402, height: 874 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
      await page.addInitScript(() => {
        if (window !== top) return
        window.told = []
        window.MushafNative = { ready: true, glass: true, sheets: true, ear: true, hold: true, insetBottom: 160, postMessage: (m) => { const { kind, payload } = JSON.parse(m); if (kind === 'islands') window.told = payload } }
      })
      const seen = () => page.evaluate(() => ({ told: window.told.map((i) => `${i.kind}:${i.pieces.map((p) => p.label).join('/')}`), here: [...document.querySelectorAll('[data-native]')].map((e) => e.className).join(', '), nav: document.documentElement.dataset.nav }))
      await page.goto(`${BASE}#/2/${from}`)
      await wait(6000)
      const a = await seen()
      await page.evaluate((t) => { location.hash = `#/2/${t}` }, to)
      await wait(3000)
      const b = await seen()
      const left = b.told.filter((x) => a.told.includes(x) && !/Search|Settings/.test(x))
      const ok = !left.length && !errors.length
      if (!ok) bad++
      console.log(ok ? 'ok  ' : 'FAIL', `${from || 'home'} to ${to || 'home'}`, ok ? '' : JSON.stringify({ left, b, errors }).slice(0, 500))
      await ctx.close()
    }
  }
}))
await browser.close()
process.exit(bad ? 1 : 0)
