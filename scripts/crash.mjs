// On 24 December the browser's own page process died (SEGV at 4) some seconds after the full player had been opened and left with a
// recording begun. The same few moves over and over, each run with one suspect left out, to find which one brings it about.
//   node scripts/crash.mjs <all | still | nofontevents | nosize | nosmooth | nocontainer | noblur | nogc | noplayer> [minutes]
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'

const [way = 'all', minutes = '5'] = process.argv.slice(2)
const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const to = (page, h, ms) => page.evaluate((h) => (location.hash = h), h).then(() => wait(ms))
let dead = false
async function open() {
  dead = false
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: 'block' })
  await ctx.addInitScript((way) => {
    if (way === 'still') delete Document.prototype.startViewTransition
    if (way === 'nofontevents') document.fonts.addEventListener = () => {}
    if (way === 'nosize') delete window.ResizeObserver
    if (way === 'nosmooth') { const f = Element.prototype.scrollTo; Element.prototype.scrollTo = function (a, b) { return f.call(this, typeof a === 'object' ? { ...a, behavior: 'auto' } : a, b) } }
    const css = { nocontainer: '*{container-type:normal!important}', noblur: '*,*::before,*::after{backdrop-filter:none!important;filter:none!important}' }[way]
    if (css) addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: css })))
  }, way)
  const page = await ctx.newPage()
  page.setDefaultTimeout(4000)
  page.on('crash', () => (dead = true))
  const cdp = await ctx.newCDPSession(page)
  await page.goto('http://localhost:4174/mushaf-preview/#/2')
  await page.evaluate(() => localStorage.setItem('mushaf-preview:v2-lang', 'ar'))
  await page.reload()
  await wait(3000)
  // A studio recording of al-Mulk, begun from the surah's own page.
  await to(page, '#/2/surah/67', 2500)
  await page.locator('.v2 button').filter({ visible: true }).evaluateAll((all) => all.find((b) => /play|تشغيل|استمع/i.test(b.ariaLabel ?? b.textContent ?? ''))?.click())
  await wait(2500)
  console.log('  the mini player is there:', await page.locator('.sh-mini-info').count())
  return { browser, page, cdp }
}
let { browser, page, cdp } = await open()
let rounds = 0
let crashes = 0
const t0 = Date.now()
while (Date.now() - t0 < Number(minutes) * 60_000) {
  let step = ''
  const ok = await Promise.race([(async () => {
    step = 'studio'; await to(page, '#/2/library/studio', 1300)
    if (way !== 'noplayer') { step = 'player'; await page.locator('.sh-mini-info').click({ timeout: 2500 }); await wait(700) }
    step = 'me'; await to(page, '#/2/me', 500)
    step = 'studio again'; await to(page, '#/2/library/studio', 1300)
    if (way !== 'nogc') { step = 'clean-up'; await cdp.send('HeapProfiler.collectGarbage'); await wait(300) }
    return true
  })().catch((e) => (console.log('  ', step, String(e).split('\n')[0].slice(0, 110)), dead ? false : step !== 'clean-up')), wait(25_000).then(() => false)])
  rounds++
  if (ok && !dead) continue
  crashes++
  console.log(`CRASHED ${way} round ${rounds}, step ${step}${dead ? '' : ' (no answer)'}`)
  await Promise.race([browser.close(), wait(4000)])
  ;({ browser, page, cdp } = await open())
}
console.log(`CRASH ${way}: ${crashes} in ${rounds} rounds`)
process.kill(-server.pid)
process.exit(0)
