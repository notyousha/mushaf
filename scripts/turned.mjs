// A page turned by hand while a surah plays stays turned, by key and by finger, and says what moved it if not. A build
// with its names kept (vite build --minify false), so a stack names the code.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'

const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(5000)
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let bad = 0
await Promise.all(['key', 'finger'].map(async (by) => {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, bypassCSP: true })
  await ctx.addInitScript((all) => {
    all.forEach(({ name, value }) => localStorage.setItem(name, value))
    window.log = []
    Error.stackTraceLimit = 40
    // Told in the very call that changes the address, so the stack says whose it was.
    navigation.addEventListener('navigate', (e) => note(`${e.navigationType} ${e.destination.url.split('#')[1]}`))
    const note = (what) => window.log.push([Math.round(performance.now()), what, location.hash, new Error().stack.split('\n').slice(2).map((l) => l.trim().replace(/^at /, '').replace(/https?:\S+\/assets\//, '')).filter((l) => !/^(react|run|flush|commit|perform|recursively|batched|workLoop)/i.test(l)).join(' < ')])
    for (const f of ['replaceState', 'pushState']) {
      const was = history[f]
      history[f] = function (...a) { was.apply(this, a); note(`${f} ${a[2]}`) }
    }
    addEventListener('hashchange', () => note('hashchange'))
  }, (settled.origins ?? []).flatMap((o) => o.localStorage))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('error', by, String(e).slice(0, 200)))
  const go = async (h, ms) => { await page.evaluate((x) => (location.hash = x), h); await wait(ms) }
  await page.goto('http://localhost:4179/mushaf-preview/#/2/ramadan/madinah/1447')
  await page.waitForSelector('.fd-go', { timeout: 60000 })
  await wait(1500)
  await page.evaluate(() => document.querySelector('.fd-go').click())
  await wait(4000)
  await go('#/2/player', 3000)
  // Al-Baqarah, a little past its middle, as in the owner's film.
  await page.evaluate(() => [...document.querySelectorAll('.pl-controls button')].at(-1)?.click())
  // The slider is Al-Baqarah's once it is hours long; a slow host takes longer than four seconds.
  await page.waitForFunction(() => Number(document.querySelector('.v2 input[type=range]')?.max) > 3000, null, { timeout: 60000 })
  await wait(1000)
  await page.evaluate(() => {
    const bar = document.querySelector('.v2 input[type=range]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(bar, String(Number(bar.max) * 0.55))
    for (const e of [new PointerEvent('pointerdown', { bubbles: true }), new Event('input', { bubbles: true }), new PointerEvent('pointerup', { bubbles: true })]) bar.dispatchEvent(e)
  })
  await wait(5000)
  const player = () => page.evaluate(() => { const b = document.querySelector('.v2 input[type=range]'); return `${b.value} of ${b.max}, ${document.querySelector('.pl-now, .pl-verse')?.textContent?.trim().slice(0, 40) ?? ''}, Read goes to ${document.querySelector('a[href^="#/2/mushaf/"].press').hash}` })
  // Slow to be fetched, the recording has not been carried past its middle yet: that is the network's, not the page's.
  for (let i = 0; i < 40 && (await page.evaluate(() => { const b = document.querySelector('.v2 input[type=range]'); return b.value < b.max / 2 })); i++) await wait(500)
  console.log('TURNED', by, 'player at', await player())
  await page.evaluate(() => document.querySelector('a[href^="#/2/mushaf/"].press').click())
  await wait(6000)
  const from = Number((await page.evaluate(() => location.hash)).split('/').pop())
  await page.evaluate(() => (window.log.length = 0))
  if (by === 'key') await page.keyboard.press('ArrowLeft')
  else {
    const cdp = await ctx.newCDPSession(page)
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 420 }] : [] })
    await touch('touchStart', 60)
    for (let i = 1; i <= 12; i++) { await touch('touchMove', 60 + i * 22); await wait(16) }
    await touch('touchEnd')
  }
  await wait(12000)
  const r = await page.evaluate(() => ({ at: location.hash, pill: !!document.querySelector('.rd-toast'), playing: !!document.querySelector('[data-play]'), log: window.log }))
  const ok = r.at === `#/2/mushaf/${from + 1}`
  if (!ok || from < 3) bad++
  console.log('TURNED', by, ok && from > 2 ? 'ok' : 'FAIL', 'from', from, 'to', r.at, 'pill', r.pill)
  for (const l of r.log) console.log('TURNED', by, '|', l.join(' | ').slice(0, 700))
  await page.screenshot({ path: `turned-${by}.png` })
  // A page opened from elsewhere, and a surah picked in the Mushaf, while the recitation is on another page: the reader stays there.
  await go('#/2', 2500)
  await go('#/2/mushaf/300', 9000)
  const opened = await page.evaluate(() => [location.hash, !!document.querySelector('.rd-toast')])
  await page.locator('.rd-toast button').click({ timeout: 5000 }).catch(() => {})
  await wait(4000)
  const back = await page.evaluate(() => location.hash)
  await page.locator('.rd-where').click()
  await wait(900)
  await page.getByRole('button', { name: 'Search the list, or open a bookmark' }).click()
  await wait(700)
  await page.locator('.gt-row').nth(20).click()
  await wait(9000)
  const picked = await page.evaluate(() => [location.hash, !!document.querySelector('.rd-toast')])
  const stays = opened[0] === '#/2/mushaf/300' && opened[1] && back !== opened[0] && picked[0] !== back && picked[1]
  if (!stays) bad++
  console.log('TURNED', by, stays ? 'ok' : 'FAIL', 'opened', opened, 'back to the voice', back, 'picked', picked)
  await page.screenshot({ path: `turned-${by}-picked.png` })
}))
await browser.close()
try { process.kill(-server.pid) } catch {}
process.exit(bad ? 1 : 0)
