// The same check (offline.js) in Safari's engine and Chrome's, on the live link, with internet: node scripts/iphone/safari.mjs webkit|chromium
import { readFileSync } from 'node:fs'
import { chromium, webkit } from 'playwright'
const js = readFileSync(new URL('./offline.js', import.meta.url), 'utf8')
const kind = process.argv[2]
const browser = await { chromium, webkit }[kind].launch(kind === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {})
const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true })
const page = await ctx.newPage()
let end
await page.exposeFunction('__say', (m) => {
  const { kind: k, payload } = JSON.parse(m)
  if (k !== 'say') return
  console.log('SAY', payload)
  if (/ END$/.test(payload)) end?.()
})
await page.addInitScript(() => {
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} })
  window.webkit = { messageHandlers: { mushaf: { postMessage: (m) => window.__say(m) } } }
})
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
for (const what of ['first', 'online']) {
  await page.goto('https://notyousha.github.io/mushaf-preview/')
  await page.waitForTimeout(6000)
  const done = new Promise((r) => (end = r))
  await page.evaluate(`{const what='${what}';${js}}`)
  await Promise.race([done, new Promise((r) => setTimeout(r, 420_000))])
}
await page.screenshot({ path: `${kind}.png` })
await browser.close()
