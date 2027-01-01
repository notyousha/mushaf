// Live on Home in Google Chrome itself (Playwright's own has no AAC): the card is tapped, and the channel's sound must be
// decoded and go on, with no video or frame on the page. Usage: node scripts/live-sound.mjs <address of the app>
import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
let bad = 0
const say = (ok, ...x) => (console.log(ok ? 'ok  ' : 'FAIL', ...x), ok || bad++)
p.on('console', (m) => /Content Security/.test(m.text()) && say(false, m.text()))
await p.addInitScript(() => {
  const Made = window.Audio
  window.Audio = function (...x) {
    const a = new Made(...x)
    ;(window.__made ??= []).push(a)
    return a
  }
})
await p.goto(process.argv[2])
await p.waitForTimeout(4000)
const skip = p.locator('.hi button', { hasText: 'Skip' })
if (await skip.count()) (await skip.click(), await p.waitForTimeout(2500))
const at = () => p.evaluate(() => (window.__made ?? []).filter((a) => /akamaized/.test(a.src)).map((a) => [a.currentTime, a.webkitAudioDecodedByteCount, a.error?.message ?? ''])[0] ?? [0, 0, 'no channel asked for'])
for (const [i, place] of ['Makkah', 'Madinah'].entries()) {
  await p.locator('.nh-daily .nh-words button').nth(i).click()
  await p.waitForTimeout(1000)
  const card = p.locator('.nh-live > button').nth(i)
  await card.click()
  await p.waitForFunction((n) => document.querySelectorAll('.nh-live > button')[n].getAttribute('aria-busy') === 'false', i, { timeout: 20000 }).catch(() => {})
  const a = await at()
  await p.waitForTimeout(4000)
  const z = await at()
  say(z[0] - a[0] > 2 && z[1] > a[1], `${place}: ${(z[0] - a[0]).toFixed(1)} s of 4 heard, ${z[1] - a[1]} bytes of sound ${z[2]}`)
  say(!(await p.locator('iframe, video').count()), `${place}: nothing to watch on the page`)
  await p.screenshot({ path: `live-${place}.png` })
}
const row = p.locator('.nh-mosque').nth(1).locator('.nh-list button').first()
if (await row.count()) {
  await row.click()
  await p.waitForTimeout(5000)
  say((await row.getAttribute('aria-pressed')) === 'true' && !(await p.locator('.nh video').count()), 'a posted prayer is heard, without its picture')
  say((await at())[2] === 'no channel asked for', 'and Live has ended')
  await p.screenshot({ path: 'live-prayer.png' })
} else console.log('NOTE no posted prayers on Home')
await b.close()
process.exit(bad ? 1 : 0)
