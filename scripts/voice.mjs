// Reciting with the words hidden, in large type: the voice turns the page in place, a recogniser that fails is replaced, and the
// place kept is where the reader stopped. Then Home's card, its word lit on light and on dark paper. The voice is a script's.
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
await wait(4000)
mkdirSync('shots', { recursive: true })
const engine = process.argv[2] === 'chromium' ? chromium : webkit
const browser = await engine.launch()
const at = 'http://localhost:4179/mushaf-preview/'
let bad = 0
const sure = (what, ok, more = '') => (console.log(ok ? 'ok ' : 'BAD', what, more), ok || bad++)
const open = async (keys) => {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, bypassCSP: true })
  await ctx.addInitScript((keys) => {
    for (const [k, v] of Object.entries(keys)) if (localStorage.getItem(`mushaf-preview:${k}`) === null) localStorage.setItem(`mushaf-preview:${k}`, v)
    window.slides = 0
    window.workers = 0
    const was = document.startViewTransition?.bind(document)
    if (was) document.startViewTransition = (f) => (window.slides++, was(f))
    window.Worker = class {
      constructor() {
        window.workers++
        window.voice = this
      }
      tell(data) {
        this.onmessage?.({ data })
      }
      postMessage(c) {
        if (c.type === 'load') setTimeout(() => this.tell({ type: 'ready', loadMs: 1, backend: 'test' }), 50)
        if (c.type === 'start') this.beat = setInterval(() => this.tell({ type: 'level', db: -25 }), 100)
        if (c.type === 'stop') clearInterval(this.beat)
      }
      terminate() {
        clearInterval(this.beat)
      }
    }
    const track = { stop() {}, readyState: 'live' }
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) } })
    // The app's own small sounds want gains and tones: whatever is asked of this answers, and does nothing.
    const mute = new Proxy(() => {}, { get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : mute), apply: () => mute, set: () => true })
    window.AudioContext = class {
      constructor() {
        return new Proxy(this, { get: (me, k) => (k in me || k === 'then' ? me[k] : mute) })
      }
      state = 'running'
      audioWorklet = { addModule: async () => {} }
      resume = async () => {}
      close = async () => {}
      createMediaStreamSource = () => ({ connect() {}, disconnect() {} })
      createAnalyser = () => ({ fftSize: 4, getFloatTimeDomainData: (x) => x.fill(0.1) })
    }
    window.AudioWorkletNode = class {
      port = { postMessage() {} }
      disconnect() {}
    }
    window.say = (key, of) => {
      window.voice.tell({ type: 'position', key, expectedKey: null, state: 'locked', confidence: 1, timeMs: 0, withdrawn: [] })
      window.voice.tell({ type: 'said', key, of })
    }
  }, keys)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => sure('no error on the page', false, String(e)))
  return page
}
const place = (page) => page.evaluate(() => localStorage.getItem('mushaf-preview:v2-last-ayah'))

const page = await open({ 'v2-reader': JSON.stringify({ view: 'verses', verseSize: 42 }), 'v2-recite-model': '1', 'v2-theme': 'dark', 'v2-paper': 'cream' })
await page.goto(`${at}#/2/hifz/299`)
await page.waitForSelector('.vs [data-k]', { state: 'attached', timeout: 30000 })
await wait(1500)
const beta = page.locator('[role=dialog][aria-label*="beta"] button')
if (await beta.count()) await beta.last().click()
await wait(700)
await page.locator('.listen-pill').first().click()
await wait(800)
for (const w of [1, 2, 3, 4]) {
  await page.evaluate((w) => window.say(`18:53:${w}`, 10), w)
  await wait(120)
}
await page.screenshot({ path: 'shots/1-before.png' })
await page.evaluate(() => {
  window.slides = 0
  window.far = 0
  const look = () => {
    const el = document.querySelector('.rd-page')
    if (el) window.far = Math.max(window.far, Math.abs(el.getBoundingClientRect().left + el.offsetWidth / 2 - innerWidth / 2))
    window.looking = requestAnimationFrame(look)
  }
  look()
})
for (const w of [1, 2, 3, 4, 5, 6, 7]) {
  await page.evaluate((w) => window.say(`18:54:${w}`, 12), w)
  await wait(160)
  if (w < 4) await page.screenshot({ path: `shots/2-turn-${w}.png` })
}
await wait(600)
await page.screenshot({ path: 'shots/3-turned.png' })
const turned = await page.evaluate(() => (cancelAnimationFrame(window.looking), { slides: window.slides, far: Math.round(window.far), hash: location.hash }))
sure('the voice turned the page', turned.hash.endsWith('/300'), turned.hash)
sure('with no slide of the whole screen', turned.slides === 0 && turned.far <= 62, JSON.stringify(turned))
sure('the place is the ayah under way', (await place(page)) === '18:54', await place(page))

const before = await page.evaluate(() => (window.voice.tell({ type: 'error', stage: 'inference', message: 'test' }), window.workers))
await wait(500)
await page.evaluate(() => window.say('18:54:8', 12))
await wait(300)
await page.screenshot({ path: 'shots/4-after-failure.png' })
sure('a recogniser that failed was replaced', before > 1 && !(await page.getByText('Listening stopped').count()), String(before))

await page.evaluate(() => window.say('18:110:22', 23))
await wait(1500)
await page.screenshot({ path: 'shots/5-last-ayah.png' })
sure('after al-Kahf comes Maryam', (await place(page)) === '19:1', await place(page))
await page.evaluate(() => (location.hash = '#/2'))
await page.waitForSelector('.nh-w', { timeout: 20000 })
await wait(2500)
const light = async (name) => {
  await page.evaluate(() => document.querySelectorAll('.nh-w[data-k]')[1].setAttribute('data-now', ''))
  await page.locator('.nh-card').screenshot({ path: `shots/${name}.png` })
  return page.evaluate(() => getComputedStyle(document.querySelector('.nh-w[data-now]'), '::before').backgroundImage)
}
sure('Home says Maryam', /Maryam[\s\S]*Ayah 1 /.test(await page.locator('.nh-foot').innerText()), (await page.locator('.nh-foot').innerText()).replace(/\n/g, ' '))
const cream = await light('6-home-cream')
sure('light glass on light paper', cream.includes('255, 255, 255'), cream)
await page.evaluate(() => localStorage.setItem('mushaf-preview:v2-paper', 'black'))
await page.reload()
await page.waitForSelector('.nh-w', { timeout: 20000 })
await wait(2500)
const black = await light('7-home-black')
sure('dark glass on dark paper', black.includes('48, 48, 49'), black)
await browser.close()
process.kill(-server.pid)
process.exit(bad ? 1 : 0)
