/**
 * The Presidency's daily prayers in a real browser: heard, seen, and heard again, on the day's page, the home screen, the
 * player and an imam's page. Pictures go to prayers-seen/.
 *
 *   node scripts/prayers.mjs list && npx vite --port 5177 &
 *   node scripts/prayers-see.mjs
 */
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright'

mkdirSync('prayers-seen', { recursive: true })
const AT = 'http://localhost:5177/mushaf/#/2'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, text) => {
  if (!ok) bad++
  console.log(`- ${ok ? 'ok' : 'FAILED'}: ${text}`)
}
const newest = JSON.parse(readFileSync(`list/${readdirSync('list').filter((f) => f.endsWith('.json')).sort().pop()}`, 'utf8'))
const day = Object.keys(newest).sort().pop()
// Chrome itself: Playwright's Chromium cannot play H.264.
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] })

for (const [lang, scheme] of [['en', 'light'], ['ar', 'dark']]) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, colorScheme: scheme, serviceWorkers: 'block' })
  await ctx.route('**/mushaf-preview/prayers/*', (r) => {
    const f = `list/${r.request().url().split('/').pop()}`
    return existsSync(f) ? r.fulfill({ path: f, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404 })
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, `${lang}: page error ${String(e).slice(0, 300)}`))
  await page.addInitScript((l) => {
    for (const [k, v] of Object.entries({ 'v2-welcome': '1', 'v2-lang': l })) localStorage.setItem('mushaf:' + k, v)
    // The player's own element is never in the page: kept as it plays.
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      window.heard = this
      return play.call(this)
    }
  }, lang)
  const shot = (name) => page.screenshot({ path: `prayers-seen/${lang}-${name}.png` })
  const at = (what) => page.evaluate((w) => (window[w] ? { src: window[w].currentSrc, t: window[w].currentTime, paused: window[w].paused, d: window[w].duration } : null), what)

  await page.goto(`${AT}/salah`)
  await page.locator('.sl-row').first().waitFor({ timeout: 60_000 })
  say((await page.locator('.sl-row').count()) === newest[day].length, `${lang}: ${newest[day].length} prayers on ${day}`)
  await wait(2500)
  say(await page.evaluate(() => [...document.querySelectorAll('.sl-row')].slice(0, 3).every((x) => x.querySelector('.hr-face img')?.naturalWidth > 0)), `${lang}: each imam's photograph`)
  await page.locator('.sl-row .sh-item').first().click()
  await wait(7000)
  let h = await at('heard')
  say(h && !h.paused && h.t > 1 && h.src.includes('haramain.prh.gov.sa'), `${lang}: heard, ${JSON.stringify(h)}`)
  await shot('1-listen')
  await page.goto(`${AT}/player`)
  await wait(4000)
  await shot('2-player')
  say(!/SURAH 0|undefined|NaN/i.test(await page.innerText('body')), `${lang}: the player names no surah`)
  await page.goto(`${AT}/salah`)
  await page.locator('.sl-row .hr-watch').first().click()
  await wait(6000)
  h = await at('heard')
  // It starts itself, with no call to play().
  await page.evaluate(() => (window.seen = document.querySelector('.sl-row video')))
  const v = await at('seen')
  say(v && !v.paused && v.t > 1, `${lang}: seen, ${JSON.stringify(v)}`)
  say(h?.paused, `${lang}: the sound makes way for the video`)
  await shot('3-watch')
  await page.locator('.sl-row .sh-item').first().click()
  await wait(4000)
  say(!(await at('heard')).paused && !(await page.locator('.sl-row video').count()), `${lang}: and the video for the sound`)
  await page.goto(`${AT}`)
  await wait(7000)
  await shot('4-home')
  await page.goto(`${AT}/imam/${newest[day].find((x) => x.im).im}`)
  await wait(4000)
  await shot('5-imam')
  await ctx.close()
}
await browser.close()
if (bad) process.exit(1)
