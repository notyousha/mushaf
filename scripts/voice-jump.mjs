// The ruler in the picker, the bar that slides, the search and the recording pill, driven as a finger drives them and measured
// (.github/workflows/voice-jump.yml). Serves the built app; the microphone hears a real recitation.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { settled } from './lib/settled.mjs'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
if (process.env.SERVE) await new Promise(() => {})
mkdirSync('see', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${process.cwd()}/voice.wav`] })
let bad = 0
const say = (good, ...x) => (good || bad++, console.log(good ? 'ok  ' : 'FAIL', ...x))
async function open(name, width, height, hash, prefs = {}, scheme = 'light') {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: true, permissions: ['microphone'] })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, name, String(e).slice(0, 300)))
  page.on('console', (m) => /webgl|shader|GL_/i.test(m.text()) && m.type() === 'error' && say(false, name, m.text().slice(0, 300)))
  await page.goto('http://localhost:4173' + BASE)
  await page.evaluate((o) => Object.entries(o).forEach(([k, v]) => localStorage.setItem('mushaf-preview:' + k, v)), prefs)
  await page.goto('http://localhost:4173' + BASE + '#/2' + hash)
  await page.reload()
  await page.locator('.rd-where').waitFor({ timeout: 30000 })
  await wait(4000)
  return { page, shot: (what) => page.screenshot({ path: `see/${name}-${what}.png` }), done: () => ctx.close() }
}
const at = (page) => page.evaluate(() => Number(location.hash.split('/').pop()))
const shown = (page) => page.evaluate(() => Number(document.querySelector('.rd-open').textContent.match(/\d+/)[0]))
const middle = async (page, q) => {
  const b = await page.locator(q).first().boundingBox()
  return [b.x + b.width / 2, b.y + b.height / 2, b]
}

async function jump() {
  const { page, shot, done } = await open('phone', 393, 852, '/mushaf/247')
  await shot('reader')
  await page.locator('.rd-where').click()
  await wait(2500)
  await shot('picker')
  const thumbs = await page.evaluate(() => { const o = document.querySelector('.rd-row-pages .on'); return [!!o.querySelector('.qf:not(.qf-loading, .qf-measure)'), getComputedStyle(o.querySelector('.rd-thumb')).display] })
  say(thumbs[0] && thumbs[1] === 'none', 'the page in the middle is the sharp one', thumbs)
  const [, y, b] = await middle(page, '.rd-ruler')
  const t = Date.now()
  await page.mouse.move(b.x + 200, y)
  await page.mouse.down()
  for (let x = 200; x >= 90; x -= 10) await page.mouse.move(b.x + x, y)
  await wait(700)
  await shot('ruler-open')
  const held = await page.locator('.rd-pick h2').textContent()
  const was = await page.evaluate(() => Number(document.querySelector('.rd-ruler').getAttribute('aria-valuenow')))
  await page.mouse.move(b.x + 90 + 72, y, { steps: 9 })
  await wait(300)
  const now = await page.evaluate(() => Number(document.querySelector('.rd-ruler').getAttribute('aria-valuenow')))
  say(was - now === 3, 'opened up, 72 px are three surahs', held, was, now)
  await page.mouse.up()
  await wait(500)
  say((await page.evaluate(() => Number(document.querySelector('.rd-ruler').getAttribute('aria-valuenow')))) === now, 'let go, it stays there')
  const p = await shown(page)
  await page.locator('.rd-by button').nth(2).click()
  await wait(900)
  say((await shown(page)) === p, 'the place is kept from surahs to pages', p, await shown(page))
  await shot('pages')
  await page.locator('.rd-by button').nth(1).click()
  await wait(600)
  say((await page.evaluate(() => Number(document.querySelector('.rd-ruler').getAttribute('aria-valuenow')))) === now, 'and back to the same surah')
  await page.locator('.rd-open').click()
  await wait(2500)
  say((await at(page)) === p, 'the button opens the page it names', p, await at(page), `${Date.now() - t} ms in all`)
  await shot('opened')
  await page.locator('.rd-back button').click()
  await wait(2000)
  say((await at(page)) === 247, 'the way back', await at(page))
  // Slid and let go before the ruler was there, as on a slow phone: the slide is not lost.
  const before = await at(page)
  await page.evaluate(() => {
    for (const [phase, dx] of [['down', -12], ['move', -70], ['up', -70]]) document.querySelector('.rd-where').dispatchEvent(new CustomEvent('rd-slide', { detail: { dx, phase } }))
  })
  await wait(2200)
  say((await at(page)) !== before && !(await page.locator('.rd-pick').count()), 'a slide quicker than the ruler still lands', before, await at(page))
  // Pressed, slid and let go.
  const [x, top] = await middle(page, '.rd-where')
  for (const [by, rest] of [[-60, 0], [-90, 150], [70, 500]]) {
    const from = await at(page)
    await page.mouse.move(x, top)
    await page.mouse.down()
    await page.mouse.move(x + by, top, { steps: 8 })
    await wait(rest + 250)
    const said = await shown(page)
    await page.mouse.up()
    await wait(2200)
    say((await at(page)) === said && said !== from && !(await page.locator('.rd-pick').count()), 'slid', by, 'px: the page named is the page opened', said, await at(page))
  }
  // The search.
  for (const [typed, want] of [['18:10', 294], ['kahf', 293], ['juz 30', 582], ['page 312', 312], ['٣٦', 440]]) {
    await page.locator('.rd-where').click()
    await wait(700)
    await page.locator('.rd-pick-head button').nth(1).click()
    await wait(900)
    await page.locator('.gt-head input').fill(typed)
    await wait(400)
    if (typed === '18:10' || typed === 'kahf') await shot(`search-${typed.replace(':', '-')}`)
    await page.keyboard.press('Enter')
    await wait(2200)
    say((await at(page)) === want, 'search', typed, want, await at(page))
  }
  await done()
}

async function sizes() {
  for (const [name, w, h, prefs, scheme] of [
    ['small', 320, 568], ['se', 375, 667], ['max', 440, 956], ['tablet', 820, 1180], ['side', 852, 393],
    ['dark', 393, 852, { 'v2-theme': 'dark' }, 'dark'], ['arabic', 393, 852, { 'v2-lang': 'ar' }],
  ]) {
    const { page, shot, done } = await open(name, w, h, '/mushaf/247', prefs, scheme)
    await shot('reader')
    await page.locator('.rd-where').click()
    await wait(2200)
    await shot('picker')
    const fit = await page.evaluate(() => {
      const r = (q) => document.querySelector(q)?.getBoundingClientRect()
      const [pill, leaf, by, go, bar] = ['.rd-pill', '.rd-row-pages .on .rd-leaf', '.rd-by', '.rd-open', '.rd-bar'].map(r)
      const foot = go?.height ? go : by
      return { leaf: Math.round(leaf.width), over: Math.round(leaf.top - pill.bottom), under: Math.round(bar.top - foot.bottom), wide: document.documentElement.scrollWidth - innerWidth, mid: Math.round(leaf.left + leaf.width / 2 - innerWidth / 2) }
    })
    say(fit.wide <= 0 && fit.under >= 0 && (name === 'side' || fit.over >= 0) && (name === 'side' || Math.abs(fit.mid) <= 2), name, 'everything fits', JSON.stringify(fit))
    await done()
  }
}

async function card() {
  for (const [name, w, h, prefs, scheme] of [['phone', 393, 852], ['small', 320, 568], ['se', 375, 667], ['dark', 393, 852, { 'v2-theme': 'dark' }, 'dark'], ['arabic', 393, 852, { 'v2-lang': 'ar' }]]) {
    const { page, shot, done } = await open(`card-${name}`, w, h, '/mushaf/247', prefs, scheme)
    await page.locator('.rd-tools button').last().click()
    const tops = []
    for (const [n, tab] of ['reading', 'translation', 'words'].entries()) {
      await page.locator('.rc-top [role=tab]').nth(n).click()
      await wait(2500)
      await shot(tab)
      tops.push(await page.evaluate(() => Math.round(document.querySelector('.rc-top [role=tab]').getBoundingClientRect().top)))
      const fit = await page.evaluate(() => { const c = document.querySelector('.rd-card2').getBoundingClientRect(); return [Math.round(c.top), document.documentElement.scrollWidth - innerWidth, document.querySelectorAll('.rc-pane[data-on] .rc-row').length] })
      const room = await page.evaluate(() => { const c = document.querySelector('.rd-card2'); return c.scrollHeight - c.clientHeight })
      say(room <= 0, name, tab, 'nothing to scroll', room)
      // Scrolled to its end, the last row clears the tabs, and the tabs stand as far from the card's edge as the rows do.
      const end = await page.evaluate(() => {
        const c = document.querySelector('.rd-card2')
        c.scrollTop = 1e4
        const r = (q) => [...document.querySelectorAll(q)].pop().getBoundingClientRect()
        const gap = [Math.round(r('.rc-top').top + 8 - r('.rc-pane[data-on] .rc-list').bottom), Math.round(c.getBoundingClientRect().bottom - r('.rc-top .rc-seg').bottom)]
        c.scrollTop = 0
        return gap
      })
      say(end[0] >= 8 && Math.abs(end[1] - 16) <= 2, name, tab, 'the tabs cover nothing', end)
      say(fit[0] >= 0 && fit[1] <= 0 && fit[2] === [5, 5, 4][n], name, tab, 'its own rows, inside the screen', fit)
    }
    say(new Set(tops).size === 1, name, 'the tabs stay under the finger', tops)
    const rows = () => page.locator('.rc-pane[data-on] .rc-row, .rc-page.in .rc-row')
    await rows().last().click()
    for (const [n, what] of [[null, 'more'], [0, 'colours'], [1, 'screen']]) {
      if (n !== null) await rows().nth(n).click()
      await wait(700)
      await shot(what)
      const room = await page.evaluate(() => { const c = document.querySelector('.rd-card2'); return c.scrollHeight - c.clientHeight })
      say(room <= 0, name, what, 'nothing to scroll', room)
      if (n !== null) await page.locator('.rc-head button').first().click()
      await wait(500)
    }
    await done()
  }
}

async function voice() {
  for (const scheme of ['light', 'dark']) {
    const { page, shot, done } = await open(`voice-${scheme}`, 393, 852, '/recite/50', { 'v2-theme': scheme }, scheme)
    const pill = page.locator('.rd-bar .listen-pill')
    say((await pill.getAttribute('data-lit')) !== null, scheme, 'the light is drawn')
    // The first tap says what has to be fetched, the second fetches it, the third listens.
    await pill.click()
    await wait(1500)
    await pill.click()
    await page.waitForFunction(() => document.querySelector('.listen-pill:not([aria-busy])') && !/%|ready…/.test(document.querySelector('.rd-toast')?.textContent ?? ''), null, { timeout: 180000 })
    if ((await pill.getAttribute('aria-pressed')) !== 'true') await pill.click()
    const heard = await page.waitForFunction(() => Number(document.querySelector('.listen-pill canvas')?.style.getPropertyValue('--lvl')) > 0.3, null, { timeout: 90000 }).catch(() => null)
    if (!heard) console.log('pill', await pill.evaluate((e) => e.outerHTML.slice(0, 400)), await page.locator('.rd-toast').allTextContents())
    say(heard, scheme, 'the voice reaches the pill')
    const seen = []
    for (let i = 0; i < 120; i++) {
      seen.push(await page.evaluate(() => ['--lvl', '--air'].map((k) => Number(document.querySelector('.listen-pill canvas').style.getPropertyValue(k)))))
      if (i % 24 === 0) await shot(`listening-${i / 24}`)
      await wait(120)
    }
    const span = (k) => [Math.min(...seen.map((s) => s[k])), Math.max(...seen.map((s) => s[k]))]
    say(span(0)[1] - span(0)[0] > 0.15 && span(1)[1] - span(1)[0] > 0.2, scheme, 'voice and breath both change', span(0), span(1))
    for (const silk of ['emerald', 'gold', 'rose', 'night', 'mauiza']) {
      await page.evaluate((s) => (document.documentElement.dataset.silk = s), silk)
      await wait(500)
      await shot(`colour-${silk}`)
    }
    const size = await pill.evaluate((e) => [e.offsetWidth, e.offsetHeight, Math.round(e.getBoundingClientRect().left + e.offsetWidth / 2)])
    say(size[0] === 140 && size[1] === 48 && Math.abs(size[2] - 196) <= 2, scheme, 'its own size, in the middle', size)
    await pill.click()
    await wait(1500)
    await shot('stopped')
    say((await pill.getAttribute('aria-pressed')) === 'false', scheme, 'tapped again it stops')
    await done()
  }
}

/** The welcome's first surah, Al-Ikhlas really recited into it: the way on is there once it was heard, stopped by hand or finished. */
async function welcome() {
  for (const [name, width, height, byHand] of [['small', 375, 667, true], ['phone', 393, 852, false]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, permissions: ['microphone'] })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => say(false, name, String(e).slice(0, 300)))
    await page.goto('http://localhost:4173' + BASE)
    const tap = (what) => page.getByRole('button', { name: what, exact: true }).first().click({ timeout: 30000 })
    for (const what of ['Get started', 'Continue', 'Continue', 'Read the Quran', 'Continue']) await tap(what), await wait(1200)
    const pill = page.locator('.listen-pill')
    await pill.waitFor({ timeout: 30000 })
    const on = page.locator('.hi-go')
    const skip = page.getByRole('button', { name: 'Skip for now' })
    say((await skip.count()) === 1 && (await on.count()) === 0, name, 'nothing recited yet: only Skip')
    for (let i = 0; i < 90 && (await pill.getAttribute('aria-pressed')) !== 'true'; i++) {
      if ((await pill.getAttribute('aria-busy')) !== 'true') await pill.click()
      await wait(1000)
    }
    await on.waitFor({ timeout: 90000 }).catch(() => {})
    say((await on.count()) === 1 && (await skip.count()) === 0, name, 'words were heard: Continue stands in the place of Skip')
    await page.screenshot({ path: `see/welcome-${name}-heard.png` })
    if (byHand) {
      await pill.click().catch(() => {})
      await wait(2500)
      say((await on.count()) === 1, name, 'stopped by hand, Continue is still there')
    } else {
      const whole = page.getByText('You have recited your first surah')
      await whole.waitFor({ timeout: 120000 }).catch(() => {})
      say((await whole.count()) === 1, name, 'the whole surah was heard')
      await wait(600)
    }
    await page.screenshot({ path: `see/welcome-${name}-after.png` })
    await on.click({ timeout: 10000 })
    await page.getByText('Travel through decades').waitFor({ timeout: 15000 }).catch(() => {})
    say(await page.getByText('Travel through decades').count(), name, 'it leads on')
    await ctx.close()
  }
}

/** Pages turned on a slow phone, on a slow network: none may stand part of the way once the finger has gone (owner, 2 January 2027). */
async function turn() {
  for (const script of ['indopak16', 'indopak', 'kfgqpc']) {
    const { page, shot, done } = await open(`turn-${script}`, 393, 852, '/mushaf/291', { 'v2-script': script })
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 430 }] })
    await page.evaluate(() => {
      window.seen = []
      const f = (t) => {
        const el = document.querySelector('.rd-page')
        const q = el?.querySelector(':scope > .qf:not(.pg-side, .pg-held)')
        window.seen.push([t, q ? Math.round(parseFloat(getComputedStyle(q).translate) || 0) : null, !!window.down, !!el?.hasAttribute('data-turning'), q?.dataset.n ?? 'none'])
        requestAnimationFrame(f)
      }
      requestAnimationFrame(f)
      addEventListener('touchstart', () => (window.down = true), true)
      addEventListener('touchend', () => (window.down = false), true)
    })
    for (const [rate, slow, gap] of [[1, 0, 700], [6, 0, 900], [6, 0, 120], [6, 1500, 300]]) {
      if (slow) await page.route(/quran\.com|qurancdn/, async (r) => (await wait(slow), r.continue().catch(() => {})))
      await cdp.send('Emulation.setCPUThrottlingRate', { rate })
      await page.evaluate(() => (window.seen = []))
      for (const way of [1, 1, 1, -1, 1, 1, -1, -1]) {
        const x = 196 - way * 80
        await touch('touchStart', x)
        for (let k = 1; k <= 8; k++) await touch('touchMove', x + way * k * 20)
        await touch('touchEnd')
        await wait(gap)
      }
      await wait(1500)
      await shot(`${rate}-${slow}-${gap}`)
      const r = await page.evaluate(() => {
        let [stuck, run, slowest] = [0, 0, 0]
        for (let i = 1; i < window.seen.length; i++) {
          const [a, b] = [window.seen[i - 1], window.seen[i]]
          slowest = Math.max(slowest, b[0] - a[0])
          run = b[1] && b[1] === a[1] && !b[2] ? run + b[0] - a[0] : 0
          stuck = Math.max(stuck, run)
        }
        const e = window.seen.at(-1)
        return { stuck: Math.round(stuck), slowest: Math.round(slowest), rests: e[1], turning: e[3], page: e[4] }
      })
      say(r.stuck < 900 && !r.rests && !r.turning, script, `slowed ${rate}x, network ${slow} ms, ${gap} ms apart`, JSON.stringify(r))
    }
    await done()
  }
}

/** Juz, surah, page: the switch answers at once on a phone five times slower, and the row stands where it stood. */
async function swap() {
  const { page, shot, done } = await open('swap', 393, 852, '/mushaf/291')
  await page.locator('.rd-where').click()
  await wait(2500)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 5 })
  for (const [n, what] of [[2, 'page'], [1, 'surah'], [0, 'juz'], [2, 'page'], [1, 'surah']]) {
    const ms = await page.evaluate((n) => new Promise((done) => {
      const t = performance.now()
      document.querySelectorAll('.rd-by [role=tab]')[n].click()
      requestAnimationFrame(() => setTimeout(() => done(Math.round(performance.now() - t)), 0))
    }), n)
    await wait(1500)
    const r = await page.evaluate(() => {
      const [row, on] = ['.rd-row-pages', '.rd-row-pages .on'].map((q) => document.querySelector(q).getBoundingClientRect())
      return { built: document.querySelectorAll('.rd-row-pages > button').length, off: Math.round(on.left + on.width / 2 - row.left - row.width / 2) }
    })
    say(ms < 250 && Math.abs(r.off) <= 2, 'to', what, ms, 'ms', JSON.stringify(r))
    await shot(what)
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  // The whole book in the ruler: wherever it is touched, the row stands there and stays.
  await page.locator('.rd-by [role=tab]').nth(2).click()
  await wait(1200)
  const [, y, b] = await middle(page, '.rd-ruler')
  for (const f of [0.1, 0.9, 0.45]) {
    await page.mouse.click(b.x + b.width * f, y)
    await wait(900)
    const r = await page.evaluate(() => {
      const [row, on] = ['.rd-row-pages', '.rd-row-pages .on'].map((q) => document.querySelector(q).getBoundingClientRect())
      return [Number(document.querySelector('.rd-ruler').getAttribute('aria-valuenow')), Number(document.querySelector('.rd-row-pages .on b').textContent), Math.round(on.left + on.width / 2 - row.left - row.width / 2)]
    })
    const want = Math.round((1 - (b.width * f - 24) / (b.width - 48)) * 604)
    say(Math.abs(r[1] - want) <= 3 && Math.abs(r[2]) <= 2, 'the ruler touched at', f, 'wanted', want, JSON.stringify(r))
  }
  await shot('ruler')
  await done()
}

await { jump, sizes, card, voice, welcome, turn, swap }[process.env.PART]()
await browser.close()
server.close()
console.log(bad ? `${bad} FAILED` : 'ALL OK')
process.exit(bad ? 1 : 0)
