/**
 * The IndoPak 16-line print in a real browser. Pictures go to prayers-seen/ with the other job's.
 *   npx vite --port 5177 & node scripts/print16-see.mjs
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

mkdirSync('prayers-seen', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, text) => {
  if (!ok) bad++
  console.log(`- ${ok ? 'ok' : 'FAILED'}: ${text}`)
}
const browser = await chromium.launch({ channel: 'chrome' })
for (const script of ['indopak16', 'indopak']) {
  // The app's own page numbers: the opening, Al-Baqarah, 7:1 and 17:1 (heading at the top), 30:1 (blank foot), the end.
  for (const n of script === 'indopak16' ? [1, 2, 3, 151, 282, 404, 604] : [3]) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => say(false, `page error ${String(e).slice(0, 300)}`))
    await page.addInitScript((s) => {
      for (const [k, v] of Object.entries({ 'v2-welcome': '1', 'v2-lang': 'en', 'v2-script': s })) localStorage.setItem('mushaf:' + k, v)
    }, script)
    await page.goto(`http://localhost:5177/mushaf/#/2/mushaf/${n}`)
    const leaf = page.locator(`.qf.qf-${script}:not(.pg-held):not(.pg-side):not(.qf-loading)`).first()
    await leaf.waitFor({ timeout: 30000 }).catch(() => {})
    await wait(2500)
    const m = await leaf
      .evaluate((el) => {
        const box = el.getBoundingClientRect()
        const lines = [...el.querySelectorAll(':scope > .qf-row')]
        // By the boxes of the words: a pause sign may hang over the margin, as in print.
        const over = [...el.querySelectorAll('.qf-w, .qf-bism b, .qf-name span')].filter((w) => ((r) => r.width && (r.left < 0 || r.right > innerWidth))(w.getBoundingClientRect())).length
        const clash = [...el.querySelectorAll('.qf-name')].filter((l) => ((a, b) => b && a.getBoundingClientRect().left < b.getBoundingClientRect().right)(l.querySelector('span'), l.querySelector('.qf-bism'))).length
        const past = lines.filter((l) => l.getBoundingClientRect().bottom > box.bottom + 3).length
        return { n: el.dataset.n, rows: lines.length, over, past, clash, names: el.querySelectorAll('.qf-name').length, bism: el.querySelectorAll('.qf-bism').length }
      })
      .catch(() => null)
    say(m && !m.over && !m.past && !m.clash && m.rows <= (script === 'indopak16' ? 16 : 15), `${script}, app page ${n}: ${JSON.stringify(m)}`)
    await page.screenshot({ path: `prayers-seen/${script}-${n}.png` })
    await ctx.close()
  }
}
await browser.close()
process.exit(bad ? 1 : 0)
