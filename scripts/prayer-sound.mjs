// A mosque's card on Home in Google Chrome itself (Playwright's own has no AAC): tapped, its newest prayer must be decoded
// and go on, with no video or frame on the page, then pause. Usage: node scripts/prayer-sound.mjs <address of the app>
import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
let bad = 0
const say = (ok, ...x) => (console.log(ok ? 'ok  ' : 'FAIL', ...x), ok || bad++)
p.on('console', (m) => /Content Security/.test(m.text()) && say(false, m.text()))
await p.addInitScript(() => {
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    window.__last = this
    return play.call(this)
  }
})
await p.goto(process.argv[2])
await p.waitForTimeout(4000)
const skip = p.locator('.hi button', { hasText: 'Skip' })
if (await skip.count()) (await skip.click(), await p.waitForTimeout(2500))
const at = () => p.evaluate(() => ((a) => (a ? [a.currentTime, a.webkitAudioDecodedByteCount, new URL(a.src).host, a.paused] : [0, 0, 'nothing', true]))(window.__last))
for (const [i, place] of ['Makkah', 'Madinah'].entries()) {
  await p.locator('.nh-daily .nh-words button').nth(i).click()
  await p.waitForTimeout(1000)
  const card = p.locator('.nh-mosque').nth(i).locator('.nh-live > button')
  await p.evaluate(() => (window.__last = null))
  await card.click()
  await p.waitForFunction(() => window.__last?.currentTime > 0.5 && window.__last.currentTime < 5, null, { timeout: 15000 }).catch(() => {})
  const a = await at()
  await p.waitForTimeout(3000)
  const z = await at()
  say(z[0] - a[0] > 1.5 && z[1] > a[1], `${place}: ${await card.getAttribute('aria-label')}: ${(z[0] - a[0]).toFixed(1)} s of 3 heard, from ${z[2]}`)
  say((await card.getAttribute('aria-pressed')) === 'true' && !(await p.locator('iframe, .nh video').count()), `${place}: nothing to watch on the page`)
  await p.screenshot({ path: `prayer-${place}.png` })
  await card.click()
  await p.waitForTimeout(600)
  say((await at())[3], `${place}: a second tap pauses it`)
}
await b.close()
process.exit(bad ? 1 : 0)
