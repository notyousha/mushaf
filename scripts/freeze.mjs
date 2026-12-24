// Does the page ever stop answering when a dock tab is pressed on a surah's or a reciter's page? Seen three times on 24 December by
// press.mjs. The same move over and over, each time in one of a few ways, with parts of the app switched off to find which one it is.
// Moving alone never did it (645 moves): so now, as press.mjs does, the whole page is read before, and four times a second while the screens slide.
//   node scripts/freeze.mjs <all | still | nogl | noplay> <hash>
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { execSync, spawn } from 'node:child_process'

const [way = 'all', from = '#/2/surah/67'] = process.argv.slice(2)
const MINUTES = Number(process.env.MINUTES || 5)
const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const within = (p, ms) => Promise.race([p.then(() => true, () => true), wait(ms).then(() => false)])

async function open() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: 'block' })
  await ctx.addInitScript((way) => {
    if (way === 'still') delete Document.prototype.startViewTransition
    if (way === 'nogl') {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a) }
    }
  }, way)
  const page = await ctx.newPage()
  page.setDefaultTimeout(4000)
  await page.goto('http://localhost:4174/mushaf-preview/#/2')
  await wait(3500)
  return { browser, page }
}
/** What press.mjs reads of a page. */
const state = (page) =>
  page.evaluate(() => {
    const attrs = [...document.querySelectorAll('*')].map((e) => [...e.attributes].map((a) => a.name + a.value).join()).join('|')
    return document.body.innerText + attrs + JSON.stringify({ ...localStorage }) + scrollY + [...document.querySelectorAll('*')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length
  })
let { browser, page } = await open()
let moves = 0
let frozen = 0
const t0 = Date.now()
while (Date.now() - t0 < MINUTES * 60_000) {
  const answered = await within((async () => {
    // A recording from Makkah plays on, as after the screens before this one.
    if (way !== 'noplay' && moves % 6 === 0) {
      await page.evaluate(() => (location.hash = '#/2/ramadan/makkah/1440'))
      await wait(1500)
      await page.locator('.fd-go').first().click().catch(() => {})
      await wait(800)
    }
    await page.evaluate(() => (location.hash = '#/2/me'))
    await wait(500)
    await page.evaluate((h) => (location.hash = h), from)
    await wait(1300)
    // As someone does: often with a recording begun first.
    if (way !== 'noplay' && moves % 2) await page.locator('.v2 main button, .v2 button').filter({ visible: true }).nth(1 + (moves % 5)).click({ timeout: 1500 }).catch(() => {})
    await state(page)
    await page.locator('.dock-tab').nth(1).click({ timeout: 2500 }).catch(() => {})
    for (let k = 0; k < 6; k++) { await wait(250); await state(page) }
  })(), 25_000)
  moves++
  if (answered) continue
  frozen++
  console.log(`FROZEN ${way} ${from} at move ${moves}, ${Math.round((Date.now() - t0) / 1000)} s`)
  try { console.log(execSync("top -H -b -n 1 -w 160 | sed -n '7,20p'; ps -eLo pid,tid,comm,stat,wchan:24 | grep -iE 'chrome|headless|Compositor|Viz|Gpu' | sort -k3 | head -30").toString()) } catch { /* only for looking */ }
  // Does it come back by itself?
  console.log('  after 20 s more:', (await within(page.evaluate(() => 1), 20_000)) ? 'answers again' : 'still nothing')
  try { execSync('pkill -9 -f chrom') } catch { /* gone */ }
  await within(browser.close(), 3000)
  ;({ browser, page } = await open())
}
console.log(`FREEZE ${way} ${from}: ${frozen} in ${moves} moves`)
process.kill(-server.pid)
process.exit(0)
