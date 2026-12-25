// Does Home's switch stand still when iOS makes room for the playing bar, and clear of the play button's end of the screen?
// On 25 December it stood low at the opening of the app and moved up once the playing bar had come.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
mkdirSync('shots', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let bad = 0
const phones = { iphone: [393, 852, 59, 34], max: [440, 956, 62, 34], se: [375, 667, 20, 0] }
// One phone at a time by name, so three machines can share them.
for (const [phone, [width, height, top, foot]] of Object.entries(phones).filter(([k]) => !process.argv[2] || k === process.argv[2]))
  for (const [day, date] of [['friday', '2026-12-25T15:00:00Z'], ['thursday', '2026-12-24T15:00:00Z']]) {
    const ctx = await browser.newContext({ storageState: settled, viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, colorScheme: 'dark', serviceWorkers: 'block' })
    const page = await ctx.newPage()
    // The day moved, the clock still running.
    await page.clock.install({ time: new Date(date) })
    page.on('pageerror', (e) => console.log('error', phone, day, String(e).slice(0, 160)))
    const cdp = await ctx.newCDPSession(page)
    const room = (bottom) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom } })
    const stands = async (bottom) => {
      await room(bottom)
      await wait(400)
      return page.evaluate(() => ['.hs-toggle', '.hs-do'].map((s) => document.querySelector(s).getBoundingClientRect()).flatMap((r) => [Math.round(r.top), Math.round(r.bottom)]))
    }
    await room(foot)
    await page.goto('http://localhost:4174/mushaf-preview/#/2')
    await wait(2500)
    for (const place of ['makkah', 'madinah']) {
      await page.evaluate((p) => (location.hash = '#/2/haramain/' + p), place)
      if (!(await page.waitForSelector('.hs-toggle', { timeout: 15000 }).catch(() => null))) {
        bad++
        await page.screenshot({ path: `shots/${phone}-${day}-${place}-none.png` })
        console.log('WRONG', phone, day, place, 'no switch', await page.evaluate(() => location.hash + ' ' + document.body.innerText.slice(0, 80)))
        continue
      }
      await wait(5000)
      // The phone's own, with the tab bar, and with the playing bar over it.
      const lost = await page.evaluate(() => ['.hs-toggle', '.hs-do'].filter((q) => !document.querySelector(q)).join(' '))
      if (lost) {
        bad++
        await page.screenshot({ path: `shots/${phone}-${day}-${place}-lost.png` })
        console.log('WRONG switch', phone, day, place, 'lost', lost, await page.evaluate(() => location.hash + ' ' + document.body.innerText.slice(0, 200).replace(/\n+/g, ' / ')))
        continue
      }
      const at = [await stands(Math.max(foot, 34)), await stands(83), await stands(137)]
      await page.screenshot({ path: `shots/${phone}-${day}-${place}.png` })
      const old = await page.addStyleTag({ content: '.hs-stage { --home: env(safe-area-inset-bottom) !important }' })
      const was = [await stands(34), await stands(137)]
      await old.evaluate((e) => e.remove())
      const still = at.every((a) => a[0] === at[0][0])
      const fits = at[2][3] <= height - 83
      if (!still || !fits) bad++
      console.log(still && fits ? 'ok   ' : 'WRONG', phone, day, place, 'switch', at.map((a) => a[0]).join(' '), 'play ends', at[2][3], 'of', height, '| as it was', was.map((a) => a[0]).join(' to '))
    }
    // The reader is as tall as the window: nothing under it to pull the whole page up by, as there was in the app.
    for (const at of ['mushaf/50', 'recite/50']) {
      await page.evaluate((h) => (location.hash = '#/2/' + h), at)
      await page.waitForSelector('.rd')
      await page.evaluate(() => document.documentElement.classList.add('is-native'))
      await room(Math.max(foot, 34))
      await wait(1500)
      const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      if (over > 0) bad++
      console.log(over > 0 ? 'WRONG' : 'ok   ', phone, day, at, 'can be pulled up by', over)
      await page.evaluate(() => document.documentElement.classList.remove('is-native'))
    }
    // The largest translation, the settings that set it, and the tafsir: pictures to look at.
    if (day === 'friday') {
      await page.evaluate(() => localStorage.setItem('mushaf-preview:v2-reader', JSON.stringify({ v: 2, view: 'translation', meaningSize: 34 })))
      await page.goto('http://localhost:4174/mushaf-preview/?big#/2/mushaf/299')
      await page.waitForSelector('.vs-tr')
      await wait(1500)
      await page.screenshot({ path: `shots/${phone}-big.png` })
      await page.getByRole('button', { name: 'Reading settings' }).click()
      await wait(1200)
      await page.screenshot({ path: `shots/${phone}-big-card.png` })
      await page.keyboard.press('Escape')
      await wait(600)
      await page.locator('.vs-more').first().click()
      await wait(600)
      await page.getByText('Tafsir', { exact: true }).first().click()
      await wait(4000)
      await page.screenshot({ path: `shots/${phone}-big-tafsir.png` })
    }
    await ctx.close()
  }
await browser.close()
process.kill(-server.pid)
process.exit(bad ? 1 : 0)
