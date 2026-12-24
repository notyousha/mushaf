// On 24 December the browser's own page process died now and then (SEGV at 4) when Listen was pressed soon after the Mushaf had been open.
// The same few moves over and over, each run with one part left out, to find which part brings it about.
//   node scripts/crash.mjs <all | nomushaf | noread | still | nogl | nofonts | calm | english> [minutes]
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'

const [way = 'all', minutes = '7'] = process.argv.slice(2)
const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
let dead = false
async function open() {
  dead = false
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: 'block', reducedMotion: way === 'calm' ? 'reduce' : 'no-preference' })
  await ctx.addInitScript((way) => {
    if (way === 'still') delete Document.prototype.startViewTransition
    if (way === 'nogl') {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a) }
    }
  }, way)
  if (way === 'nofonts') await ctx.route(/\.(woff2?|ttf|otf)/, (r) => r.abort())
  const page = await ctx.newPage()
  page.setDefaultTimeout(4000)
  page.on('crash', () => (dead = true))
  await page.goto('http://localhost:4174/mushaf-preview/#/2')
  await page.evaluate((l) => localStorage.setItem('mushaf-preview:v2-lang', l), way === 'english' ? 'en' : 'ar')
  await page.reload()
  await wait(3500)
  return { browser, page }
}
/** What press.mjs reads of a page, four times a second. */
const read = (page) =>
  way === 'noread' ? wait(30) : page.evaluate(() => {
    const all = [...document.querySelectorAll('*')]
    return (document.body.innerText + all.map((e) => [...e.attributes].map((a) => a.name + a.value).join()).join('|')).length + all.filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length
  })
const press = async (page, n) => {
  await read(page)
  await page.locator('.dock-tab').nth(n).click({ timeout: 2500 }).catch(() => {})
  for (let k = 0; k < 3; k++) { await wait(250); await read(page) }
}
const to = (page, h, ms) => page.evaluate((h) => (location.hash = h), h).then(() => wait(ms))
let { browser, page } = await open()
let rounds = 0
let crashes = 0
const t0 = Date.now()
while (Date.now() - t0 < Number(minutes) * 60_000) {
  const at = ['#/2/library/studio', '#/2/surah/67', '#/2/person/sudais'][rounds % 3]
  let step = ''
  const ok = await Promise.race([(async () => {
    step = 'opening'; await to(page, '#/2/me', 500); await to(page, at, 1300)
    if (way !== 'nomushaf') { step = 'Mushaf'; await press(page, 0); step = 'back'; await to(page, '#/2/me', 500); await to(page, at, 1300) }
    step = 'Listen'; await press(page, 1)
    return true
  })().catch(() => false), wait(25_000).then(() => false)])
  rounds++
  if (ok && !dead) continue
  crashes++
  console.log(`CRASHED ${way} round ${rounds} on ${at}, step ${step}${dead ? '' : ' (no answer)'}`)
  await Promise.race([browser.close(), wait(4000)])
  ;({ browser, page } = await open())
}
console.log(`CRASH ${way}: ${crashes} in ${rounds} rounds`)
process.kill(-server.pid)
process.exit(0)
