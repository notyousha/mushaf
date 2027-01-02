/**
 * The khutbahs in a real browser: the list, the search, and two of them heard, with the word that is said lit and in sight.
 *   npx vite --port 5177 & node scripts/khutbah/see.mjs
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

mkdirSync('khutbah-seen', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, text) => {
  if (!ok) bad++
  console.log(`- ${ok ? 'ok' : 'FAILED'}: ${text}`)
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] })
const open = async (name, hash, size = { width: 393, height: 852 }, more = {}) => {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', recordVideo: { dir: `khutbah-seen/${name}`, size } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, `${name}: page error ${String(e).slice(0, 300)}`))
  await page.addInitScript((m) => {
    if (!localStorage.getItem('mushaf:v2-welcome')) for (const [k, v] of Object.entries({ 'v2-welcome': '1', 'v2-lang': 'en', ...m })) localStorage.setItem(`mushaf:${k}`, v)
  }, more)
  await page.goto(`http://localhost:5177/mushaf/#/2/${hash}`)
  return page
}
const shot = (page, name) => page.screenshot({ path: `khutbah-seen/${name}.png` })
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

async function list() {
  const page = await open('list', 'khutbah')
  await page.waitForSelector('.kh-now')
  await wait(800)
  await shot(page, 'list')
  const cdp = await page.context().newCDPSession(page)
  for (let i = 0; i < 3; i++) {
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 200, y }] : [] })
    await touch('touchStart', 700)
    for (let y = 690; y > 280; y -= 14) (await touch('touchMove', y), await wait(16))
    await touch('touchEnd')
    await wait(500)
  }
  await wait(700)
  const rest = await page.evaluate(() => document.querySelector('.kh-list').scrollTop)
  say(rest > 900, `a finger moves the list on (${rest} px)`)
  await shot(page, 'list-moved')
  await page.locator('.kh-hit').nth(12).scrollIntoViewIfNeeded()
  await wait(300)
  const top = await page.evaluate(() => document.querySelector('.kh-list').scrollTop)
  await page.locator('.kh-hit').nth(12).click()
  await page.waitForSelector('.kh-play')
  await page.click('.kh-ico')
  await page.waitForSelector('.kh-list')
  await wait(500)
  say(Math.abs((await page.evaluate(() => document.querySelector('.kh-list').scrollTop)) - top) < 77, 'the way back finds the list where it was')
  await page.evaluate(() => (document.querySelector('.kh-list').scrollTop = 1e9))
  await wait(700)
  say((await page.locator('.kh-hit').count()) > 60, 'more rows come as it is scrolled')
  // Frames while the whole list is flung through: the owner found it laggy (1 January 2027).
  const slow = await page.evaluate(() => new Promise((done) => { const el = document.querySelector('.kh-list'); el.scrollTop = 0; let last = performance.now(), worst = 0, n = 0; const f = (t) => { worst = Math.max(worst, t - last); last = t; el.scrollTop += 60; ++n < 150 ? requestAnimationFrame(f) : done(Math.round(worst)) }; requestAnimationFrame(f) }))
  say(slow < 120, `the longest frame of a fast scroll is ${slow} ms`)
  await page.evaluate(() => (document.querySelector('.kh-list').scrollTop = 0))
  await page.click('.kh-list [role=radio] >> nth=1')
  await wait(900)
  await shot(page, 'madinah')
  await page.click('.kh-names a >> nth=1')
  await page.waitForFunction(() => location.hash === '#/2/duas' && document.querySelector('.kh-now'))
  await wait(900)
  say(/Qunut|Khatm/.test(await page.textContent('.kh-now small')), 'the Witr duas have a list of their own')
  await shot(page, 'duas')
  await page.click('.kh-names a >> nth=0')
  await page.waitForFunction(() => location.hash === '#/2/khutbah' && document.querySelector('.kh-now'))
  await wait(700)
  say((await page.locator('.kh-now b', { hasText: /^دعاء (القنوت|ختم)/ }).count()) === 0, 'and the khutbahs hold none of them')
  await page.click('.kh input')
  await wait(1500)
  await shot(page, 'find')
  await page.fill('.kh input', 'sudais patience')
  await wait(500)
  say((await page.locator('.kh-hit').count()) > 0, `search: "sudais patience" gives ${await page.textContent('.kh-count')}`)
  await shot(page, 'found')
  await page.fill('.kh input', '')
  await page.click('.kh-faces button >> nth=1')
  await wait(700)
  say(await page.isVisible('.kh-chosen'), `one sheikh: ${await page.textContent('.kh-chosen')}`)
  await shot(page, 'sheikh')
  await page.click('.kh-chosen')
  await page.click('.kh-kinds button >> nth=1')
  await wait(500)
  await shot(page, 'words-only')
  say((await wide(page)) <= 0, 'nothing runs off the side')
  await page.context().close()
}
/** The controls melt away while he speaks: one tap brings them back. */
const wake = async (page) => (await page.evaluate(() => document.querySelector('.kh-play:is(.going, .gone)')?.click()), await wait(350))

async function hear(name, id, from, size, more, taps) {
  const page = await open(name, `khutbah/${id}`, size, more)
  await page.waitForSelector('.kh-p button b')
  await wait(1200)
  await shot(page, `${name}-0`)
  const blank = await page.evaluate(() => [...document.querySelectorAll('.kh-p')].flatMap((p) => [...p.children]).filter((b) => !b.querySelector('b')?.textContent.trim() || (b.querySelector('small') && !b.querySelector('small').textContent.trim())).length)
  // A particle may have no meaning of its own (57 of the first 12,634 words); a verse left unfilled would be far more.
  const words = await page.locator('.kh-p button').count()
  say(blank <= 1 + words / 200, `${name}: every word is there with its meaning (${blank} without)`)
  let n = 1
  for (const tap of [null, ...taps]) {
    await wake(page)
    if (tap) (await page.click(tap), await wait(300))
    if (tap === '.kh-aa') {
      await wait(600)
      await shot(page, `${name}-sheet`)
      await page.click('.sh-sheet-close')
      await wait(600)
      continue
    }
    await page.evaluate((s) => {
      const v = document.querySelector('.kh video')
      v.currentTime = s
      return v.play()
    }, from + n * 9)
    await wait(3500)
    const seen = []
    for (let i = 0; i < 6; i++) {
      seen.push(
        await page.evaluate(() => {
          // Without the Arabic it is the sentence that is lit.
          const lines = [...document.querySelectorAll('.is-meaning section')]
          const w = lines.length ? lines.find((x) => x.className === 'now') : document.querySelector('.kh-p .at')
          const box = document.querySelector('.kh-text').getBoundingClientRect()
          const r = w?.getBoundingClientRect()
          return { i: lines.length ? lines.indexOf(w) : Number(w?.dataset.i ?? -1), in: !!r && r.top >= box.top && r.bottom <= box.bottom, t: document.querySelector('.kh video').currentTime }
        }),
      )
      await wait(900)
    }
    const words = new Set(seen.map((x) => x.i))
    say(seen.at(-1).t > seen[0].t && words.size > (tap?.endsWith('nth=3') ? 0 : 2) && seen.every((x) => x.in), `${name} ${tap ?? 'as it opens'}: the word moves with him and stays in sight, ${JSON.stringify(seen.map((x) => [x.i, x.in]))}`)
    await shot(page, `${name}-${n++}`)
  }
  say((await wide(page)) <= 0, `${name}: nothing runs off the side`)
  await page.context().close()
}
async function silent() {
  const page = await open('sound', 'khutbah')
  await page.waitForSelector('.kh-now')
  const { items } = await (await page.request.get('http://localhost:5177/mushaf/khutbah/list.json')).json()
  for (const [name, x] of [['sound', items.find((x) => x[7] && !x[10])], ['video', items.find((x) => x[8] && !x[10])]]) {
    await page.goto(`http://localhost:5177/mushaf/#/2/khutbah/${x[0]}`)
    await page.waitForSelector('.kh-play')
    await page.click('.kh-pp')
    await wait(6000)
    const s = await page.evaluate(() => document.querySelector('.kh video').currentTime)
    say(s > 1, `a khutbah with only its ${name} plays (${s.toFixed(1)} s)`)
    await shot(page, `only-${name}`)
  }
  await page.goto('http://localhost:5177/mushaf/#/2/khutbah')
  await page.click('.kh-kinds button:has-text("In Urdu")')
  await wait(500)
  await page.click('.kh-now')
  await page.waitForSelector('.kh-tongues')
  await page.click('.kh-tongues button[data-tongue=ar]')
  await wait(3500)
  const playing = () => page.evaluate(() => { const v = document.querySelector('.kh video'); return { at: v.currentTime, on: !v.paused, src: v.currentSrc.split('/').pop() } })
  const ar = await playing()
  await page.waitForSelector('.kh-play.gone', { timeout: 9000 })
  const room = await page.evaluate(() => { const b = document.querySelector('.kh-text').getBoundingClientRect(); return b.height / innerHeight })
  await shot(page, 'alone')
  say(room > 0.45, `alone, his words have the screen: ${Math.round(room * 100)}%`)
  await wake(page)
  say(await page.locator('.kh-foot').isVisible(), 'a tap brings the controls back')
  await page.click('.kh-aa')
  await page.click('.pb-row button[data-tongue=ur]')
  await wait(400)
  if (await page.locator('.sh-sheet-close').count()) await page.click('.sh-sheet-close')
  await wait(7000)
  const ur1 = await playing()
  say(ar.on && !/-ur/.test(ar.src) && ur1.on && /-ur\.mp3$/.test(ur1.src), `Arabic, then the Urdu interpreter: ${JSON.stringify([ar, ur1])}`)
  const starts = (await (await page.request.get('https://mauiza-khutbah.mushaftarteel.workers.dev/khutbahs')).json()).sounds
  say(ur1.at > (starts[ur1.src.replace('.mp3', '')] ?? 0), 'and he begins after the adhan')
  await shot(page, 'urdu')
  await page.context().close()
}
const ur = { 'v2-reader': JSON.stringify({ v: 2, glossLang: 'ur', cursor: 'glow' }) }
// In parts (PART=film and so on), each on a machine of its own: five recordings at once were too much for one.
const parts = {
  list,
  film: () => hear('film', '136468', 40, undefined, {}, ['.kh-modes button >> nth=1', '.kh-modes button >> nth=2', '.kh-modes button >> nth=3']),
  dua: () => hear('dua', '132374', 20, undefined, {}, ['.kh-modes button >> nth=1']),
  eid: () => hear('eid', '24436', 500, { width: 375, height: 667 }, ur, ['.kh-modes button >> nth=1']),
  silent,
}
const only = process.env.PART
await Promise.all(Object.keys(parts).filter((k) => !only || k === only).map((k) => parts[k]().catch((e) => say(false, String(e).slice(0, 400)))))
await browser.close()
process.exit(bad ? 1 : 0)
