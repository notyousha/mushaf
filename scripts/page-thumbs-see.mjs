/** On the live preview: the row of pages flicked hard, each place in sight with its picture; and one view fading into the next. */
import { chromium, webkit } from 'playwright'
import { mkdirSync } from 'node:fs'
const name = process.argv[2]
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('see', { recursive: true })
const browser = await { chromium, webkit }[name].launch()
const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, colorScheme: 'dark', hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('SEE error', String(e).slice(0, 200)))
const at = 'https://notyousha.github.io/mushaf-preview/#/2'
await page.goto(at)
await page.evaluate(() => ['v2-welcome', 'v2-hifz-beta-seen'].forEach((k) => localStorage.setItem('mushaf-preview:' + k, '1')))
await page.goto(at + '/mushaf/386')
await page.reload()
await wait(5000)
await page.locator('.rd-where').click()
await wait(500)
await page.screenshot({ path: `see/${name}-opened.png` })
const gaps = await page.locator('.rd-row-pages').evaluate(async (el) => {
  el.style.scrollSnapType = 'none'
  let worst = 0
  for (let i = 0; i < 60; i++) {
    el.scrollLeft += 85
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const bare = [...el.children].filter((b) => { const r = b.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth && !b.querySelector('.rd-thumb') }).length
    worst = Math.max(worst, bare)
  }
  return worst
})
await page.screenshot({ path: `see/${name}-flicked.png` })
console.log('SEE', name, gaps ? 'FAIL' : 'ok', 'places without a picture while flicked:', gaps)
await page.keyboard.press('Escape')
await wait(800)
await page.getByRole('button', { name: /settings/i }).first().click()
await wait(1200)
const seen = await page.evaluate(async () => {
  const tab = [...document.querySelectorAll('.rc-seg [role=tab]')].find((x) => x.getAttribute('aria-selected') !== 'true')
  const out = []
  tab.click()
  const t = performance.now()
  while (performance.now() - t < 1500) {
    await new Promise(requestAnimationFrame)
    out.push([Math.round(performance.now() - t), +Number(getComputedStyle(document.querySelector('.rd-page.pg-page')).opacity).toFixed(2)])
  }
  return out
})
console.log('SEE', name, 'every frame:', seen.filter((x) => x[0] < 1000).map((x) => x.join(':')).join(' '))
const low = Math.min(...seen.map((x) => x[1]))
console.log('SEE', name, low < 0.1 && seen.at(-1)[1] === 1 && seen.some((x) => x[1] > 0.2 && x[1] < 0.8) ? 'ok' : 'FAIL', 'the page fades out and in:', seen.filter((_, i) => i % 6 === 0).map((x) => x.join(':')).join(' '))
await page.screenshot({ path: `see/${name}-view.png` })
await browser.close()
