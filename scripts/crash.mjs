// On 24 December the browser's own page process died (SEGV at 4) some seconds after the full player had been opened and left with a
// recording begun. The same few moves over and over, each run with one suspect left out, to find which one brings it about.
// It was the mini player's own name in the slide (transitions.css). It must stay at none: a crash here fails the run.
// Some machines do it all the time and some never, so every run goes through all the ways on its own machine, twice.
//   node scripts/crash.mjs [seconds for each way]
import { settled } from './lib/settled.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { cpus, totalmem } from 'node:os'

// ENGINE=webkit for Safari's engine.
const safari = process.env.ENGINE === 'webkit'
const EACH = Number(process.argv[2] || process.env.SECONDS_EACH || 60) * 1000
const WAYS = (process.env.WAYS || 'all,direct,slow,quick,hasty').split(',')
let way = 'all'
const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const to = (page, h, ms) => page.evaluate((h) => (location.hash = h), h).then(() => wait(ms))
let dead = false
async function open() {
  dead = false
  const browser = await (safari ? webkit : chromium).launch(safari ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  if (way === WAYS[0]) console.log(safari ? 'WEBKIT' : 'CHROMIUM', browser.version())
  const ctx = await browser.newContext({ storageState: settled, viewport: /^(tabs|listen)/.test(way) ? { width: 1280, height: 800 } : { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: 'block' })
  await ctx.addInitScript((way) => {
    if (way.endsWith('still')) delete Document.prototype.startViewTransition
    if (way.endsWith('nogl')) {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a) }
    }
    const css = { nodock: '.sh-dock{view-transition-name:none!important}', nomini: '.sh-mini{view-transition-name:none!important}', 'tabs-noart': '.sh-mini-tile,.pl-art{view-transition-name:none!important}', 'tabs-nodock': '.sh-dock{view-transition-name:none!important}', 'tabs-noanimations': '.v2 *,.v2 *::before,.v2 *::after{animation:none!important}', 'tabs-notransitions': '*,*::before,*::after{transition:none!important}', 'listen-noanimations': '.v2 *,.v2 *::before,.v2 *::after{animation:none!important}', 'listen-nodock': '.sh-dock{view-transition-name:none!important}', 'listen-noart': '.sh-mini-tile,.pl-art{view-transition-name:none!important}', 'listen-nofaces': '.fd-av,.v2 [style*=view-transition-name]{view-transition-name:none!important}', 'listen-neither': '.v2 *:not(.sh-dock):not(.rd-top):not(.rd-foot){view-transition-name:none!important}', nofaces: '.fd-av{view-transition-name:none!important}', notransitions: '*,*::before,*::after{transition:none!important}', noanimations: '.v2 *,.v2 *::before,.v2 *::after{animation:none!important}' }[way]
    if (css) addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: css })))
  }, way)
  const page = await ctx.newPage()
  page.setDefaultTimeout(4000)
  page.on('crash', () => (dead = true))
  const cdp = safari ? null : await ctx.newCDPSession(page)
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
      // As the press run did it when the page died: the player opened and left, played again, the Mushaf, back, then Listen.
      if (way.startsWith('listen')) {
        const press = (sel, n = 0) => page.locator(sel).nth(n).click({ timeout: 4000 }).catch(() => {})
        step = 'library'; await to(page, '#/2/me', 500); await to(page, '#/2/library/madinah', 1000)
        step = 'player'; await press('.sh-mini-info'); await wait(700)
        step = 'library again'; await to(page, '#/2/me', 500); await to(page, '#/2/library/madinah', 900)
        step = 'play'; await press('.sh-mini-btn'); await wait(500)
        step = 'mushaf'; await press('.sh-dock .dock-tab', 0); await wait(700); await to(page, '#/2/me', 500); await to(page, '#/2/library/madinah', 900)
        step = 'listen'; await press('.sh-dock .dock-tab', 1); await wait(900)
        if (await Promise.race([page.evaluate(() => 1), wait(6000).then(() => 0)]) !== 1) throw new Error('stands still')
        return true
      }
      // The bar's tabs with a real press: on 24 December the page stood still for good on the way to Listen, a recording playing.
      if (way.startsWith('tabs')) {
        const tab = (n) => (way === 'tabs-hash' ? page.evaluate((n) => (location.hash = document.querySelectorAll('.sh-dock .dock-tab')[n].getAttribute('href')), n) : page.locator('.sh-dock .dock-tab').nth(n).click({ timeout: 4000 }).catch(() => {}))
        for (const at of ['#/2/person/sudais', '#/2/surah/67']) for (const n of [0, 1]) {
          step = `${at} tab ${n}`
          await to(page, '#/2/me', 500); await to(page, at, 1000); await tab(n); await wait(700)
          if (await Promise.race([page.evaluate(() => 1), wait(6000).then(() => 0)]) !== 1) throw new Error('stands still')
        }
        return true
      }
      step = 'studio'; await to(page, '#/2/library/studio', 1300)
      if (way !== 'noplayer') { step = 'player'; await to(page, way === 'page' ? '#/2/mushaf/50' : '#/2/player', way === 'hasty' ? 200 : 900) }
      if (way !== 'direct') { step = 'me'; await to(page, '#/2/me', way === 'slow' ? 1500 : way === 'quick' ? 460 : 500) }
      step = 'studio again'; if (way === 'quick') for (const h of ['#/2/search', '#/2/library/makkah']) await to(page, h, 440)
      await to(page, '#/2/library/studio', 1300)
      step = 'clean-up'; await cdp?.send('HeapProfiler.collectGarbage'); await wait(300)
      return true
    })().catch(() => false), wait(25_000).then(() => false)])
    rounds++
    if (ok && !dead) continue
    crashes++
    total++
    if (/^(tabs|listen)/.test(way)) console.log('LOST', way, dead ? 'crash' : 'stands still', step)
    await Promise.race([browser.close(), wait(4000)])
    ;({ browser, page, cdp } = await open())
  }
  console.log(`CRASH ${way}: ${crashes} in ${rounds} rounds`)
  await Promise.race([browser.close(), wait(4000)])
}
process.kill(-server.pid)
process.exit(total ? 1 : 0)
