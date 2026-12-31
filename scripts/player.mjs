// The full player (src/v2/PlayerArt.tsx): a surah drawn from its ayahs, and the two mosques, in both themes and four sizes
// (.github/workflows/above.yml). Pictures go to above/.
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
mkdirSync('above', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, ...x) => (ok || bad++, console.log(ok ? 'ok  ' : 'FAIL', ...x))
const which = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'
const browser = await (which === 'webkit' ? webkit : chromium).launch()

async function open(name, theme, [width, height], from, surah, more = {}) {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width, height }, deviceScaleFactor: 2, colorScheme: theme === 'light' ? 'dark' : 'light', serviceWorkers: 'block', hasTouch: true, ...more })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, name, String(e).slice(0, 240)))
  await page.addInitScript((theme) => localStorage.setItem('mushaf-preview:v2-theme', theme), theme)
  await page.goto('http://localhost:4173' + BASE + `#/2/reciter/${from}`)
  await page.locator('.sh-surah').nth(surah - 1).click()
  await wait(500)
  await page.evaluate(() => (location.hash = '#/2/player'))
  await page.waitForSelector('.pl-sky')
  await wait(6000)
  const fits = await page.evaluate(() => {
    const box = (q) => document.querySelector(q)?.getBoundingClientRect()
    const lum = (c) => (([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255)(c.match(/[\d.]+/g).map(Number))
    const pl = document.querySelector('.pl')
    const [art, bar, ayah, body] = ['.pl-art', '.pl-bar', '.pl-ayah', '.pl-body'].map(box)
    return { ground: ['--top', '--ground'].map((k) => lum(pl.style.getPropertyValue(k))), art: [art.width, art.height].map(Math.round), bar: Math.round(innerHeight - bar.bottom), scrolls: pl.scrollHeight - pl.clientHeight, wide: document.documentElement.scrollWidth - innerWidth, overlap: ayah ? Math.round(ayah.bottom - body.top) : null }
  })
  say(theme === 'light' ? Math.min(...fits.ground) > 0.8 : Math.max(...fits.ground) < 0.25, name, 'keeps the theme', JSON.stringify(fits))
  say(Math.abs(fits.art[0] - fits.art[1]) < 2 && fits.bar >= 0 && fits.scrolls <= 0 && fits.wide <= 0 && !(fits.overlap > 0), name, 'all on one screen')
  return { ctx, page, shot: (n) => page.screenshot({ path: `above/${which}-${name}-${n}.png` }) }
}
const still = async (...a) => {
  const { ctx, page, shot } = await open(...a)
  await page.waitForSelector('.pl-play[aria-label=Pause]', { timeout: 15000 }).catch(() => console.log('NOTE', a[0], 'has not started'))
  await wait(2500)
  await shot('playing')
  await ctx.close()
}
const PHONE = [393, 852]
const run = [
  // A surah: the petals fill, a tap on one plays from it, a tap beside hides the controls, a pull is for the next surah.
  async () => {
    const { ctx, page, shot } = await open('mulk-dark', 'dark', PHONE, 'dosari', 67)
    const ayah = () => page.evaluate(() => Number(document.querySelector('.pl-ayah-n')?.textContent.replace(/\D/g, '') ?? 0))
    await page.waitForSelector('.pl.timed', { timeout: 15000 }).catch(() => console.log('NOTE no timings yet'))
    await wait(2500)
    await shot('playing')
    const c = await page.locator('.pl-art').boundingBox()
    const [x, y] = [c.x + c.width / 2, c.y + c.height / 2]
    // Half way round the outer ring.
    await page.mouse.click(x + 2, y + c.height * 0.44)
    await wait(3000)
    const at = await ayah()
    say(at > 15 && at < 30, 'a tap on the outer ring plays from its ayah:', at)
    await shot('petal')
    // Held on a petal, then round the ring: it names each ayah, and plays from the last when let go.
    await page.mouse.move(x + 2, y + c.height * 0.44)
    await page.mouse.down()
    await wait(400)
    for (let i = 1; i <= 10; i++) await page.mouse.move(x + Math.sin(i * 0.12) * c.height * 0.44, y + Math.cos(i * 0.12) * c.height * 0.44).then(() => wait(40))
    const found = Number((await page.locator('.pl-where small').textContent()).replace(/\D/g, ''))
    await shot('find')
    await page.mouse.up()
    await wait(2500)
    say(found > at && (await ayah()) === found && (await page.locator('.pl-body h1').textContent()) === 'Al-Mulk', 'held and drawn round it finds an ayah, and plays from it:', found, await ayah())
    await page.mouse.click(x, y)
    await wait(900)
    await page.locator('.pl-play').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {})
    say(await page.locator('.pl-play').isHidden(), 'a tap in the middle leaves the picture and the words')
    await shot('full')
    await page.mouse.click(30, 830)
    await wait(600)
    say(await page.locator('.pl-play').isVisible(), 'a tap anywhere brings the controls back')
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) await page.mouse.move(x - i * 20, y).then(() => wait(30))
    await shot('pull')
    await page.mouse.up()
    for (const ms of [250, 500, 900]) await wait(ms).then(() => shot(`next-${ms}`))
    say((await page.locator('.pl-body h1').textContent()) === 'Al-Qalam', 'a pull goes to the next surah:', await page.locator('.pl-body h1').textContent())
    say(await page.locator('.pl-play').isVisible(), 'and the pull was not a tap')
    await ctx.close()
  },
  // Madinah: open while it plays, folded when it is stopped.
  async () => {
    for (const theme of ['light', 'dark']) {
      const { ctx, page, shot } = await open(`madinah-${theme}`, theme, PHONE, 'nabawi-1447', 50)
      await page.waitForSelector('.pl-play[aria-label=Pause]', { timeout: 20000 }).catch(() => {})
      const on = await page.locator('.pl-play').getAttribute('aria-label')
      say(on === 'Pause', theme, 'Madinah plays')
      await wait(5000)
      await shot('playing')
      await page.locator('.pl-play').click()
      for (const ms of [700, 5000]) await wait(ms).then(() => shot(`stopped-${ms}`))
      await ctx.close()
    }
  },
  async () => {
    for (const [name, theme, size, from, n, more] of [
      ['baqarah-light', 'light', PHONE, 'dosari', 2],
      ['makkah-light', 'light', PHONE, 'haram-1447', 67],
      ['makkah-dark', 'dark', PHONE, 'haram-1447', 67],
      ['short-dark', 'dark', [375, 620], 'dosari', 108],
    ]) await still(name, theme, size, from, n, more)
  },
  async () => {
    for (const [name, theme, size, from, n, more] of [
      ['small-light', 'light', [320, 568], 'dosari', 18],
      ['wide-light', 'light', [1366, 768], 'dosari', 36],
      ['wide-dark', 'dark', [1366, 768], 'nabawi-1447', 36],
      ['still-light', 'light', PHONE, 'dosari', 1, { reducedMotion: 'reduce' }],
    ]) await still(name, theme, size, from, n, more)
  },
]
await Promise.all(run.map((f) => f().catch((e) => say(false, String(e).slice(0, 300)))))
// Frames a second, one page at a time, on a machine without a graphics card.
// The drawings beside the surahs on a reciter's page.
for (const [theme, width] of [['light', 402], ['dark', 402], ['dark', 320]]) {
  const ctx = await browser.newContext({ storageState: settled, serviceWorkers: 'block', viewport: { width, height: 874 }, deviceScaleFactor: 2, colorScheme: theme })
  await ctx.addInitScript((t) => localStorage.setItem('mushaf-preview:v2-theme', t), theme)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, 'the list', 'error:', e.message))
  await page.goto('http://localhost:4173' + BASE + '#/2/reciter/dosari')
  await page.waitForSelector('.sh-mark')
  for (const [n, y] of [[1, 500], [67, 0]]) {
    if (n === 1) await page.evaluate((y) => scrollTo(0, y), y)
    else await page.locator('.sv-row').nth(66).scrollIntoViewIfNeeded()
    const drawn = await page.waitForFunction((n) => {
      const c = document.querySelectorAll('.sv-row')[n - 1].querySelector('canvas')
      return c.width === c.height && c.width > 60 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)
    }, n, { timeout: 15000 }).then(() => true, () => false)
    say(drawn, 'list', theme, width, 'surah', n, 'is drawn')
    await wait(500)
    await page.screenshot({ path: `above/${which}-list-${theme}-${width}-${n}.png` })
  }
  say(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'list', theme, width, 'no sideways scroll')
  await ctx.close()
}
for (const [from, n] of [['dosari', 67], ['dosari', 2], ['nabawi-1447', 50]]) {
  const { ctx, page } = await open(`rate-${from}-${n}`, 'dark', PHONE, from, n)
  console.log('RATE', which, from, n, await page.evaluate(() => new Promise((done) => {
    let [n, t0] = [0, performance.now()]
    const tick = () => (n++, performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : done(Math.round(n / 2)))
    requestAnimationFrame(tick)
  })))
  await ctx.close()
}
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
