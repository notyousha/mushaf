// The opening (src/v2/opening.ts) frame by frame, and the last-ayah card on Home: its light, its sound, and how it opens into the
// page (.github/workflows/above.yml). Pictures go to above/.
import { settled } from './lib/settled.mjs'
import { chromium, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' }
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
const real = () => {
  Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })
  addEventListener('opening-done', () => (window.lifted = performance.now()))
}
async function open(name, theme, { opening = false, film = false, more = {}, keep = {}, hash = '#/2' } = {}) {
  const ctx = await browser.newContext({ storageState: settled, serviceWorkers: 'block', ...(film && { recordVideo: { dir: `above/film-${which}-${name}`, size: { width: 402, height: 874 } } }), viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, colorScheme: theme, ...more })
  if (opening) await ctx.addInitScript(real)
  // What the sound itself is doing, for when no word lights.
  await ctx.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      window.sound = this
      return play.call(this)
    }
  })
  await ctx.addInitScript(([theme, keep]) => {
    const all = { 'v2-theme': theme, ...keep }
    for (const [k, v] of Object.entries(all)) localStorage.setItem(`mushaf-preview:${k}`, v)
  }, [theme, keep])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, name, 'error:', e.message))
  const shot = (what) => page.screenshot({ path: `above/${which}-${name}-${what}.png` })
  await page.goto(`http://localhost:4173${BASE}?v=2${hash}`)
  return { ctx, page, shot }
}
const gone = (page) => page.waitForFunction(() => window.lifted && !document.querySelector('.op') && document.documentElement.dataset.opening === undefined, null, { timeout: 25000 }).then(() => true, () => false)

const jobs = [
  // Every picture is taken as the opening runs: how many there are depends on the host.
  ...[['light', {}], ['dark', { 'v2-haramain-city': 'md' }]].map(([theme, keep]) => async () => {
    const { ctx, page, shot } = await open(`opening-${theme}`, theme, { opening: true, film: true, keep })
    say(await gone(page), theme, 'the opening ends by itself')
    await wait(900)
    await shot('after')
    say(await page.locator('.ab-now h1').isVisible(), theme, 'and Home is there')
    await ctx.close()
  }),
  // A touch ends it, and does nothing to what lies under it.
  async () => {
    const { ctx, page } = await open('touch', 'dark', { opening: true })
    await page.waitForFunction(() => document.querySelector('.ab canvas') && document.querySelector('.op'), null, { timeout: 25000 })
    await page.mouse.click(200, 800)
    await wait(700)
    say(await page.evaluate(() => !document.querySelector('.op') && document.documentElement.dataset.opening === undefined), 'a touch ends it')
    say(/^#\/2\/?$/.test(await page.evaluate(() => location.hash)), 'and opens nothing')
    await ctx.close()
  },
  // Reduced motion, and a launch elsewhere: the logo, then the app.
  ...[['still', { more: { reducedMotion: 'reduce' } }], ['elsewhere', { hash: '#/2/mushaf/300' }]].map(([name, o]) => async () => {
    const { ctx, page, shot } = await open(name, 'light', { opening: true, ...o })
    await page.waitForSelector('.op-mark.alone', { timeout: 10000 }).catch(() => {})
    await shot('logo')
    say(await gone(page), name, 'the logo gives way to the app')
    await ctx.close()
  }),
  // The card, on the ayah last followed, in the reader's own paper.
  ...[['light', 'green'], ['dark', 'auto']].map(([theme, paper]) => async () => {
    const { ctx, page, shot } = await open(`card-${theme}`, theme, { film: true, keep: { 'v2-last-read': '300', 'v2-last-ayah': '18:57', 'v2-paper': paper } })
    await page.waitForSelector('.nh-w[data-mine]', { timeout: 40000 })
    await page.evaluate(() => document.fonts.ready)
    await wait(800)
    say(/Ayah 57 · Page 300/.test(await page.locator('.nh-foot small').textContent()), theme, 'the card is on the ayah last followed')
    say(await page.locator('.nh-foot small').evaluate((e) => e.scrollWidth <= e.clientWidth), theme, 'its line is whole')
    await page.evaluate(() => scrollTo(0, 420))
    for (const ms of [450, 700, 1000, 2500]) await wait(ms).then(() => shot(`light-${ms}`))
    const colour = await page.locator('.nh-paper').evaluate((e) => getComputedStyle(e).backgroundColor)
    say(colour === (paper === 'green' ? 'rgb(228, 236, 223)' : 'rgb(0, 0, 0)'), theme, 'in the reader\'s own paper:', colour)
    const tapped = Date.now()
    await page.locator('.nh-say button').click()
    await page.waitForSelector('.nh-w[data-now]', { timeout: 20000 }).catch(() => {})
    console.log('NOTE from the tap to the first word', theme, Date.now() - tapped, 'ms')
    console.log('NOTE sound', theme, await page.evaluate(() => { const a = window.sound; return a ? JSON.stringify({ t: a.currentTime, d: a.duration, ready: a.readyState, net: a.networkState, paused: a.paused, seeking: a.seeking, err: a.error?.message, src: a.currentSrc.slice(0, 110) }) : 'never asked to play' }))
    // Linux WebKit reads this MP3 as a thousandth of a second long: the Mac answers for WebKit's sound.
    const deaf = which === 'webkit' && process.platform === 'linux'
    const first = await page.locator('.nh-w[data-now]').first().getAttribute('data-k').catch(() => null)
    say(deaf || first?.startsWith('18:57:'), theme, 'played, it lights the word recited:', first)
    await wait(3500)
    await shot('said')
    const later = await page.locator('.nh-w[data-now]').first().getAttribute('data-k').catch(() => null)
    say(deaf || (!!later && later !== first), theme, 'and goes on with the sound:', later)
    await page.locator('.nh-say button').click()
    await wait(400)
    await page.locator('.nh-open').click({ position: { x: 120, y: 60 } })
    for (const ms of [130, 150, 200]) await wait(ms).then(() => shot(`opens-${ms}`))
    await page.waitForSelector('.rd .qf-w', { state: 'attached', timeout: 20000 })
    for (const ms of [500, 700, 900]) await wait(ms).then(() => shot(`page-${ms}`))
    await wait(3500)
    say((await page.evaluate(() => location.hash)).startsWith('#/2/mushaf/300') && !(await page.locator('.nh-spread').count()), theme, 'it opens into its page')
    await shot('page')
    await ctx.close()
  }),
  // The words stand in their order, from the right, whatever the language of the menus.
  ...['en', 'ar', 'ur'].map((lang) => async () => {
    const { ctx, page, shot } = await open(`order-${lang}`, 'light', { keep: { 'v2-lang': lang, 'v2-last-read': '300', 'v2-last-ayah': '18:57' } })
    await page.waitForSelector('.nh-w[data-mine]', { timeout: 40000 })
    await page.evaluate(() => document.fonts.ready)
    await wait(1200)
    await page.evaluate(() => scrollTo(0, 420))
    const wrong = await page.evaluate(() => [...document.querySelectorAll('.nh-rows p')].flatMap((p) => {
      const at = [...p.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width)
      return at.slice(1).filter((r, i) => Math.abs(r.top - at[i].top) < 4 ? r.left >= at[i].left : r.top < at[i].top)
    }).length)
    say(wrong === 0, 'order', lang, 'every word follows the one before it, from the right; out of place:', wrong)
    await shot('card')
    await ctx.close()
  }),
  // Nobody has read yet: no last ayah is made up.
  async () => {
    const { ctx, page, shot } = await open('new', 'light')
    await page.waitForSelector('.nh-w', { timeout: 40000 })
    await page.evaluate(() => scrollTo(0, 420))
    await wait(900)
    await shot('card')
    say(!/Ayah/.test(await page.locator('.nh-foot small').textContent()) && !(await page.locator('.nh-done').count()), 'a new reader is told of no last ayah')
    await ctx.close()
  },
]
// One at a time for the films, which must have the processor to themselves; the rest two by two.
for (const j of jobs.slice(0, 2)) await j().catch((e) => say(false, e.message.split('\n')[0]))
for (let i = 2; i < jobs.length; i += 2) await Promise.all(jobs.slice(i, i + 2).map((j) => j().catch((e) => say(false, e.message.split('\n')[0]))))
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
