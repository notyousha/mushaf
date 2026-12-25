// How long after the finger lets go does the bar above the page name the new surah and its page? The live preview beside this
// build, on a processor four times slower: page 292 (Al-Israa) to 293 (Al-Kahf) and back.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'

const server = spawn('npx', ['vite', 'preview', '--port', '4175', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let bad = 0
for (const [which, base] of [['live', 'https://notyousha.github.io/mushaf-preview/'], ['this', 'http://localhost:4175/mushaf-preview/']]) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true })
  await ctx.addInitScript((all) => all.forEach(({ name, value }) => localStorage.setItem(name, value)), (settled.origins ?? []).flatMap((o) => o.localStorage))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('error', which, String(e).slice(0, 160)))
  await page.goto(base + '#/2/mushaf/292')
  await page.waitForSelector('.qf.pg-side', { timeout: 40000, state: 'attached' })
  await wait(4000)
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  for (const [from, to] of [[60, 330], [330, 60], [60, 330], [330, 60]]) {
    await page.evaluate(() => {
      const says = () => [document.querySelector('.rd-where b').textContent.trim(), [...document.querySelectorAll('.rd-where [data-n]')].map((x) => x.dataset.n).join('')]
      const was = says()
      window.took = { name: null, number: null }
      addEventListener('pointerup', () => {
        const t0 = performance.now()
        const tick = () => {
          const now = says()
          window.took.name ??= now[0] !== was[0] ? Math.round(performance.now() - t0) : null
          window.took.number ??= now[1] !== was[1] ? Math.round(performance.now() - t0) : null
          window.took.says = now.join(' ')
          if (performance.now() - t0 < 2500) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }, { once: true, capture: true })
    })
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 420 }] })
    await touch('touchStart', from)
    for (let i = 1; i <= 8; i++) await touch('touchMove', from + ((to - from) * i) / 8)
    await touch('touchEnd')
    await wait(3000)
    const r = await page.evaluate(() => window.took)
    console.log('TITLE', which, JSON.stringify(r))
    if (which === 'this' && !(r.name !== null && r.name < 250 && r.number !== null && r.number < 250)) bad++
  }
  await ctx.close()
}
await browser.close()
process.kill(-server.pid)
process.exit(bad ? 1 : 0)
