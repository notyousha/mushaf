// Do an ayah's words run from the right, in every way of reading, in both languages, in Chrome's engine and Safari's?
// On 24 December the Arabic menus' own rule for text turned the Large ayahs round: every word right, their order reversed.
import { settled } from './lib/settled.mjs'
import { chromium, devices, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const at = 'http://localhost:4174/mushaf-preview/'
const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
mkdirSync('shots', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)

/** Neighbouring words of one ayah on one line, and those whose second word is not to the left of the first. */
const order = (page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-k]')].filter((e) => /^\d+:\d+:\d+$/.test(e.dataset.k) && e.getBoundingClientRect().width > 0)
    let pairs = 0
    const wrong = []
    for (let i = 1; i < all.length; i++) {
      const [s, a, w] = all[i - 1].dataset.k.split(':').map(Number)
      if (all[i].dataset.k !== `${s}:${a}:${w + 1}`) continue
      const p = all[i - 1].getBoundingClientRect()
      const q = all[i].getBoundingClientRect()
      if (Math.abs(p.top + p.height / 2 - q.top - q.height / 2) > Math.min(p.height, q.height) * 0.4) continue
      pairs++
      if (q.left + q.width / 2 >= p.left + p.width / 2) wrong.push(all[i].dataset.k)
    }
    return { pairs, wrong: wrong.length, first: wrong[0] ?? '' }
  })

let bad = 0
const say = async (page, what) => {
  let r = { pairs: 0 }
  for (let k = 0; k < 30 && r.pairs < 3; k++) {
    await wait(500)
    r = await order(page)
  }
  const ok = r.pairs >= 3 && !r.wrong
  if (!ok) {
    bad++
    await page.screenshot({ path: `shots/${what.replace(/\W+/g, '-')}.png` })
  }
  console.log(ok ? 'ok   ' : 'WRONG', what, `${r.pairs} pairs of words, ${r.wrong ?? 0} turned round ${r.first ?? ''}`)
}
const run = async (name, engine) => {
  const browser = await engine.launch()
  await Promise.all(
    ['en', 'ar'].map(async (lang) => {
      for (const view of ['page', 'verses', 'translation', 'words']) {
        const ctx = await browser.newContext({ storageState: settled, ...devices['iPhone 14'], serviceWorkers: 'block' })
        const page = await ctx.newPage()
        await page.goto(at)
        await page.evaluate(([l, v]) => {
          localStorage.setItem('mushaf-preview:v2-lang', l)
          localStorage.setItem('mushaf-preview:v2-reader', JSON.stringify({ view: v }))
        }, [lang, view])
        for (const where of view === 'verses' ? ['mushaf/50', 'recite/50', 'mushaf/604'] : ['mushaf/50']) {
          await page.goto(`${at}#/2/${where}`)
          await page.reload()
          await say(page, `${name} ${lang} ${view} ${where}`)
        }
        if (view === 'verses') {
          await page.goto(`${at}#/2/settings`)
          await page.locator('button.st-go').filter({ hasText: /welcome|الترحيب/ }).click()
          for (let i = 0; i < 4; i++) await page.locator('.hi-go').click()
          await say(page, `${name} ${lang} welcome`)
          await page.goto(`${at}#/2/challenge`)
          await page.reload()
          await page.locator('.rd-main').first().click({ timeout: 8000 }).catch(() => console.log('exam: no start button'))
          await say(page, `${name} ${lang} exam`)
        }
        await ctx.close()
      }
    }),
  )
  await browser.close()
}
const engines = { chromium, webkit }
const only = process.argv[2]
for (const [name, engine] of Object.entries(engines)) if (!only || only === name) await run(name, engine)
process.kill(-server.pid)
process.exit(bad ? 1 : 0)
