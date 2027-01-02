// Breaks the app on purpose, as life does (.github/workflows/breakit.yml), and checks that it says so, keeps what was
// done and goes on: internet lost in mid-surah, a server failing, storage full, the microphone refused, closed while saving.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('breakit', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const URL0 = 'http://localhost:4173' + BASE
const AUDIO = /archive\.org|quranicaudio\.com|mp3quran\.net|workers\.dev|islamhouse/

let bad = 0
const is = (ok, what) => {
  console.log(`BREAK ${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) bad++
}
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream'] })
async function open(opts = {}) {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 402, height: 874 }, hasTouch: true, serviceWorkers: 'allow', ...opts })
  const page = await start(ctx)
  return { ctx, page }
}
async function start(ctx, hash = '#/2') {
  const page = await ctx.newPage()
  page.errs = []
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => page.errs.push(String(e).split('\n')[0].slice(0, 200)))
  // What the recitation's own element goes through: it is not in the document, so it is caught as it is made.
  await page.addInitScript(() => {
    const A = window.Audio, log = (window.heard = [])
    window.Audio = function (...a) {
      const e = new A(...a)
      for (const k of ['loadstart', 'loadedmetadata', 'seeking', 'seeked', 'waiting', 'stalled', 'playing', 'pause', 'error', 'ended'])
        e.addEventListener(k, () => { window.audio = e; log.push(`${k}@${Math.round(e.currentTime)}`) })
      return e
    }
    window.Audio.prototype = A.prototype
  })
  await page.goto(URL0 + hash)
  await wait(3500)
  return page
}
const go = async (page, hash, ms = 2000) => {
  await page.evaluate((h) => (location.hash = h), hash)
  await wait(ms)
}
const text = (page) => page.evaluate(() => document.body.innerText)
const whole = async (page, what) => {
  const t = await text(page)
  is(t.trim().length > 20 && !/went wrong|Something broke/i.test(t), `${what}: the screen is still there`)
  is(page.errs.length === 0, `${what}: nothing thrown ${page.errs.join(' | ')}`)
}
const shot = (page, n) => page.screenshot({ path: `breakit/${n}.png` })
/** Plays from the archive and opens the full player. */
async function play(page) {
  await go(page, '#/2/ramadan/makkah/1440')
  await page.locator('.fd-go').first().click()
  await go(page, '#/2/player', 6000)
}

const CASES = {
  async offline() {
    const { ctx, page } = await open()
    await play(page)
    const label = () => page.locator('.pl-play').getAttribute('aria-label')
    is((await label()) === 'Pause', 'plays')
    // Past the opening surah, which is short enough to have come whole: Al-Baqarah.
    await page.locator('.pl-surah[aria-label^="Next"]').first().click()
    await wait(6000)
    await page.getByRole('button', { name: 'Next ayah' }).click({ timeout: 4000 }).catch(() => {})
    await wait(1500)
    await ctx.setOffline(true)
    // Past what was fetched already.
    await page.evaluate(() => { const b = document.querySelector('input[type=range]'); if (b) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(b, String(Number(b.max) * 0.7)); b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })) } })
    for (const s of [1, 14]) {
      await wait(s * 1000)
      console.log('BREAK note', JSON.stringify(await page.evaluate(() => {
        const e = window.audio, spans = (r) => Array.from({ length: r.length }, (_, i) => `${Math.round(r.start(i))}-${Math.round(r.end(i))}`).join()
        return e && { at: Math.round(e.currentTime), can: spans(e.seekable), has: spans(e.buffered), ready: e.readyState, paused: e.paused, error: e.error?.message, host: new URL(e.src).host, slider: document.querySelector('input[type=range]')?.value, heard: window.heard.slice(-22).join(' ') }
      })))
    }
    await shot(page, 'offline-player')
    // The skip holds; and past what had come already, the player says so. (A quick host may have sent the place skipped to.)
    const at = await page.evaluate(() => window.audio.currentTime)
    is(at > 3000, `internet lost in mid-surah: the skip holds (${Math.round(at)} s)`)
    const sounds = await page.evaluate(() => window.audio.readyState > 2)
    is(sounds || await page.locator('.pl-error').count() > 0, `internet lost in mid-surah: the player says so ("${await page.locator('.pl-error').first().innerText().catch(() => '')}")`)
    await go(page, '#/2')
    await go(page, '#/2/settings')
    await go(page, '#/2/library/makkah')
    await whole(page, 'offline, going round')
    await ctx.setOffline(false)
    await go(page, '#/2/player', 1000)
    if ((await label()) !== 'Pause') await page.locator('.pl-play').click()
    await wait(8000)
    is((await label()) === 'Pause' && (await page.locator('.pl-error').count()) === 0, 'back online: play goes on')
    await shot(page, 'offline-back')
    await ctx.close()
  },
  async server() {
    const { ctx, page } = await open()
    await ctx.route(AUDIO, (r) => r.fulfill({ status: 503, body: 'busy' }))
    await play(page)
    await wait(12000)
    await shot(page, 'server')
    is(await page.locator('.pl-error').count() > 0, `the host failing: said ("${await page.locator('.pl-error').first().innerText().catch(() => '')}")`)
    await whole(page, 'the host failing')
    await ctx.unroute(AUDIO)
    await page.locator('.pl-play').click()
    await wait(8000)
    is((await page.locator('.pl-play').getAttribute('aria-label')) === 'Pause', 'the host back: play works')
    await ctx.close()
  },
  async full() {
    const { ctx, page } = await open()
    // Every last character of the small storage, and almost none of the large.
    await page.evaluate(() => { for (let n = 1 << 20; n >= 1; n >>= 1) try { for (;;) localStorage.setItem('fill' + Math.random(), 'x'.repeat(n)) } catch {} })
    const cdp = await ctx.newCDPSession(page)
    const { usage } = await cdp.send('Storage.getUsageAndQuota', { origin: new URL(URL0).origin })
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(URL0).origin, quotaSize: Math.ceil(usage) + 300_000 })
    for (const h of ['#/2/mushaf/50', '#/2/recite/50', '#/2/hifz/50', '#/2/settings', '#/2/me', '#/2/search']) await go(page, h, 1200)
    await whole(page, 'storage full, every screen')
    await play(page)
    is((await page.locator('.pl-play').getAttribute('aria-label')) === 'Pause', 'storage full: still plays')
    await page.locator('.pl-save button').click()
    await wait(15000)
    await shot(page, 'full-save')
    const l = await page.locator('.pl-save button').getAttribute('aria-label')
    // Said to be saved: then all of it is there. (A browser may give a little more room than it was told to.)
    const kept = await page.evaluate(async () => {
      for (const { name } of await indexedDB.databases()) {
        const db = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result) })
        for (const s of db.objectStoreNames) {
          const all = await new Promise((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result) })
          for (const v of all) for (const x of [v, ...Object.values(v ?? {})]) if (x instanceof Blob || x instanceof ArrayBuffer) return x.size ?? x.byteLength
        }
        db.close()
      }
      return 0
    })
    is(/^saved/i.test(l ?? '') ? kept > 100_000 : /space|could not/i.test(l ?? ''), `storage full: saving tells the truth ("${l}", ${kept} bytes kept)`)
    await whole(page, 'storage full, saving')
    await ctx.close()
  },
  async microphone() {
    // Never granted: a headless browser refuses at once.
    const { ctx, page } = await open({ permissions: [] })
    await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')) })
    await go(page, '#/2/recite/50', 3000)
    const mic = page.locator('.rd-recite')
    // The first tap may fetch the model (25 MB); the next opens the microphone.
    for (let i = 0; i < 6; i++) {
      await mic.click().catch(() => {})
      await wait(8000)
      if (/Microphone access is off/.test(await text(page))) break
    }
    await shot(page, 'microphone')
    is(/Microphone access is off/.test(await text(page)), 'the microphone refused: said, with what to do')
    await go(page, '#/2/mushaf/51')
    await whole(page, 'the microphone refused, reading on')
    await ctx.close()
  },
  async closed() {
    const { ctx, page } = await open()
    await play(page)
    await page.locator('.pl-save button').click()
    await wait(2500)
    is(/Saving|Saved/.test((await page.locator('.pl-save button').getAttribute('aria-label')) ?? ''), 'saving has begun')
    await page.close({ runBeforeUnload: false })
    const again = await start(ctx, '#/2/settings/offline')
    await again.locator('text=/Downloads/').first().scrollIntoViewIfNeeded().catch(() => {})
    await wait(20000)
    await shot(again, 'closed-again')
    const t = await text(again)
    is(/\d+ MB|Saving|surah/i.test(t), 'closed in mid-download: it is there again')
    await whole(again, 'closed in mid-download')
    await ctx.close()
  },
  async hurried() {
    const { ctx, page } = await open()
    for (let i = 0; i < 40; i++) {
      await page.evaluate((h) => (location.hash = h), ['#/2', '#/2/library/makkah', '#/2/mushaf/50', '#/2/recite/50', '#/2/me'][i % 5])
      await wait(90)
    }
    await wait(1500)
    await whole(page, 'forty tab changes in four seconds')
    await play(page)
    for (let i = 0; i < 21; i++) await page.locator('.pl-play').click({ delay: 5 })
    await wait(3000)
    const label = await page.locator('.pl-play').getAttribute('aria-label')
    is(label === 'Play', `play and pause 21 times: ends paused (${label})`)
    await whole(page, 'play and pause 21 times')
    // The player pulled a little springs back; pulled far, it closes. What plays next can be put in order.
    const pull = async (far) => {
      await page.mouse.move(200, 40)
      await page.mouse.down()
      for (let y = 40; y <= 40 + far; y += 20) await page.mouse.move(200, y)
      await wait(120)
      await page.mouse.up()
      await wait(900)
      return page.evaluate(() => location.hash)
    }
    await go(page, '#/2/ramadan/makkah/1440')
    await go(page, '#/2/player')
    is((await pull(60)).endsWith('/player'), 'pulled a little, the player stays')
    is(!(await pull(400)).endsWith('/player'), 'pulled down, the player closes')
    await go(page, '#/2/library/studio', 2500)
    await page.locator('.fl-words button').nth(1).click()
    await page.locator('a[href*="/person/"], a[href*="/reciter/"]').first().click()
    await wait(2000)
    await page.locator('.sh-surah, .sh-item button, button.sh-item').first().click()
    await go(page, '#/2/player', 3000)
    await page.locator('.pl-bar button[aria-label^="Surahs"]').click()
    await wait(800)
    for (const n of [0, 1]) await page.locator('.pl-asked .pl-q-next[aria-pressed=false]').nth(n + 2).click()
    const order = () => page.locator('.pl-asked .pl-q:has([aria-pressed=true]) b').allInnerTexts()
    const was = await order()
    await page.locator('.pl-asked [aria-label^="Move"]').nth(1).press('ArrowUp')
    await wait(900) // the two rows change places
    const now = await order()
    is(was.length === 2 && now[0] === was[1] && now[1] === was[0], `what plays next is put in order (${was} -> ${now})`)
    await shot(page, 'queue')
    for (const h of ['#/2/surah/999', '#/2/person/%', '#/2/reciter/nobody', '#/2/ramadan/makkah/1', '#/2/mushaf/9999', '#/2/nothing/at/all']) {
      await go(page, h, 900)
      await whole(page, `the address ${h}`)
    }
    await ctx.close()
  },
}
const only = process.env.BREAK
for (const [n, f] of Object.entries(CASES)) if (!only || only === n)
  // Lost internet fails now and then only: four times over.
  for (let i = n === 'offline' && only ? 4 : 1; i--; ) await f().catch((e) => is(false, `${n}: ${String(e).split('\n')[0]}`))
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
