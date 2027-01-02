// The tester's list of 31 December: Continue, tajweed in large type, the views' switch, the bar, the settings card, the flowers, the khutbahs
// in both looks and the order of the reciters (.github/workflows/tester.yml). Pictures go to tester/.
import { settled } from './lib/settled.mjs'
import { webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('tester', { recursive: true })
let bad = 0
const say = (ok, ...x) => (ok || bad++, console.log(ok ? 'ok  ' : 'FAIL', ...x))
const browser = await webkit.launch()

async function open(name, hash, { theme = 'light', view = 'page', script = 'kfgqpc', width = 393, alone = false } = {}) {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width, height: 852 }, deviceScaleFactor: 3, colorScheme: theme, serviceWorkers: 'block', hasTouch: true, isMobile: true })
  // The server adds words to khutbahs the app came without: without it, one shows its portrait.
  if (alone) await ctx.route((u) => u.hostname !== 'localhost', (x) => x.abort())
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, name, String(e).slice(0, 240)))
  await page.addInitScript(([theme, view, script]) => {
    if (sessionStorage.seeded) return
    sessionStorage.seeded = 1
    const put = (k, v) => localStorage.setItem('mushaf-preview:' + k, v)
    put('v2-theme', theme)
    put('v2-script', script)
    put('v2-reader', JSON.stringify({ v: 9, view, verseSize: 34, cursor: 'glass' }))
    put('v2-last-read', '293')
    put('last-read', '293')
  }, [theme, view, script])
  await page.goto('http://localhost:4173' + BASE + hash)
  return { page, shot: (n) => page.screenshot({ path: `tester/${name}-${n}.png` }), close: () => ctx.close() }
}
const PARTS = {
  async continue() {
    for (const view of ['page', 'translation', 'words', 'verses']) {
      const { page, shot, close } = await open(`continue-${view}`, '#/2', { view })
      await page.waitForSelector('.nh-open')
      await page.waitForTimeout(3500)
      const ms = await page.evaluate(
        () =>
          new Promise((done) => {
            const at = performance.now()
            document.querySelector('.nh-open').click()
            const look = () => {
              const gone = !document.querySelector('.nh-spread')
              const words = document.querySelectorAll('.rd .qf-w, .rd .rp-word, .rd .wv-w').length
              if ((gone && words) || performance.now() - at > 8000) done(Math.round(performance.now() - at))
              else requestAnimationFrame(look)
            }
            look()
          }),
      )
      say(ms < 1200, 'Continue into', view, ms, 'ms')
      await page.waitForTimeout(1500)
      await shot('reader')
      await close()
    }
  },
  async reader() {
    for (const [theme, width] of [['light', 393], ['dark', 393], ['light', 360], ['light', 320]]) {
      const { page, shot, close } = await open(`reader-${theme}-${width}`, '#/2/mushaf/293', { theme, view: 'verses', script: 'tajweed', width })
      await page.waitForFunction(() => /qf4-/.test(document.querySelector('.rp-word')?.style.fontFamily ?? ''), null, { timeout: 15000 }).then(() => say(true, 'large ayahs in tajweed letters'), () => say(false, 'large ayahs stay plain'))
      await page.waitForTimeout(1200)
      await shot('tajweed')
      const gap = await page.evaluate(() => {
        const r = document.querySelector('.rd-tools').getBoundingClientRect()
        const i = [...document.querySelectorAll('.rd-tools svg')].map((x) => x.getBoundingClientRect())
        const bar = [...document.querySelector('.rd-bar').children].map((x) => x.getBoundingClientRect())
        return { left: i[0].left - r.left, right: r.right - i[i.length - 1].right, out: Math.max(...bar.map((b) => b.right)) - innerWidth }
      })
      say(Math.abs(gap.left - gap.right) < 3 && gap.right >= (width > 340 ? 11 : 7) && gap.out <= 0, 'bar', width, JSON.stringify(gap))
      await page.click('.rd-tools button:last-child')
      await page.waitForTimeout(900)
      await shot('card')
      for (const [i, name] of [[1, 'translation'], [2, 'words'], [0, 'reading']]) {
        const r = await page.evaluate(
          (i) =>
            new Promise((done) => {
              const seg = document.querySelector('.rc-top .rc-seg')
              const at = performance.now()
              let [last, worst, landed] = [at, 0, 0]
              seg.querySelectorAll('button')[i].click()
              const look = () => {
                const now = performance.now()
                worst = Math.max(worst, now - last)
                last = now
                const [a, b] = [seg.querySelector('.rc-thumb').getBoundingClientRect(), seg.querySelectorAll('button')[i].getBoundingClientRect()]
                if (!landed && Math.abs(a.left - b.left) < 1.5) landed = now - at
                if (now - at > 1200) done({ landed: Math.round(landed), worst: Math.round(worst) })
                else requestAnimationFrame(look)
              }
              requestAnimationFrame(look)
            }),
          i,
        )
        say(r.landed && r.landed < 600, 'switch to', name, JSON.stringify(r))
        await shot(`card-${name}`)
        // Half way, held still: the clear glass it is while it moves.
        await page.evaluate((i) => {
          const seg = document.querySelector('.rc-top .rc-seg')
          seg.querySelectorAll('button')[(i + 1) % 3].click()
          return new Promise((done) => requestAnimationFrame(() => {
            for (const a of seg.querySelector('.thumb').getAnimations({ subtree: true })) a.pause(), (a.currentTime = 130)
            done()
          }))
        }, i)
        await shot(`glide-${name}`)
        await page.evaluate(() => document.querySelector('.rc-top .rc-seg .thumb').getAnimations({ subtree: true }).forEach((a) => a.finish()))
        await page.waitForTimeout(900)
      }
      await close()
    }
  },
  async flowers() {
    for (const theme of ['light', 'dark']) {
      const { page, shot, close } = await open(`flowers-${theme}`, '#/2/library', { theme })
      await page.waitForSelector('.fl-list .sh-mark')
      const ms = await page.evaluate(
        () =>
          new Promise((done) => {
            const at = performance.now()
            const look = () => {
              const c = [...document.querySelectorAll('.fl-list .sh-mark')]
              if ((c.length === 114 && c.every((x) => x.width !== 300)) || performance.now() - at > 9000) done([c.filter((x) => x.width !== 300).length, Math.round(performance.now() - at)])
              else setTimeout(look, 30)
            }
            look()
          }),
      )
      say(ms[0] === 114 && ms[1] < 4000, 'all flowers drawn', ms.join(' in '), 'ms')
      // As a fast finger goes: 60 px a frame, photographed on the way, and the longest wait between two frames.
      const worst = page.evaluate(() => new Promise((done) => { let [last, most, y] = [performance.now(), 0, 0]; const f = () => { const now = performance.now(); most = Math.max(most, now - last); last = now; scrollTo(0, (y += 60)); if (y < 5400) requestAnimationFrame(f); else done(Math.round(most)) }; requestAnimationFrame(f) }))
      say((await worst) < 60, 'scrolling the surahs, longest wait', await worst, 'ms')
      await shot('scrolled')
      await page.waitForTimeout(400)
      await shot('scrolled-settled')
      await page.evaluate(() => scrollTo(0, 0))
      await page.waitForTimeout(300)
      await page.click('.fl-words button:last-child')
      await page.waitForTimeout(900)
      await page.selectOption('.fd-order select', 'makkah')
      await page.waitForTimeout(700)
      await shot('makkah-first')
      await close()
      for (const s of [67, 2]) {
        const p = await open(`player-${theme}-${s}`, '#/2/library', { theme })
        await p.page.waitForSelector('.fl-list li:nth-child(70) .sh-mark')
        await p.page.evaluate((s) => document.querySelector(`.fl-list li:nth-child(${s}) button`).click(), s)
        for (const wait of [450, 500, 3000]) {
          await p.page.waitForTimeout(wait)
          await p.shot(`at-${wait}`)
        }
        const fps = await p.page.evaluate(() => new Promise((done) => { const at = performance.now(); let n = 0; const f = () => (n++, performance.now() - at > 2000 ? done(Math.round(n / 2)) : requestAnimationFrame(f)); f() }))
        const fine = await p.page.evaluate(() => ((c) => c.width / c.clientWidth)(document.querySelector('.pl-sky')))
        say(fine > 2.9, 'player', s, 'sharpness', fine.toFixed(2), 'frames a second', fps)
        await p.close()
      }
    }
  },
  async khutbah() {
    for (const theme of ['light', 'dark']) {
      for (const [name, hash] of [['list', '#/2/khutbah'], ['duas', '#/2/duas']]) {
        const { page, shot, close } = await open(`khutbah-${theme}-${name}`, hash, { theme })
        await page.waitForSelector('.kh-now', { timeout: 15000 })
        await page.waitForTimeout(1200)
        await shot('1')
        const dark = await page.evaluate(() => getComputedStyle(document.querySelector('.kh')).backgroundColor)
        say((dark === 'rgb(0, 0, 0)') === (theme === 'dark'), 'khutbah ground', theme, dark)
        await close()
      }
      // One with its words, one with a portrait alone.
      const list = JSON.parse(readFileSync('dist/khutbah/list.json', 'utf8')).items
      for (const [name, x] of [['words', list.find((x) => x[10])], ['portrait', list.find((x) => !x[10] && !x[8] && x[5].length)]]) {
        if (!x) continue
        const { page, shot, close } = await open(`khutbah-${theme}-${name}`, `#/2/khutbah/${x[0]}`, { theme, alone: name === 'portrait' })
        await page.waitForSelector('.kh-play', { timeout: 15000 })
        await page.waitForTimeout(2000)
        await shot('1')
        if (name === 'portrait') {
          const w = await page.evaluate(() => document.querySelector('.kh-frame img')?.naturalWidth)
          say(w >= 600, 'portrait', w, 'px')
        }
        await close()
      }
    }
  },
}
await PARTS[process.argv[2]]()
await browser.close()
server.close()
console.log(bad ? `${bad} wrong` : 'all right')
process.exit(bad ? 1 : 0)
