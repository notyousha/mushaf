// Is a King Fahd page as wide as its frame after switching between Read, Recite, Hifz and Exam? In Safari's engine the
// page font can drop out for a moment on a switch, and a page measured then is drawn narrow with its words cut off.
// `node scripts/fit.mjs [address]`: dist/ by default, or a build already online.
import { devices, webkit } from 'playwright'
import { spawn } from 'node:child_process'

const at = process.argv[2] ?? 'http://localhost:4174/mushaf-preview/'
const server = process.argv[2] ? null : spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
if (server) await wait(4000)
const browser = await webkit.launch()
const page = await (await browser.newContext({ ...devices['iPhone 14'], serviceWorkers: 'block' })).newPage()
/** The page's worst line: how far its words' printed width is from the row they sit in (1 is right). */
const worst = () =>
  page.evaluate(() => {
    const box = document.querySelector('.qf')
    const rows = [...document.querySelectorAll('.qf-line[data-row]')]
    if (!box || !rows.length || box.classList.contains('qf-measure')) return null
    return Math.max(...rows.map((l) => [...l.querySelectorAll('.qf-w')].reduce((s, w) => s + w.offsetWidth, 0) / l.clientWidth))
  })
let bad = 0
let seen = 0
const look = async (what) => {
  await page.waitForSelector('.qf-line[data-row]', { timeout: 20000 }).catch(() => {})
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
    for (const to of ['Recite', 'Hifz', 'Exam', 'Hifz', 'Read', 'Hifz']) {
      await page.locator(`a:has-text("${to}"), button:has-text("${to}")`).first().click({ timeout: 5000 }).catch((e) => console.log(to, String(e).split('\n')[0]))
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
await browser.close()
if (server) process.kill(-server.pid)
console.log(`${seen} pages looked at, ${bad} wrong`)
process.exit(bad || !seen ? 1 : 0)
