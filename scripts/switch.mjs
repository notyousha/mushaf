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
  await page.waitForSelector('.rc-top .rc-seg')
  await wait(1800)
  const ring = await page.evaluate(() => getComputedStyle(document.querySelector('.rd-card2')).outlineStyle)
  await page.screenshot({ path: `shots/switch-${which}.png` })
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  // What the first tap after opening is busy with (a build with names: vite build --minify false).
  if (process.argv[2] === 'profile') {
    if (which === 'live') continue
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.start')
    await page.evaluate(() => [...document.querySelectorAll('.rc-top .rc-seg button')][1].click())
    await wait(330)
    const { profile } = await cdp.send('Profiler.stop')
    const own = new Map()
    const kids = new Map(profile.nodes.map((n) => [n.id, n]))
    const self = new Map()
    profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + profile.timeDeltas[i] / 1000))
    const all = (n) => (self.get(n.id) ?? 0) + (n.children ?? []).reduce((a, c) => a + all(kids.get(c)), 0)
    for (const n of profile.nodes) {
      const k = n.callFrame.functionName || `(${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber})`
      const o = own.get(k) ?? { self: 0, total: 0 }
      o.self += self.get(n.id) ?? 0
      o.total = Math.max(o.total, all(n))
      own.set(k, o)
    }
    for (const by of ['self', 'total']) console.log('PROFILE', by, [...own].sort((a, b) => b[1][by] - a[1][by]).slice(0, 22).map(([k, o]) => `${k} ${Math.round(o[by])}`).join(', '))
    break
  }
  let worst = 0
  let moved = 0
  for (const tab of ['Translation', 'Words', 'Reading', 'Words', 'Translation', 'Reading']) {
    const r = await page.evaluate(
      (name) =>
        new Promise((done) => {
          const seg = document.querySelector('.rc-top .rc-seg')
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
    const at = await page.evaluate(() => document.querySelector('.rc-top .rc-seg .on')?.textContent.trim())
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
