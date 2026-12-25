// Does the pill of Reading / Translation / Words slide without stopping? For 420 ms after each tap: the longest wait between
// two frames, how far the panel's switch was moved, and any ring round the panel. The live preview is measured beside this build.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
mkdirSync('shots', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let bad = 0
for (const [which, base] of [['live', 'https://notyousha.github.io/mushaf-preview/'], ['this', 'http://localhost:4174/mushaf-preview/']]) {
  const ctx = await browser.newContext({ storageState: which === 'this' ? settled : undefined, viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  if (which === 'live') await ctx.addInitScript((all) => all.forEach(({ name, value }) => localStorage.setItem(name, value)), (settled.origins ?? []).flatMap((o) => o.localStorage))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('error', which, String(e).slice(0, 160)))
  await page.goto(base + '#/2/mushaf/12')
  await page.waitForSelector('.qf:not(.pg-side, .qf-measure) .qf-w', { timeout: 30000 })
  await wait(2500)
  // As the iPhone's own bar presses it: no touch the page knows of.
  await page.evaluate(() => document.querySelector('button[aria-label="Reading settings"]').click())
  await page.waitForSelector('.rc-seg')
  await wait(1800)
  const ring = await page.evaluate(() => getComputedStyle(document.querySelector('.rd-card2')).outlineStyle)
  await page.screenshot({ path: `shots/switch-${which}.png` })
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  let worst = 0
  let moved = 0
  for (const tab of ['Translation', 'Words', 'Reading', 'Words', 'Translation', 'Reading']) {
    const r = await page.evaluate(
      (name) =>
        new Promise((done) => {
          const seg = document.querySelector('.rc-seg')
          const top = seg.getBoundingClientRect().top
          const gaps = []
          let moved = 0
          ;[...seg.querySelectorAll('button')].find((b) => b.textContent.trim() === name).click()
          const t0 = performance.now()
          let last = t0
          const tick = () => {
            const now = performance.now()
            gaps.push(now - last)
            last = now
            moved = Math.max(moved, Math.abs(seg.getBoundingClientRect().top - top))
            if (now - t0 < 340) requestAnimationFrame(tick)
            else done({ gap: Math.round(Math.max(...gaps)), frames: gaps.length, moved: Math.round(moved) })
          }
          requestAnimationFrame(tick)
        }),
      tab,
    )
    console.log('SWITCH', which, tab, 'longest wait', r.gap, 'ms, frames', r.frames, ', switch moved', r.moved)
    worst = Math.max(worst, r.gap)
    moved = Math.max(moved, r.moved)
    await wait(2500)
    const at = await page.evaluate(() => document.querySelector('.rc-seg .on')?.textContent.trim())
    const drawn = await page.evaluate(() => (document.querySelector('.tv, .vs') ? 'scroll' : document.querySelector('.qf-w') ? 'print' : 'none'))
    if (at !== tab || (tab === 'Reading') !== (drawn === 'print')) console.log('WRONG', which, tab, 'shows', at, drawn, which === 'this' ? (bad++, '') : '')
  }
  console.log('SWITCH', which, 'worst wait', worst, 'ms, most moved', moved, 'px, ring', ring)
  if (which === 'this' && (ring !== 'none' || moved > 1)) bad++
  await ctx.close()
}
await browser.close()
process.kill(-server.pid)
console.log(bad ? `WRONG in ${bad}` : 'SWITCH all right')
process.exit(bad ? 1 : 0)
