// The way back from the Mushaf to Home, filmed as an Android phone has it: the live preview beside this build, on a processor
// four times slower. Says how long after the tap Home is first seen, the longest wait between two frames, and whether anything
// on Home plays its entrance again; shots/home-<which>-*.jpg are the film.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('shots', { recursive: true })
await wait(4000)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let bad = 0
for (const [which, base] of [['live', 'https://notyousha.github.io/mushaf-preview/'], ['this', 'http://localhost:4176/mushaf-preview/']]) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, colorScheme: 'dark' })
  await ctx.addInitScript((all) => all.forEach(({ name, value }) => localStorage.setItem(name, value)), (settled.origins ?? []).flatMap((o) => o.localStorage))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => (console.log('error', which, String(e).slice(0, 160)), which === 'this' && bad++))
  await page.goto(base + '#/2')
  await page.waitForSelector('.hs-title', { timeout: 40000 })
  await wait(9000)
  const cdp = await ctx.newCDPSession(page)
  for (const round of [1, 2]) {
    await page.evaluate(() => (location.hash = '#/2/mushaf/293'))
    await page.waitForSelector('.qf:not(.pg-side) .qf-w', { timeout: 40000 })
    await wait(3000)
    const film = []
    const keep = (f) => (film.push([f.metadata.timestamp, f.data]), cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}))
    cdp.on('Page.screencastFrame', keep)
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 206, everyNthFrame: 1 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const r = await page.evaluate(
      () =>
        new Promise((done) => {
          const t0 = performance.now()
          let last = t0
          let worst = 0
          let seen = null
          const again = new Set()
          const tick = () => {
            const now = performance.now()
            if (seen !== null) worst = Math.max(worst, now - last)
            last = now
            const title = document.querySelector('.hs-title')
            if (title && seen === null) seen = Math.round(now - t0)
            if (title) for (const a of document.querySelector('.sh-main').getAnimations({ subtree: true })) if (['hs-in', 'sh-enter'].includes(a.animationName) && a.playState === 'running') again.add(a.animationName + ' ' + a.effect.target.className)
            if (now - t0 < 2000) requestAnimationFrame(tick)
            else done({ seen, worst: Math.round(worst), again: [...again].slice(0, 6), left: document.querySelectorAll('.sh-left').length, dock: !!document.querySelector('.sh-dock')?.getBoundingClientRect().height })
          }
          document.querySelector('a[aria-label="Home"], .sh-dock a').click()
          requestAnimationFrame(tick)
        }),
    )
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await cdp.send('Page.stopScreencast')
    cdp.off('Page.screencastFrame', keep)
    console.log('HOME', which, round, JSON.stringify(r), 'frames', film.length)
    if (which === 'this' && (r.again.length || r.left || !r.dock || r.seen === null)) bad++
    if (round === 2) film.slice(0, 60).forEach(([t, d], n) => writeFileSync(`shots/home-${which}-${String(n).padStart(2, '0')}-${Math.round((t - film[0][0]) * 1000)}.jpg`, Buffer.from(d, 'base64')))
  }
  await ctx.close()
}
await browser.close()
process.kill(-server.pid)
process.exit(bad ? 1 : 0)
