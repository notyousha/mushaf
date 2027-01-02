// The owner's list of 1 January 2027, evening: the player and its list, the khutbahs, and Home's lower half, looked at and
// tried by hand in both themes and in Arabic (.github/workflows/evening.yml). Pictures go to evening/.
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
mkdirSync('evening', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, ...x) => (ok || bad++, console.log(ok ? 'ok  ' : 'FAIL', ...x))
const which = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'
const browser = await (which === 'webkit' ? webkit : chromium).launch()
const [theme, lang] = (process.env.LOOK ?? 'dark-en').split('-')
const ctx = await browser.newContext({ storageState: settled, viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, serviceWorkers: 'block', hasTouch: true })
const page = await ctx.newPage()
page.on('pageerror', (e) => say(false, 'page error', String(e).slice(0, 300)))
await page.addInitScript(([theme, lang]) => {
  const put = (k, v) => localStorage.setItem(`mushaf-preview:${k}`, v)
  put('v2-theme', theme)
  put('v2-lang', lang)
  put('v2-history', JSON.stringify({ open: [{ r: 'budair', s: 18, t: 700, d: 1900, at: 3 }, { r: 'dosari', s: 36, t: 120, d: 900, at: 2 }, { r: 'budair', s: 67, t: 300, d: 420, at: 1 }], log: [{ r: 'budair', s: 1, at: 3 }, { r: 'dosari', s: 112, at: 2 }, { r: 'budair', s: 55, at: 1 }], by: {} }))
  put('v2-last-practice', JSON.stringify({ mode: 'recite', page: 302 }))
}, [theme, lang])
const go = (h, ms = 1500) => page.evaluate((h) => (location.hash = h), h).then(() => wait(ms))
const shot = (n) => page.screenshot({ path: `evening/${which}-${theme}-${lang}-${n}.png` })
const wide = async (n) => say((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, n, 'nothing runs off the side')
/** Each control is in the window, at least 44 px, and on no other. */
const fits = async (n, box) => {
  const wrong = await page.evaluate((box) => {
    const all = [...document.querySelectorAll(`${box} :is(button, a, select)`)].filter((x) => x.offsetParent).map((x) => [x.getAttribute('aria-label') ?? x.textContent.trim(), x.getBoundingClientRect()])
    return all.filter(([, r]) => r.width < 43.5 || r.height < 43.5 || r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight).map(([name, r]) => `${name} ${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)}`)
  }, box)
  say(!wrong.length, n, 'controls are large enough and in the window', wrong.join(' | '))
}
const run = async (n, f) => {
  try {
    await f()
  } catch (e) {
    say(false, n, String(e).slice(0, 300))
    await shot(`${n}-failed`).catch(() => {})
  }
}
await page.goto(`http://localhost:4173${BASE}#/2`)
await wait(4000)
await run('home', async () => {
  for (const [n, s] of [['day', '.nh-day'], ['nights', '.nh-night'], ['daily', '.nh-daily'], ['khutbahs', '.nh-sermons'], ['heard', '.nh-heard'], ['end', '.nh-practice']]) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'start' }), s)
    await wait(n === 'khutbahs' ? 4000 : 1800)
    await shot(`home-${n}`)
  }
  const off = await page.evaluate(() => {
    const [a, b] = ['.nh-core > span', '.nh-big'].map((q) => document.querySelector(q)?.getBoundingClientRect())
    return a ? [a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2, a.width].map(Math.round) : null
  })
  say(!off || (Math.abs(off[0]) < 4 && Math.abs(off[1]) < 6 && off[2] < 82), `the Arabic name is in the heart of the flower: ${off}`)
  say((await page.locator('.nh-sermon b').count()) === 2, 'the newest khutbah of each mosque is on Home')
  await wide('home')
})
await run('player', async () => {
  await go('#/2/reciter/budair', 2500)
  await page.locator('.sh-surah').nth(17).click()
  await wait(500)
  await go('#/2/player', 4500)
  await shot('player')
  await fits('player', '.pl')
  await wide('player')
  await page.locator('.pl-bar button').last().click()
  await wait(1400)
  await shot('next')
  const names = () => page.locator('.pl-asked .un-id b').evaluateAll((x) => x.slice(0, 5).map((b) => b.firstChild.textContent.trim()))
  const was = await names()
  // The fourth row, held by its lines and carried to the top.
  const grip = await page.locator('.pl-asked .un-grip').nth(3).boundingBox()
  await page.mouse.move(grip.x + 20, grip.y + 30)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) (await page.mouse.move(grip.x + 20, grip.y + 30 - i * 16), await wait(16))
  await shot('next-held')
  await page.mouse.up()
  await wait(500)
  const now = await names()
  say(now[0] === was[3] && now[1] === was[0], `a row is carried to the top: ${was} -> ${now}`)
  await shot('next-moved')
  await page.locator('.un-b').first().click()
  await wait(400)
  say((await names()).join() !== now.join() && (await page.locator('.un-b').first().getAttribute('aria-pressed')) === 'true', 'shuffle', (await names()).join())
  await page.locator('.un-b').first().click()
  await wait(300)
  say((await names()).join() === was.join(), 'and back in order', (await names()).join())
  await page.locator('.un-find input').fill('mary')
  await wait(2000) // the rows fade in
  await shot('next-search')
  const row = page.locator('.un-row').first()
  say((await row.count()) === 1 && (await row.evaluate((e) => +getComputedStyle(e).opacity)) === 1, 'the list is searched, and the row found can be seen')
})
await run('khutbahs', async () => {
  await go('#/2/khutbah', 4500)
  await shot('list')
  await page.evaluate(() => (document.querySelector('.kh-list').scrollTop = 900))
  await wait(1500)
  await shot('list-down')
  await page.evaluate(() => (document.querySelector('.kh-list').scrollTop = 0))
  if (which === 'chromium') {
    // As a phone four times slower than this machine, 60 px at each frame.
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const f = await page.evaluate(() => new Promise((done) => { const el = document.querySelector('.kh-list'); const all = []; let last = performance.now(); const go = (t) => { all.push(t - last); last = t; el.scrollTop += 60; all.length < 200 ? requestAnimationFrame(go) : done(all.slice(5).sort((a, b) => a - b)) }; requestAnimationFrame(go) }))
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    say(f[Math.floor(f.length * 0.95)] < 40, `fast scroll, slow phone: middle ${Math.round(f[f.length >> 1])} ms, 95% under ${Math.round(f[Math.floor(f.length * 0.95)])} ms, longest ${Math.round(f.at(-1))} ms`)
  }
  await page.evaluate(() => (document.querySelector('.kh-list').scrollTop = 0))
  await page.locator('.kh-list [role=radio]').nth(1).click()
  await wait(1800)
  await shot('list-madinah')
  await fits('list', '.kh-top')
  await page.locator('.un-find input').click()
  await wait(1500)
  await shot('search')
  await page.locator('.kh-years button').nth(2).click()
  await wait(900)
  const years = await page.locator('.kh-hit small').evaluateAll((x) => x.slice(0, 20).map((s) => s.textContent))
  say(years.length > 3 && new Set(years.map((y) => /\d{4}|[٠-٩]{4}/.exec(y)?.[0])).size === 1, 'one year only:', years[0])
  await shot('year')
  await go('#/2/duas', 3000)
  await shot('duas')
  const items = JSON.parse(readFileSync('dist/khutbah/list.json', 'utf8')).items
  const plain = items.find((x) => x[7] && !x[8] && !x[10])
  for (const [n, id] of [['words', '136468'], ['no-words', '146605'], ['sound', plain?.[0]], ['bare', items.find((x) => x[7] && !x[8] && x[2] < '2015' && !x[10])?.[0]], ['bare-madinah', items.find((x) => x[3] === 1 && x[7] && !x[8] && x[2] < '2015' && !x[10])?.[0]]]) {
    await go(`#/2/khutbah/${id}`, 5000)
    await shot(`khutbah-${n}`)
    await fits(`khutbah-${n}`, '.kh-foot')
    await wide(n)
  }
  await page.locator('.kh .pl-round button').first().click()
  await wait(1200)
  await shot('khutbah-sheet')
  await page.locator('.sh-sheet .pb-row button').nth(3).click()
  await wait(300)
  say((await page.evaluate(() => document.querySelector('.kh video').playbackRate)) === 1.25, 'the speed is taken')
})
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
