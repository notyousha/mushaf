/**
 * The zoomed Mushaf in a real browser: one scroll from Al-Fatihah to An-Nas, never a turned page. Word meanings in Urdu.
 *   npx vite --port 5177 & node scripts/zoom-see.mjs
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
const open = async (n, reader) => {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, `page error ${String(e).slice(0, 300)}`))
  await page.addInitScript((r) => {
    if (localStorage.getItem('mushaf:v2-welcome')) return
    for (const [k, v] of Object.entries({ 'v2-welcome': '1', 'v2-lang': 'en', 'v2-reader': JSON.stringify({ v: 2, ...r }) })) localStorage.setItem('mushaf:' + k, v)
  }, reader)
  await page.goto(`http://localhost:5177/mushaf/#/2/mushaf/${n}`)
  return page
}
const at = (page) => page.evaluate(() => Number(location.hash.split('/').pop()))
/** Moves the scroll by hand, `by` a step, and tells how far the ayah under the eye strayed from where it should have gone. */
const roll = (page, by, steps, until = 0) =>
  page.evaluate(
    async ([by, steps, until]) => {
      const b = document.querySelector('.pg-page:has(> .tv)')
      const frame = () => new Promise((r) => requestAnimationFrame(r))
      let worst = 0
      let far = 0
      for (let i = 0; i < steps; i++) {
        b.dispatchEvent(new Event('touchmove'))
        const el = [...b.querySelectorAll('[data-ayah]')].find((x) => x.getBoundingClientRect().bottom > 300)
        const [y, s] = [el.getBoundingClientRect().top, b.scrollTop]
        b.scrollTop += by
        const went = b.scrollTop - s
        for (let k = 0; k < 4; k++) await frame()
        if (el.isConnected) worst = Math.max(worst, Math.abs(el.getBoundingClientRect().top - (y - went)))
        far = Math.max(far, b.querySelectorAll('[data-far]').length)
        if (until && Number(location.hash.split('/').pop()) === until && b.scrollTop < 5) break
      }
      const pages = [...b.querySelectorAll('[data-page]')].map((x) => Number(x.dataset.page))
      return { worst: Math.round(worst), far, first: pages[0], last: pages.at(-1), inOrder: pages.every((p, i) => !i || p === pages[i - 1] + 1), side: document.documentElement.scrollWidth - innerWidth }
    },
    [by, steps, until],
  )

const down = async () => {
  const page = await open(1, { view: 'verses', verseSize: 34 })
  await page.locator('.tv [data-ayah="1:1"]').waitFor({ timeout: 30000 })
  await wait(1500)
  await page.screenshot({ path: 'prayers-seen/zoom-1.png' })
  const a = await roll(page, 420, 170)
  const n = await at(page)
  say(n > 12 && a.inOrder && a.first === 1 && a.far > 0 && a.worst <= 2 && !a.side, `down from page 1: at page ${n}, ${JSON.stringify(a)}`)
  await page.screenshot({ path: 'prayers-seen/zoom-2.png' })
  // Back up over pages that had left only their height.
  const b = await roll(page, -420, 260, 1)
  say((await at(page)) === 1 && b.worst <= 2, `back up to the start: at page ${await at(page)}, ${JSON.stringify(b)}`)
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === null ? [] : [{ x, y: 500 }] })
  await touch('touchStart', 60)
  for (let x = 90; x <= 340; x += 25) await touch('touchMove', x)
  await touch('touchEnd', null)
  await wait(900)
  say((await at(page)) === 1, 'a sideways swipe turns no page')
}
const end = async () => {
  const page = await open(600, { view: 'verses', verseSize: 34 })
  await page.locator('.tv [data-page="600"]').waitFor({ timeout: 30000 })
  await wait(1000)
  const a = await roll(page, 420, 60)
  const last = await page.locator('.tv [data-ayah="114:6"]').evaluate((e) => Math.round(e.getBoundingClientRect().bottom))
  say(a.last === 604 && (await at(page)) === 604 && last < 852, `ends with An-Nas: ${JSON.stringify(a)}, last ayah ends at ${last}`)
  await page.screenshot({ path: 'prayers-seen/zoom-3.png' })
}
const pinch = async () => {
  const page = await open(50, { view: 'page' })
  await page.locator('.qf:not(.pg-held):not(.pg-side):not(.qf-loading)').first().waitFor({ timeout: 30000 })
  await wait(2500)
  const cdp = await page.context().newCDPSession(page)
  const spread = async (from, to) => {
    const pts = (d) => [{ x: 196, y: 430 - d, id: 0 }, { x: 196, y: 430 + d, id: 1 }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(from) })
    for (let i = 1; i <= 14; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(from + ((to - from) * i) / 14) })
      await wait(16)
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await wait(1600)
  }
  await spread(60, 150)
  const zoomed = await page.evaluate(() => [document.querySelectorAll('.tv [data-page]').length, Math.max(0, ...[...document.querySelectorAll('.tv [data-k]')].filter((x) => ((r) => r.top > 380 && r.bottom < 480)(x.getBoundingClientRect())).map((x) => Number(x.closest('[data-page]').dataset.page)))])
  say(zoomed[0] >= 3 && zoomed[1] === 50, `zoomed in with two fingers: ${zoomed[0]} pages joined, page ${zoomed[1]} under the fingers`)
  await page.screenshot({ path: 'prayers-seen/zoom-4.png' })
  await spread(170, 40)
  say((await page.locator('.tv').count()) === 0 && (await at(page)) === 50, `zoomed out: the printed page again, page ${await at(page)}`)
  await page.screenshot({ path: 'prayers-seen/zoom-5.png' })
}
const urdu = async () => {
  const page = await open(1, { view: 'words', verseSize: 34, glossLang: 'ur' })
  await page.locator('.wv small[lang]').first().waitFor({ timeout: 30000 })
  await wait(2000)
  const langs = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-page="1"] .wv small[lang]')].map((x) => x.lang))])
  say(langs.join() === 'ur', `word meanings on page 1 are in: ${langs}`)
  await page.screenshot({ path: 'prayers-seen/zoom-6.png' })
  const glow = await open(1, { view: 'words', verseSize: 34, cursor: 'glow' })
  await glow.locator('.wv-w small').first().waitFor({ timeout: 30000 })
  const lit = await glow.evaluate(() => {
    const w = document.querySelectorAll('.wv-w')[1]
    w.classList.add('on')
    return getComputedStyle(w.querySelector('small')).textShadow
  })
  say(lit !== 'none', `with the glow chosen, the meaning glows: ${lit.slice(0, 60)}`)
}
for (const r of await Promise.allSettled([down(), end(), pinch(), urdu()])) if (r.status === 'rejected') say(false, String(r.reason).slice(0, 400))
await browser.close()
process.exitCode = bad ? 1 : 0
