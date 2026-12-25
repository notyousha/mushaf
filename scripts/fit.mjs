// Is a King Fahd page as wide as its frame after switching between Read, Recite, Hifz and Exam? In Safari's engine the
// page font can drop out for a moment on a switch, and a page measured then is drawn narrow with its words cut off.
// `node scripts/fit.mjs [address]`: dist/ by default, or a build already online.
import { settled } from './lib/settled.mjs'
import { devices, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const at = process.argv[2] ?? 'http://localhost:4174/mushaf-preview/'
const server = process.argv[2] ? null : spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
mkdirSync('shots', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
if (server) await wait(4000)
const browser = await webkit.launch()
let page = await (await browser.newContext({ storageState: settled, ...devices['iPhone 14'], serviceWorkers: 'block' })).newPage()
/** The page's worst line: how far its words' printed width is from the row they sit in (1 is right). */
const worst = () =>
  page.evaluate(() => {
    const box = document.querySelector('.qf:not(.pg-side)')
    const rows = [...document.querySelectorAll('.qf:not(.pg-side) > .qf-line[data-row]')]
    if (!box || !rows.length || box.classList.contains('qf-measure')) return null
    return Math.max(...rows.map((l) => [...l.querySelectorAll('.qf-w')].reduce((s, w) => s + w.offsetWidth, 0) / l.clientWidth))
  })
let bad = 0
let seen = 0
const look = async (what) => {
  await page.waitForSelector('.qf:not(.pg-side) > .qf-line[data-row]', { timeout: 20000 }).catch(() => {})
  await wait(1200)
  const w = await worst()
  if (w !== null) seen++
  if (w > 1.03) {
    bad++
    await page.screenshot({ path: `shots/fit-${bad}.png` }).catch(() => {})
  }
  console.log(what, w?.toFixed(3) ?? 'no King Fahd page')
}
for (const n of [24, 516]) {
  await page.goto('about:blank')
  await page.goto(`${at}#/2/hifz/${n}`)
  await look(`${n} opened`)
  for (let i = 0; i < 4; i++)
    for (const to of ['Recite', 'Hifz', 'Exam', 'Hifz', 'Read', 'Recite', 'Hifz']) {
      await page.evaluate((h) => (location.hash = h), to === 'Exam' ? '#/2/challenge' : `#/2/${{ Read: 'mushaf', Recite: 'recite', Hifz: 'hifz' }[to]}/${n}`)
      if (to !== 'Exam') await look(`${n} round ${i + 1} ${to}`)
      else await wait(900)
    }
  // The font dropping out while the page is on screen.
  for (let i = 0; i < 5; i++) {
    await page.evaluate((i) => {
      const s = document.createElement('style')
      s.textContent = `@font-face{font-family:'late-${i}';src:url('late-${i}.woff2')}`
      document.head.append(s)
    }, i)
    await look(`${n} style sheet added ${i + 1}`)
  }
}
// The font said to be ready when it is not, and arriving two seconds later: what a dropped font looks like to the page.
const late = await browser.newContext({ storageState: settled, ...devices['iPhone 14'], serviceWorkers: 'block' })
await late.addInitScript(() => (document.fonts.load = () => Promise.resolve([1])))
await late.route(/\.woff2/, async (r) => (await wait(2000), r.continue()))
page = await late.newPage()
await page.goto(`${at}#/2/hifz/24`)
await page.waitForSelector('.qf:not(.pg-side) > .qf-line[data-row]', { timeout: 20000 }).catch(() => {})
await wait(3500)
await look('24 font arriving late')
await page.screenshot({ path: 'shots/fit-late.png' })
// The words' layout coming after the printed page: the loading lines stayed above it and pushed it off the screen.
const slow = await browser.newContext({ storageState: settled, ...devices['iPhone 14'], serviceWorkers: 'block' })
let heldBack = 0
await slow.route(/mushaf-layout[^/]*\.js/, async (r) => (heldBack++, await wait(6000), r.continue()))
page = await slow.newPage()
await page.goto(`${at}#/2/mushaf/50`)
await page.waitForSelector('.qf:not(.pg-side) > .qf-line[data-row]', { timeout: 20000 }).catch(() => {})
await wait(600)
seen++
const early = await page.evaluate(() => ({ lines: !!document.querySelector('.pg-skel'), top: document.querySelector('.qf:not(.pg-side)')?.getBoundingClientRect().top ?? 9999, tall: innerHeight }))
if (!heldBack || early.lines || early.top > early.tall / 3) (bad++, console.log('WRONG 50 page before its layout', heldBack, JSON.stringify(early)))
await browser.close()
if (server) process.kill(-server.pid)
console.log(`${seen} pages looked at, ${bad} wrong`)
process.exit(bad || !seen ? 1 : 0)
