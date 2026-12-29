// The new Home, Me, recording pill, tab bar and opening: pictures, what they claim measured, and the opening frame by frame
// (.github/workflows/newui.yml). Serves the built app; the page fonts and the day's prayers come from the live services.
import { settled } from './lib/settled.mjs'
import { chromium, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('newui', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, name, ...x) => (ok || bad++, console.log(ok ? 'ok  ' : 'FAIL', name, ...x))
const chrome = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const safari = await webkit.launch()

async function run(name, on, { w = 393, h = 852, scheme = 'dark', prefs = {}, touch = true, fresh = false }, steps) {
  const ctx = await on.newContext({ storageState: settled, viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: scheme, serviceWorkers: 'block', hasTouch: touch })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, name, 'error on the page:', String(e).slice(0, 240)))
  await page.addInitScript((o) => {
    for (const [k, v] of Object.entries(o.prefs)) localStorage.setItem(`mushaf-preview:${k}`, v)
    window.felt = []
    Object.defineProperty(navigator, 'vibrate', { value: (p) => (window.felt.push(p), true), configurable: true })
    if (o.fresh) Object.defineProperty(navigator, 'webdriver', { get: () => false })
  }, { prefs, fresh })
  await page.goto('http://localhost:4173' + BASE + '#/2')
  const shot = (what, o = {}) => page.screenshot({ path: `newui/${name}-${what}.png`, ...o })
  const go = async (hash, ms = 2500) => (await page.evaluate((x) => (location.hash = x), hash), await wait(ms))
  const felt = () => page.evaluate(() => window.felt.splice(0).length)
  try {
    if (!fresh) await wait(3500)
    await steps(page, { shot, go, felt })
  } catch (e) {
    say(false, name, String(e).replace(/\s+/g, ' ').slice(0, 500))
    await shot('failed').catch(() => {})
  }
  await ctx.close()
}
/** A finger pulled across, in steps, as Chromium's mouse: pointer events are the same to the app. */
async function pull(page, q, dx) {
  const b = await page.locator(q).first().boundingBox()
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) (await page.mouse.move(x + (dx * i) / 12, y), await wait(16))
  await page.mouse.up()
}
const read = { 'v2-last-read': '300', 'v2-days': JSON.stringify(['2026-11-20', '2026-12-01', '2026-12-05', '2026-12-26', '2026-12-27']) }

for (const scheme of ['light', 'dark'])
  await run(`home-${scheme}`, chrome, { scheme, prefs: read }, async (page, { shot, go, felt }) => {
    await shot('top')
    const fits = await page.evaluate(() => {
      const wide = [...document.querySelectorAll('.nh *')].filter((e) => !e.closest('.nh-mosques, .sb-in, .sb-rail, .nh-ayah') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className)
      return { wide, scroll: document.documentElement.scrollWidth - innerWidth, words: [...document.querySelectorAll('.nh-ayah > span')].filter((e) => e.style.visibility !== 'hidden').length, link: document.querySelector('.sb-in').getAttribute('href') }
    })
    say(!fits.wide.length && fits.scroll <= 0, `home-${scheme}`, 'nothing past the edge', JSON.stringify(fits))
    say(fits.words > 2, `home-${scheme}`, 'the ayah is on the card')
    await felt()
    await pull(page, '.sb-box', -160)
    await wait(900)
    const at = await page.evaluate(() => [document.querySelector('.sb-in').getAttribute('href'), location.hash])
    say(at[0] !== fits.link && at[1] === '#/2', `home-${scheme}`, 'a swipe moves the surah and opens nothing', at.join(' '))
    const n = await felt()
    say(n === 1, `home-${scheme}`, 'felt once for one surah:', n)
    await page.locator('.nh-words button').nth(1).click()
    await wait(500)
    await felt()
    await pull(page, '.sb-rail', -100)
    await wait(1200)
    const steps = await felt()
    say(steps >= 2, `home-${scheme}`, 'each juz that passes is felt:', steps)
    await shot('juz')
    await page.evaluate(() => document.querySelector('.nh-daily').scrollIntoView())
    await wait(1200)
    await shot('daily')
    say((await page.locator('.nh-list li').count()) > 0, `home-${scheme}`, 'prayers listed:', await page.locator('.nh-list li').count())
    await page.locator('.nh-words.small button').nth(1).click()
    await wait(1200)
    await shot('madinah')
    await go('#/2/me')
    await shot('me', { fullPage: true })
    await go('#/2/library')
    await shot('listen')
    await go('#/2/settings')
    await shot('settings')
  })

for (const [scheme, dark] of [['light', ''], ['dark', '']])
  await run(`reader-${scheme}`, chrome, { scheme, prefs: read }, async (page, { shot, go }) => {
    await go('#/2/mushaf/300', 5000)
    await shot('page')
    const foot = () => page.evaluate(() => [...document.querySelectorAll('.rd-bar > *')].map((e) => (({ left, right }) => [e.className.split(' ')[0], Math.round(left), Math.round(right)])(e.getBoundingClientRect())))
    const f = await foot()
    say(f.every(([, l, r]) => l >= 0 && r <= 393) && f.some(([c]) => c === 'listen-pill'), `reader-${scheme}`, 'the foot fits', JSON.stringify(f), dark)
    await page.locator('.rd-recite').click()
    await wait(180)
    await shot('sliding')
    await wait(2200)
    await shot('asked')
  })

await run('small', chrome, { w: 360, h: 640, prefs: read }, async (page, { shot, go }) => {
  await shot('home', { fullPage: true })
  await go('#/2/me')
  await shot('me')
  await go('#/2/mushaf/2', 4000)
  await shot('reader')
})
await run('arabic', chrome, { prefs: { ...read, 'v2-lang': 'ar' } }, async (page, { shot, go }) => {
  await shot('home', { fullPage: true })
  await go('#/2/me')
  await shot('me')
})
await run('side', chrome, { w: 852, h: 393, prefs: read }, async (page, { shot }) => shot('home'))
await run('safari', safari, { prefs: read }, async (page, { shot, go }) => {
  await shot('home')
  await go('#/2/me')
  await shot('me')
  await go('#/2/mushaf/300', 5000)
  await shot('reader')
})
for (const scheme of ['light', 'dark'])
  await run(`opening-${scheme}`, chrome, { scheme, prefs: read, fresh: true }, async (page) => {
    await page.waitForSelector('.op-name', { state: 'attached' })
    // Held still at each moment, so a slow machine shows what a phone shows.
    for (const t of [150, 330, 480, 700, 900, 1050, 1250, 1500, 1750, 2100, 2550, 2750]) {
      await page.evaluate((ms) => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.op')).forEach((a) => (a.pause(), (a.currentTime = ms))), t)
      await page.screenshot({ path: `newui/opening-${scheme}-${String(t).padStart(4, '0')}.png` })
    }
  })
await chrome.close()
await safari.close()
server.close()
console.log(bad ? `${bad} FAILED` : 'all ok')
process.exit(bad ? 1 : 0)
