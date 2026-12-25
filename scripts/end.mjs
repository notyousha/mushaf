// The end of a page of large ayahs, and of the long page with its translation: scrolled as far as it goes, the last line
// stands just above the bars (owner: "nothing there"). The live preview beside this build; shots/end-<which>-<view>-<page>.jpg.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const server = spawn('npx', ['vite', 'preview', '--port', '4178', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('shots', { recursive: true })
await wait(4000)
const browser = await chromium.launch()
let bad = 0
for (const [which, base] of [['live', 'https://notyousha.github.io/mushaf-preview/'], ['this', 'http://localhost:4178/mushaf-preview/']])
  for (const [n, size] of [[499, 26], [499, 40], [1, 26], [604, 26]]) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, colorScheme: 'dark' })
    await ctx.addInitScript(([all, size]) => {
      all.forEach(({ name, value }) => localStorage.setItem(name, value))
      const k = 'mushaf-preview:v2-reader'
      localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), view: 'verses', verseSize: size }))
    }, [(settled.origins ?? []).flatMap((o) => o.localStorage), size])
    const page = await ctx.newPage()
    await page.goto(`${base}#/2/mushaf/${n}`)
    await page.waitForSelector('.vs-ayah', { timeout: 40000 })
    await wait(2500)
    const r = await page.evaluate(async () => {
      const last = [...document.querySelectorAll('.vs-ayah')].at(-1)
      let box = last
      while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
      if (box) box.scrollTop = box.scrollHeight
      await new Promise((r) => setTimeout(r, 700))
      const foot = document.querySelector('.rd-tools').getBoundingClientRect()
      return { scrolls: !!box, gap: Math.round(foot.top - last.getBoundingClientRect().bottom) }
    })
    // Above the bar, and by no more than a line or two.
    const ok = !r.scrolls || (r.gap >= 0 && r.gap <= 90)
    if (which === 'this' && !ok) bad++
    console.log('END', which, n, size, ok ? 'ok' : 'FAIL', JSON.stringify(r))
    await page.screenshot({ path: `shots/end-${which}-${size}-${n}.jpg`, type: 'jpeg', quality: 60 })
    await ctx.close()
  }
await browser.close()
try { process.kill(-server.pid) } catch {}
process.exit(bad ? 1 : 0)
