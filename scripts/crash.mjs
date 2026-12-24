// On 24 December the browser's own page process died (SEGV at 4) some seconds after the full player had been opened and left with a
// recording begun. The same few moves over and over, each run with one suspect left out, to find which one brings it about.
// It was the mini player: playing its own entrance or exit while the slide held a picture of it by name (Shell.tsx).
// Some machines do it all the time and some never, so every run goes through all the ways on its own machine, twice.
//   node scripts/crash.mjs [seconds for each way]
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { cpus, totalmem } from 'node:os'

const EACH = Number(process.argv[2] || 60) * 1000
const WAYS = ['all', 'direct', 'hasty', 'quick', 'nomini']
let way = 'all'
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
    if (way === 'nogl') {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a) }
    }
    const css = { nodock: '.sh-dock{view-transition-name:none!important}', nomini: '.sh-mini{view-transition-name:none!important}', nofaces: '.fd-av{view-transition-name:none!important}', notransitions: '*,*::before,*::after{transition:none!important}', noanimations: '.v2 *,.v2 *::before,.v2 *::after{animation:none!important}' }[way]
    if (css) addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: css })))
  }, way)
  const page = await ctx.newPage()
  page.setDefaultTimeout(4000)
  page.on('crash', () => (dead = true))
  const cdp = await ctx.newCDPSession(page)
  await page.goto('http://localhost:4174/mushaf-preview/#/2')
  await page.evaluate((l) => localStorage.setItem('mushaf-preview:v2-lang', l), way === 'english' ? 'en' : 'ar')
  await page.reload()
  await wait(3000)
  await to(page, '#/2/ramadan/makkah/1440', 2500)
  await page.locator('.fd-go').first().click()
  await wait(3500)
  await to(page, '#/2/library/studio', 1300)
  if (way === 'paused') await page.locator('.sh-mini-btn').first().click()
  if (!(await page.locator('.sh-mini-info').count())) throw new Error('no recording began: this proves nothing')
  return { browser, page, cdp }
}
let browser, page, cdp
let total = 0
console.log('MACHINE', cpus()[0].model, cpus().length, totalmem() >> 20)
for (const w of [...WAYS, ...WAYS]) {
  way = w
  ;({ browser, page, cdp } = await open())
  let rounds = 0
  let crashes = 0
  const t0 = Date.now()
  while (Date.now() - t0 < EACH) {
    let step = ''
    const ok = await Promise.race([(async () => {
      step = 'studio'; await to(page, '#/2/library/studio', 1300)
      if (way !== 'noplayer') { step = 'player'; await to(page, way === 'page' ? '#/2/mushaf/50' : '#/2/player', way === 'hasty' ? 200 : 900) }
      if (way !== 'direct') { step = 'me'; await to(page, '#/2/me', way === 'slow' ? 1500 : way === 'quick' ? 460 : 500) }
      step = 'studio again'; if (way === 'quick') for (const h of ['#/2/search', '#/2/library/makkah']) await to(page, h, 440)
      await to(page, '#/2/library/studio', 1300)
      step = 'clean-up'; await cdp.send('HeapProfiler.collectGarbage'); await wait(300)
      return true
    })().catch(() => false), wait(25_000).then(() => false)])
    rounds++
    if (ok && !dead) continue
    crashes++
    total++
    await Promise.race([browser.close(), wait(4000)])
    ;({ browser, page, cdp } = await open())
  }
  console.log(`CRASH ${way}: ${crashes} in ${rounds} rounds`)
  await Promise.race([browser.close(), wait(4000)])
}
process.kill(-server.pid)
process.exit(total ? 1 : 0)
