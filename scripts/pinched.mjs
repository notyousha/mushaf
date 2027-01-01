// Two fingers on the page, over and over, from every size and view, with a surah playing and without: each time the page
// must come out of its stretch, and where the size changed the words must have flown (src/v2/pinch.ts).
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'

const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(5000)
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let bad = 0
await Promise.all(['quiet', 'playing', 'translation', 'hurried'].map(async (how) => {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, bypassCSP: true })
  await ctx.addInitScript(([all, how]) => {
    all.forEach(({ name, value }) => localStorage.setItem(name, value))
    if (how === 'translation') localStorage.setItem('mushaf-preview:v2-reader', JSON.stringify({ ...JSON.parse(localStorage.getItem('mushaf-preview:v2-reader') ?? '{}'), view: 'translation' }))
    window.flown = 0
    const was = Element.prototype.animate
    Element.prototype.animate = function (f, o) { if (o?.duration === 560) window.flown++; return was.call(this, f, o) }
  }, [(settled.origins ?? []).flatMap((o) => o.localStorage), how])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => (bad++, console.log('PINCH FAIL error', how, String(e).slice(0, 200))))
  const cdp = await ctx.newCDPSession(page)
  if (how === 'playing') {
    await page.goto('http://localhost:4179/mushaf-preview/#/2/ramadan/madinah/1447')
    await page.waitForSelector('.fd-go', { timeout: 60000 })
    await wait(1500)
    await page.evaluate(() => document.querySelector('.fd-go').click())
    await wait(3000)
    await page.evaluate(() => (location.hash = '#/2/mushaf/1'))
  } else await page.goto('http://localhost:4179/mushaf-preview/#/2/mushaf/50')
  await page.waitForSelector('.pg-page [data-k]', { timeout: 60000 })
  await wait(4000)
  const look = () => page.evaluate(() => {
    const el = document.querySelector('.pg-page')
    const r = JSON.parse(localStorage.getItem('mushaf-preview:v2-reader') ?? '{}')
    const w = [...el.querySelectorAll('[data-k]:not(.pg-held *)')].map((x) => x.getBoundingClientRect().height).filter(Boolean)
    return { size: `${r.view ?? 'page'}${r.view && r.view !== 'page' ? r.verseSize : ''}`, left: el.style.transform + el.style.overflow + el.style.maskImage, words: w.length, high: Math.round(w[0] ?? 0), flown: window.flown }
  })
  /** What lies under the fingers when a pinch did nothing: a card over the page is not a page that has gone dead. */
  const under = () => page.evaluate(() => `under: ${[196, 150, 240].map((x) => { const e = document.elementFromPoint(x, 420); return `${e?.tagName}.${e?.className} in ${e?.closest('[role="dialog"]') ? 'a dialog' : e?.closest('.pg-page') ? 'the page' : 'neither'}` }).join(', ')} at ${location.hash}`)
  const pinch = async (from, to, ms = 260, y = 420) => {
    const at = (gap) => [{ x: 196 - gap / 2, y: y - gap / 6, id: 1 }, { x: 196 + gap / 2, y: y + gap / 6, id: 2 }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from).slice(0, 1) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) })
    for (let i = 1; i <= 12; i++) (await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + ((to - from) * i) / 12) }), await wait(ms / 12))
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: at(to).slice(0, 1) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const fling = async () => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 640 }] })
    for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 640 - i * 60 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  let was = await look()
  const moves = [[100, 125], [100, 150], [200, 150], [100, 300], [320, 60], [90, 140], [90, 160], [300, 200], [300, 80], [100, 340], [300, 230], [320, 50], [100, 118], [100, 118], [200, 170], [200, 60]]
  for (const [n, [a, b]] of moves.entries()) {
    if (n % 3 === 2) await fling()
    await pinch(a, b, how === 'hurried' ? 60 : 260)
    // Hurried: the next one comes down while the words still fly.
    await wait(how === 'hurried' && n % 2 ? 120 : 1700)
    if (how === 'hurried' && n % 2) continue
    const now = await look()
    const good = !now.left && now.words > 0 && (now.size === was.size || now.flown > was.flown)
    if (!good) bad++
    console.log('PINCH', good ? 'ok' : 'FAIL', how, n, `${a}>${b}`, was.size, '->', now.size, 'flown', now.flown - was.flown, 'words', now.words, 'high', now.high, now.left && `LEFT ${now.left}`)
    if (!good) console.log('PINCH', how, await under()), await page.screenshot({ path: `pinch-${how}-${Date.now()}.png` })
    was = now
  }
  // Fingers that rest on the glass, never lifted: the words glide to their size there, and go on from it.
  const at = (gap) => [{ x: 196 - gap / 2, y: 420, id: 1 }, { x: 196 + gap / 2, y: 420, id: 2 }]
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', at(100))
  let gap = 100
  for (const to of [200, 100, 190]) {
    const from = gap
    for (let i = 1; i <= 12; i++) ((gap = from + ((to - from) * i) / 12), await send('touchMove', at(gap)), await wait(20))
    await wait(1500)
    const now = await look()
    const good = !now.left && now.words > 0 && now.size !== was.size && now.flown > was.flown
    if (!good) bad++
    console.log('PINCH', good ? 'ok' : 'FAIL', how, 'resting', `${from}>${to}`, was.size, '->', now.size, 'flown', now.flown - was.flown, now.left && `LEFT ${now.left}`)
    if (!good) console.log('PINCH', how, await under()), await page.screenshot({ path: `pinch-${how}-${Date.now()}.png` })
    was = now
  }
  await send('touchEnd', [])
}))
await browser.close()
try { process.kill(-server.pid) } catch {}
process.exit(bad ? 1 : 0)
