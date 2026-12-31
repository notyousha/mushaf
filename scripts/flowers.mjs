// Listen's flowers (src/v2/screens/Flowers.tsx): for a new listener and one with a history, both themes, English and Arabic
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


const at = Date.now()
const HEARD = JSON.stringify({ open: [{ r: 'qdc-afasy', s: 67, t: 200, d: 480, at }, { r: 'qdc-husary', s: 36, t: 300, d: 1200, at }], log: [{ r: 'qdc-afasy', s: 108, at }, { r: 'qdc-afasy', s: 55, at }], by: { 'qdc-afasy': [1, 55, 108] } })
async function look(name, theme, lang, heard, [width, height] = [390, 844]) {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width, height }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block', hasTouch: true })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, name, String(e).slice(0, 240)))
  await page.addInitScript(([theme, lang, heard]) => {
    if (sessionStorage.seeded) return
    sessionStorage.seeded = 1
    const put = (k, v) => localStorage.setItem('mushaf-preview:' + k, v)
    put('v2-theme', theme)
    put('v2-lang', lang)
    // Everyone who only opened Listen before has this.
    put('v2-lib-tab', 'makkah')
    if (heard) put('v2-history', heard), put('v2-recent-played', '["qdc-afasy","qdc-husary"]')
  }, [theme, lang, heard ? HEARD : ''])
  await page.goto('http://localhost:4173' + BASE + '#/2/library')
  const shot = (n) => page.screenshot({ path: `above/${which}-${name}-${n}.png` })
  // A flower is there once its canvas has gold in it.
  const drawn = () => page.evaluate(() => [...document.querySelectorAll('.sh-mark')].filter((c) => {
    const r = c.getBoundingClientRect()
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
  }).map((c) => c.width && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 60)))
  const all = async (what) => {
    let d = []
    for (let i = 0; i < 50 && !(d.length > 1 && d.every(Boolean)); i++) await wait(200), (d = await drawn())
    say(d.length > 1 && d.every(Boolean), name, what, `${d.filter(Boolean).length} of ${d.length} flowers drawn`)
  }
  await page.waitForSelector('.fl-list .sh-mark', { timeout: 20000 })
  await all('the first screen')
  await wait(700)
  await shot('top')
  say((await page.locator('.fl-go').count()) === (heard ? 1 : 0) && (await page.locator('.fl-card').count()) === (heard ? 3 : 0), name, 'tells only of what was heard')
  // Each card holds what is in it.
  const out = await page.evaluate(() => [...document.querySelectorAll('.fl-go, .fl-card')].flatMap((c) => {
    const a = c.getBoundingClientRect()
    // A long name is cut with dots inside its line, which is itself measured.
    return [...c.querySelectorAll('*')].filter((e) => !e.parentElement.closest('.fl-card small') && (() => { const b = e.getBoundingClientRect(); return b.right > a.right + 1 || b.left < a.left - 1 })()).map((e) => e.tagName)
  }))
  const cards = await page.evaluate(() => [...document.querySelectorAll('.fl-card')].map((c) => c.getBoundingClientRect()).filter((r, i, a) => i && a[i - 1].top === r.top && !(r.left >= a[i - 1].right || r.right <= a[i - 1].left)).length)
  say(!out.length && !cards, name, 'cards hold their contents and stand apart', out.join())
  if (heard) await page.evaluate(() => document.querySelector('.fl-list').scrollIntoView()), await wait(900), await shot('all')
  await page.evaluate(() => scrollTo(0, 1500))
  await all('further down')
  await shot('list')
  // Flung to the end, every row is there.
  for (let i = 0; i < 40 && (await page.locator('.fl-rest').count()); i++) await page.evaluate(() => scrollTo(0, 1e6)), await wait(150)
  say((await page.locator('.fl-list > li').count()) === 114, name, 'all 114')
  await page.evaluate(() => scrollTo(0, 1e6))
  await all('the end')
  say(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name, 'nothing past the edge')
  return { ctx, page, shot }
}
const jobs = [
  async () => (await look('new-light', 'light', 'en', false)).ctx.close(),
  async () => {
    const { ctx, page, shot } = await look('heard-dark', 'dark', 'en', true)
    await page.locator('.fd-chips button').nth(1).click()
    say((await page.locator('.fl-list > li').count()) === 2, 'chips', 'two before sleep')
    await page.locator('.fl-go').click()
    await page.waitForSelector('.pl-sky')
    await wait(5000)
    say(/67/.test(await page.locator('.pl-where').textContent()), 'continue', 'opens his surah in the player')
    // From where he left off. Linux WebKit reads some recordings as no length at all.
    const s = await page.evaluate(() => Number(document.querySelector('.pl-scrub input')?.value))
    if (which === 'chromium') say(s >= 195, 'continue', 'from where it was left', s)
    await shot('player')
    await ctx.close()
  },
  async () => {
    const { ctx, page, shot } = await look('heard-light', 'light', 'en', true)
    await page.locator('.fl-voice').click()
    await page.waitForSelector('.fd-card')
    await page.evaluate(() => scrollTo(0, 0))
    await wait(700)
    await shot('reciters')
    await page.locator('.fd-card').first().click()
    await page.waitForSelector('.rc-photo')
    await wait(1800)
    await shot('reciter')
    await page.goBack()
    await page.waitForSelector('.fd-card')
    say(true, 'back', 'returns to the reciters')
    await ctx.close()
  },
  async () => (await look('arabic', 'light', 'ar', true)).ctx.close(),
  async () => (await look('small-dark', 'dark', 'en', true, [320, 568])).ctx.close(),
  async () => (await look('tablet', 'light', 'en', true, [1024, 768])).ctx.close(),
]
for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map((f) => f().catch((e) => say(false, String(e).slice(0, 300)))))
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
