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
  if (fresh) await page.clock.install()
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
  await page.locator(q).first().scrollIntoViewIfNeeded()
  const b = await page.locator(q).first().boundingBox()
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) (await page.mouse.move(x + (dx * i) / 12, y), await wait(16))
  await page.mouse.up()
}
/** A finger that scrolls up the screen and drifts to the left as it goes, as a thumb does. */
async function slant(page, x, y) {
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, dx, dy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y + dy }] })
  await touch('touchStart', 0, 0)
  for (let i = 1; i <= 14; i++) (await touch('touchMove', -9 * i, -13 * i), await wait(16))
  await touch('touchEnd')
}
const read = { 'v2-last-read': '300', 'v2-days': JSON.stringify(['2026-11-20', '2026-12-01', '2026-12-05', '2026-12-26', '2026-12-27']) }

for (const scheme of ['light', 'dark'])
  await run(`home-${scheme}`, chrome, { scheme, prefs: read }, async (page, { shot, go, felt }) => {
    await shot('top')
    // The Makkah tile, where Chromium once left the ground unpainted: a blank picture is a few hundred bytes.
    const tile = async () => (await page.screenshot({ clip: { x: 30, y: 590, width: 150, height: 130 } })).length
    say((await tile()) > 4000, `home-${scheme}`, 'painted all the way down:', await tile())
    if (scheme === 'dark')
      for (const css of ['.sq{corner-shape:round!important}', '*{will-change:auto!important}', '.nh-card,.nh-top{position:static!important}', '.nh-tint{display:none!important}', '*{backdrop-filter:none!important}', '.sb-it{text-shadow:none!important}', '.nh-places a{isolation:auto!important;overflow:visible!important}']) {
        const tag = await page.addStyleTag({ content: css })
        await wait(500)
        console.log('probe', css.slice(0, 40), await tile())
        await tag.evaluate((e) => e.remove())
        await wait(300)
      }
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
    const names = await page.evaluate(() => [...document.querySelectorAll('.sb-juz')].filter((e) => e.scrollWidth > e.closest('.sb-box').clientWidth - 24).map((e) => e.textContent))
    say(!names.length && (await page.locator('.sb-juz').count()) === 30, `home-${scheme}`, 'thirty juz names, each inside its window', names.join())
    await shot('juz')
    // The ink itself, not its line: the tail of a last letter hung into the name beneath.
    const deep = await page.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d')
      return [...document.querySelectorAll('.sb-juz')].map((e) => {
        const r = document.createRange()
        r.selectNodeContents(e)
        const box = r.getBoundingClientRect()
        c.font = getComputedStyle(e).font.replace(/\/[^ ]+/, '')
        const m = c.measureText(e.textContent.trim())
        const base = box.top + (box.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent
        return [e.textContent.trim(), Math.round(e.parentElement.querySelector('b').getBoundingClientRect().top - base - m.actualBoundingBoxDescent), Math.round(base - m.actualBoundingBoxAscent - e.closest('.sb-box').getBoundingClientRect().top)]
      })
    })
    say(deep.every(([, under, over]) => under >= 0 && over >= 8), `home-${scheme}`, 'no juz name touches the words beneath or the edge:', Math.min(...deep.map((d) => d[1])), Math.min(...deep.map((d) => d[2])))
    await page.evaluate(() => document.querySelector('.nh-daily').scrollIntoView())
    await wait(1200)
    await shot('daily')
    say((await page.locator('.nh-list li').count()) > 0, `home-${scheme}`, 'prayers listed:', await page.locator('.nh-list li').count())
    await page.locator('.nh-words.small button').nth(1).click()
    await wait(1200)
    await shot('madinah')
    await page.evaluate(() => document.querySelector('.nh-khutbah').scrollIntoView({ block: 'center' }))
    await wait(600)
    await shot('khutbah-row')
    await page.locator('.nh-khutbah').click()
    await wait(3000)
    say((await page.evaluate(() => location.hash)) === '#/2/khutbah', `home-${scheme}`, 'Khutbahs opens')
    await shot('khutbahs')
    await go('#/2/khutbah/136468', 4000)
    const arch = await page.evaluate(() => [document.querySelector('.kh-top'), document.querySelector('.kh-face'), document.querySelector('.kh-modes'), document.querySelector('.kh-text')].map((e) => (({ top, bottom }) => [Math.round(top), Math.round(bottom)])(e.getBoundingClientRect())))
    say(arch[0][1] <= arch[1][0] && arch[1][1] <= arch[2][0] && arch[3][1] - arch[3][0] > 200, `home-${scheme}`, 'the imam stands between his name and his words', JSON.stringify(arch))
    await shot('khutbah')
    await go('#/2/me')
    say((await page.locator('.me-cal .sb-rail s').count()) > 0, `me-${scheme}`, 'the month bar is the squared one with numbers')
    await shot('me', { fullPage: true })
    await go('#/2/library/makkah')
    await shot('listen')
    await felt()
    const year = () => page.evaluate(() => [document.querySelector('.ya-marks').getAttribute('aria-valuetext'), document.querySelectorAll('.ya-of img').length, +getComputedStyle(document.querySelector('.ya-of')).opacity])
    const first = await year()
    await page.mouse.move(150, 450)
    for (let i = 0; i < 6; i++) (await page.mouse.wheel(0, 45), await wait(40))
    await shot('years-moving')
    await wait(1500)
    const next = await year()
    say(next[0] !== first[0] && next[2] === 1, `home-${scheme}`, 'the scroll settles on another year', first.join(), next.join(), 'felt', await felt())
    await shot('years')
    for (let i = 0; i < 3; i++) (await slant(page, 260, 560), await wait(900))
    say((await page.evaluate(() => location.hash)).endsWith('makkah'), `home-${scheme}`, 'a slanted scroll stays in Makkah', (await year()).join(), await page.evaluate(() => location.hash))
    await page.locator('.ya-marks').focus()
    await page.keyboard.press('End')
    await wait(1800)
    await shot('years-oldest')
    await pull(page, '.ya-roll', -200)
    await wait(1200)
    say((await page.evaluate(() => location.hash)).endsWith('madinah'), `home-${scheme}`, 'sideways goes to Madinah')
    await shot('years-madinah')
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

for (const scheme of ['light', 'dark'])
  await run(`marks-${scheme}`, chrome, { scheme, prefs: read }, async (page, { shot, go }) => {
    for (const p of [18, 50, 300]) {
      await go(`#/2/mushaf/${p}`, 4000)
      const words = page.locator(`.pg-page [data-k]`)
      const b = await words.nth(Math.floor((await words.count()) / 2)).boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await page.mouse.down()
      await wait(900)
      await page.mouse.up()
      await wait(500)
      if (p === 300) await shot('held')
      await page.getByRole('button', { name: 'Bookmark', exact: true }).click()
      await wait(400)
    }
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('mushaf-preview:v2-bookmarks')))
    say(kept.length === 3 && kept.every((k) => k.ayah), `marks-${scheme}`, 'three ayahs marked', JSON.stringify(kept.map((k) => [k.page, k.ayah])))
    await go('#/2', 3500)
    const card = await page.locator('.nh-foot small').first().textContent()
    say(card.startsWith(`Ayah ${kept[0].ayah.split(':')[1]} `), `marks-${scheme}`, 'Home opens on the marked ayah:', card)
    await shot('home', { fullPage: true })
    await page.locator('.nh-marks > div button').click()
    await wait(300)
    await page.locator('.nh-marks').scrollIntoViewIfNeeded()
    await shot('edit')
    await page.locator('.nh-marks > div button').click()
    await page.locator(`.nh-marks a[href="#/2/mushaf/${kept[0].page}"]`).last().click()
    await wait(3500)
    const lit = await page.evaluate(() => [...document.querySelectorAll('.pg-page:not([aria-hidden]) [data-now]')].length)
    say(lit > 0, `marks-${scheme}`, 'a bookmark opens with its ayah lit:', String(lit))
    await shot('opened')
    await wait(4000)
    say((await page.locator('.pg-page [data-now]').count()) === 0, `marks-${scheme}`, 'and the light goes out by itself')
    await go('#/2', 3000)
    await page.locator('.nh-marks > div button').click()
    await wait(300)
    await page.locator('.nh-cut').first().click()
    await wait(300)
    say((await page.locator('.nh-marks li').count()) === 2, `marks-${scheme}`, 'one taken away')
  })

/** Two fingers on the page, `from` to `to` apart. */
async function pinch(page, from, to) {
  const cdp = await page.context().newCDPSession(page)
  const at = (gap) => [{ x: 196 - gap / 2, y: 420, id: 1 }, { x: 196 + gap / 2, y: 430, id: 2 }]
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', at(from).slice(0, 1))
  await touch('touchStart', at(from))
  for (let i = 1; i <= 12; i++) (await touch('touchMove', at(from + ((to - from) * i) / 12)), await wait(20))
  await touch('touchEnd', [])
  await wait(2500)
}
for (const [script, scheme] of [['indopak', 'light'], ['indopak16', 'dark']])
  await run(script, chrome, { scheme, prefs: { ...read, 'v2-script': script } }, async (page, { shot, go }) => {
    const name = script
    await go('#/2/mushaf/316', 9000)
    const look = () => page.evaluate(() => ({ print: !!document.querySelector('.pg-page .qf-indopak'), all: document.querySelectorAll('.vs-ar').length, indo: document.querySelectorAll('.vs-indo').length, size: parseFloat(getComputedStyle(document.querySelector('.vs-ar') ?? document.body).fontSize), font: document.fonts.check("40px 'qf-indopak'") }))
    await shot('page')
    say((await look()).print, name, 'the printed page is IndoPak', JSON.stringify(await look()))
    await pinch(page, 110, 190)
    const large = await look()
    say(large.all > 0 && large.indo === large.all && large.font, name, 'two fingers open the large ayahs in IndoPak', JSON.stringify(large))
    await shot('large')
    await pinch(page, 110, 230)
    const larger = await look()
    say(larger.size > large.size && larger.indo === larger.all, name, 'and make them larger', JSON.stringify(larger))
    await shot('larger')
    const strayed = await page.evaluate(async () => {
      const b = document.querySelector('.pg-page:has(> .tv)')
      let worst = 0
      for (let i = 0; i < 60; i++) {
        b.dispatchEvent(new Event('touchmove'))
        const el = [...b.querySelectorAll('[data-ayah]')].find((x) => x.getBoundingClientRect().bottom > 300)
        const [y, s] = [el.getBoundingClientRect().top, b.scrollTop]
        b.scrollTop -= 160
        const went = b.scrollTop - s
        await new Promise((r) => setTimeout(r, 70))
        if (el.isConnected) worst = Math.max(worst, Math.abs(el.getBoundingClientRect().top - (y - went)))
      }
      return { worst: Math.round(worst), at: location.hash, plain: document.querySelectorAll('.vs-ar:not(.vs-indo)').length }
    })
    say(strayed.worst < 4 && !strayed.plain, name, 'scrolled up, nothing jumps and all is IndoPak', JSON.stringify(strayed))
    await shot('up')
    for (let i = 0; i < 4 && !(await look()).print; i++) await pinch(page, 260, 60)
    await wait(2500)
    say((await look()).print, name, 'fingers together bring the IndoPak page back', JSON.stringify(await look()))
    await shot('back')
    await go('#/2/mushaf/3', 6000)
    await pinch(page, 110, 190)
    say(await page.evaluate(() => document.querySelectorAll('.vs-n b').length > 0), name, 'the pause signs at the end of an ayah are there')
    await shot('signs')
  })
for (const scheme of ['light', 'dark'])
  await run(`words-${scheme}`, chrome, { scheme, prefs: { ...read, 'v2-script': 'indopak', 'v2-reader': JSON.stringify({ view: 'words', meaning: '' }) } }, async (page, { shot, go }) => {
    await go('#/2/mushaf/3', 8000)
    const seen = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.wv-w b')]
      return { all: all.length, indo: all.filter((b) => b.style.fontFamily.includes('indopak') && b.textContent).length, signs: document.querySelectorAll('.wv-n b').length, font: document.fonts.check("30px 'qf-indopak'") }
    })
    say(seen.all > 20 && seen.indo === seen.all && seen.signs > 0 && seen.font, `words-${scheme}`, 'word by word is IndoPak', JSON.stringify(seen))
    await shot('page')
  })
for (const scheme of ['light', 'dark'])
  await run(`verses-${scheme}`, chrome, { scheme, prefs: { ...read, 'v2-reader': JSON.stringify({ view: 'verses', meaning: '' }) } }, async (page, { shot, go }) => {
    await go('#/2/mushaf/2', 5000)
    await shot('short')
    await go('#/2/mushaf/44', 5000)
    const marks = await page.evaluate(() => [...document.querySelectorAll('.vs-n')].map((e) => [e.textContent, e.querySelector('i').offsetWidth, e.offsetWidth]))
    say(marks.length > 0 && marks.every(([, a, b]) => a < b * 0.86), `verses-${scheme}`, 'each number stands inside its frame', JSON.stringify(marks.slice(0, 4)))
    await shot('long')
  })

await run('imams', chrome, { prefs: read }, async (page, { shot, go }) => {
  for (const [what, hash] of [['list', '#/2/haramain/imams'], ['sudais', '#/2/imam/sudais'], ['muhanna', '#/2/imam/muhanna'], ['dosari', '#/2/imam/dosari']]) {
    await go(hash)
    const seen = await page.evaluate(() => [...document.querySelectorAll('.hr-arch img')].filter((i) => i.complete).map((i) => [i.src.split('/').pop(), i.naturalWidth]))
    say(seen.length > 0 && seen.every(([, w]) => w >= 480), `imams-${what}`, 'the portraits are there and sharp', JSON.stringify(seen.slice(0, 3)))
    await shot(what)
  }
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
    // Held still at each moment, so a slow machine shows what a phone shows; its own timers wait too, or it would close meanwhile.
    await page.clock.pauseAt(new Date(Date.now() + 1000))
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
