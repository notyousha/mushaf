/**
 * Recordings followed by the word, played in a real browser: the glass must stand on one word after another.
 *   npx vite --port 5177 & node scripts/words-see.mjs fares budair juhany@78   (Al-Mulk, or the surah named)
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

mkdirSync('words-seen', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] })
const see = async (what) => {
  const [id, surah = 67] = what.split('@')
  const size = { width: 393, height: 852 }
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', recordVideo: { dir: `words-seen/${id}`, size } })
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    if (!localStorage.getItem('mushaf:v2-welcome')) for (const [k, v] of [['v2-welcome', '1'], ['v2-lang', 'en']]) localStorage.setItem(`mushaf:${k}`, v)
  })
  await page.goto(`http://localhost:5177/mushaf/#/2/reciter/${id}`)
  await page.locator('.sh-surah[data-warm]').nth(surah - 1).click({ timeout: 40000 })
  await wait(6000)
  await page.evaluate(() => (location.hash = '#/2/player'))
  await page.locator('a.pl-lit').click({ timeout: 30000 })
  // The word under the middle of the glass, four times a second for twenty-five seconds: some begin with a slow basmala.
  const stood = await page.evaluate(async () => {
    const out = []
    for (let i = 0; i < 100; i++) {
      const b = document.querySelector('.bubble:not(.gone)')?.getBoundingClientRect()
      const at = b && document.elementsFromPoint(b.x + b.width / 2, b.y + b.height / 2).map((e) => e.closest('[data-k]')?.dataset.k).find(Boolean)
      if (at && at !== out.at(-1)) out.push(at)
      await new Promise((r) => setTimeout(r, 250))
    }
    return out
  })
  await page.screenshot({ path: `words-seen/${id}.png` })
  await ctx.close()
  const ok = new Set(stood).size >= 8
  console.log(`- ${ok ? 'ok' : 'FAILED'}: ${id} stood on ${stood.length} words: ${stood.join(' ')}`)
  return ok
}
const all = await Promise.all(process.argv.slice(2).map((id) => see(id).catch((e) => console.log(`- FAILED: ${id} ${String(e).slice(0, 300)}`))))
await browser.close()
process.exit(all.every(Boolean) ? 0 : 1)
