/**
 * Small pictures of the 604 pages for the row of pages (src/v2/thumbs.ts): the app's own drawing of each, photographed in
 * that very row on the live preview. scripts/page-thumbs.py packs them in public/page-thumbs.bin.
 */
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

/** Which share of the pages, of how many: `node scripts/page-thumbs.mjs 2 6`. */
const [PART, OF] = process.argv.slice(2).map(Number)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('thumbs', { recursive: true })
const browser = await chromium.launch()
const missed = []
let look = null
async function hand(from, to) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 4.5, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  // Without the small pictures the row draws the pages themselves.
  await page.route('**/page-thumbs.bin', (r) => r.abort())
  await page.goto('https://notyousha.github.io/mushaf-preview/#/2')
  await page.evaluate(() => ['v2-welcome', 'v2-hifz-beta-seen'].forEach((k) => localStorage.setItem('mushaf-preview:' + k, '1')))
  await page.goto('https://notyousha.github.io/mushaf-preview/#/2/mushaf/50')
  await page.reload()
  await page.locator('.rd-where').click({ timeout: 40000 })
  await page.locator('.rd-by button').nth(2).click()
  await page.addStyleTag({ content: '.rd-pick{--leaf:94px!important}.rd-row-pages{gap:12px!important}.rd-leaf{opacity:1!important;scale:1!important;box-shadow:none!important;border-radius:0!important;background:#fff!important}.rd-row-pages button{opacity:1!important;transition:none!important}.rd-row-pages{scroll-snap-type:none!important;scroll-behavior:auto!important;mask:none!important;-webkit-mask:none!important}' })
  await wait(1000)
  for (let n = from; n <= to; n += 7) {
    const mid = Math.min(604, n + 3)
    await page.locator('.rd-row-pages').evaluate((el, i) => (el.scrollLeft = -i * 106), mid - 1)
    const all = Array.from({ length: 7 }, (_, i) => n + i).filter((x) => x <= to)
    // Drawn: its words in it, sized, and every letter of its font there.
    const there = await page
      .waitForFunction((ns) => ns.every((x) => [...document.querySelectorAll('.rd-row-pages > button')].find((b) => b.querySelector('b').textContent === String(x))?.querySelector('.qf[data-n]:not(.qf-loading):not(.qf-measure)')) && document.fonts.status === 'loaded', all, { timeout: 20000 })
      .then(() => true, () => false)
    await wait(350)
    console.log(new Date().toISOString().slice(11, 19), all[0], there)
    for (const x of all) {
      const at = await page.locator('.rd-row-pages > button').filter({ has: page.locator(`b:text-is("${x}")`) }).evaluate((b) => {
        const leaf = b.querySelector('.rd-leaf')
        const r = leaf.getBoundingClientRect()
        const qf = leaf.querySelector('.qf')
        return { x: r.x, y: r.y, width: r.width, height: r.height, n: Number(qf?.dataset.n), ink: qf && getComputedStyle(qf).color }
      })
      if (!there || at.n !== x) {
        missed.push(x)
        continue
      }
      look ??= at
      await page.screenshot({ path: `thumbs/${x}.png`, clip: { x: Math.round(at.x), y: Math.round(at.y), width: 94, height: 142 } })
    }
  }
  await ctx.close()
}
const each = Math.ceil(604 / OF / 7) * 7
const last = Math.min(604, PART * each)
await hand(1 + (PART - 1) * each, last)
await browser.close()
writeFileSync('thumbs/look.json', JSON.stringify(look))
console.log('THUMBS', last - (PART - 1) * each - missed.length, 'of', last - (PART - 1) * each, look, 'missed', missed.join())
process.exit(missed.length ? 1 : 0)
