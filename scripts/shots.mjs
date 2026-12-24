// Screenshots, bubble-fit checks and a frame-time baseline, run in CI (the
// owner's laptop cannot run a browser). Serves dist/ at /mushaf-preview/ and
// writes everything to shots/. WebKit stands in for the iPhone.
import { settled } from './lib/settled.mjs'
import { chromium, devices, webkit } from 'playwright'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const OUT = 'shots'
mkdirSync(OUT, { recursive: true })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' }
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (!p.startsWith(BASE)) return res.writeHead(404).end()
  p = join('dist', p.slice(BASE.length) || 'index.html')
  if (!existsSync(p) || p.endsWith('/')) p = join(p, 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
const origin = 'http://localhost:4173' + BASE

const PAGES = [
  ['app', ''],
  ['v2-home', '#/2'],
  ['v2-home-md', '#/2'],
  ['v2-home-md-night', '#/2'],
  ['v2-home-st', '#/2'],
  ['v2-home-st-night', '#/2'],
  ['v2-library', '#/2/library/makkah'],
  ['v2-studio', '#/2/library/studio'],
  ['v2-ramadan', '#/2/ramadan/makkah/1440'],
  ['v2-ramadan-sudais', '#/2/ramadan/makkah/1440?imam=sudais&s=67'],
  ['v2-person', '#/2/person/sudais'],
  ['v2-timemachine', '#/2/library/67/makkah'],
  ['v2-player', '#/2/player'],
  ['v2-salah', '#/2/salah/2020-04-26'],
  ['v2-salah-cal', '#/2/salah/2020-04-26'],
  ['v2-mushaf', '#/2/mushaf/604'],
  ['v2-recite', '#/2/recite/604'],
  ['v2-mushaf-dark', '#/2/mushaf/604'],
  ['v2-mushaf-gold', '#/2/mushaf/604'],
  // An-Nisa 176 (three-digit marker) and the Al-Ma'idah band on one page.
  ['v2-page106', '#/2/mushaf/106'],
  // Al-Mutaffifin: the longest surah name, in its cartouche.
  ['v2-page587', '#/2/mushaf/587'],
  ['v2-hifz', '#/2/hifz/604'],
  ['v2-challenge', '#/2/challenge'],
  ['v2-search', '#/2/search'],
  ['v2-search-surah', '#/2/search'],
  ['v2-search-isha', '#/2/search'],
  ['v2-settings', '#/2/settings'],
  ['v2-verses', '#/2/mushaf/106'],
  ['v2-translation', '#/2/mushaf/10'],
  ['v2-translation-night', '#/2/mushaf/10'],
  ['v2-translation-menu', '#/2/mushaf/10'],
  ['v2-reciter-bio', '#/2/reciter/husary'],
  ['v2-reciter-bio-open', '#/2/reciter/husary'],
  ['v2-reciter-salimi', '#/2/reciter/salimi'],
  ['v2-exam', '#/2/challenge'],
  ['v2-exam-answer', '#/2/challenge'],
  ['v2-hifz-line', '#/2/hifz/106'],
  ['v2-recite-pop', '#/2/recite/106'],
  ['v2-surah67', '#/2/surah/67'],
  ['v2-haramain', '#/2/haramain'],
  ['v2-haramain-md', '#/2/haramain/madinah'],
  ['v2-haramain-imams', '#/2/haramain/imams'],
  ['v2-haramain-muadhins', '#/2/haramain/muadhins'],
  ['v2-imam', '#/2/imam/sudais'],
  ['v2-muadhin', '#/2/muadhin/ali-ahmed-mulla'],
  ['v2-live', '#/2/live/madinah'],
  // Night theme (every other page is shot in the light theme), and the dusk sweep caught halfway.
  ['v2-home-night', '#/2'],
  ['v2-haramain-night', '#/2/haramain'],
  ['v2-player-night', '#/2/player'],
  ['v2-sweep', '#/2'],
  ['lab', '#/lab'],
  ['mic', '#/lab/mic'],
]

const report = { bubble: {}, frames: {}, errors: {}, scene: {} }

async function run(name, browserType, device, pages = PAGES) {
  const browser = await browserType.launch()
  let ctx = await browser.newContext({ storageState: settled, ...device, serviceWorkers: 'block' })
  const errs = []
  let page
  const fresh = async () => {
    page = await ctx.newPage()
    page.on('pageerror', (e) => errs.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
    page.on('crash', () => errs.push('PAGE CRASHED'))
  }
  await fresh()
  for (const [id, hash] of pages) {
   const t0 = Date.now()
   console.log(`${name} ${id} start`)
   try {
    if (page.isClosed()) await fresh()
    // One page must not hold up the rest: past 75 s it is recorded as hung and closed.
    let timer
    await Promise.race([
      shoot(id, hash),
      new Promise((_, no) => (timer = setTimeout(() => no(new Error('hung for 75 s')), 75000))),
    ]).finally(() => clearTimeout(timer))
    console.log(`${name} ${id} done in ${Date.now() - t0} ms`)
   } catch (e) {
    console.log(`${name} ${id} FAILED: ${String(e).split('\n')[0]}`)
    errs.push(`${id}: ${String(e).split('\n')[0]}`)
    // A crashed WebKit page can leave its context unable to close or open pages: start a new one.
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    await Promise.race([ctx.close().catch(() => {}), wait(5000)])
    ctx = await browser.newContext({ storageState: settled, ...device, serviceWorkers: 'block' })
    await fresh()
   }
  }
  async function shoot(id, hash) {
    // A fresh document each time: the app reloads itself when a hash change switches surface.
    await page.goto('about:blank')
    // Paper colour for the themed Mushaf shots; every other page gets the default.
    const paper = id.startsWith('v2-mushaf-') ? id.slice(10) : 'cream'
    await page.goto(origin + 'privacy.html', { waitUntil: 'domcontentloaded' }).catch(() => {})
    const theme = id.endsWith('-night') ? 'dark' : 'light'
    await page.evaluate(([p, t, c]) => Object.keys({ mushaf: 1, 'mushaf-preview': 1 }).forEach((ns) => (localStorage.setItem(ns + ':v2-paper', p), localStorage.setItem(ns + ':v2-theme', t), localStorage.setItem(ns + ':v2-haramain-city', c === 'md' ? 'md' : 'mk'), localStorage.setItem(ns + ':v2-home-studio', c === 'st' ? '1' : '0'))), [paper, theme, /^v2-home-(md|st)/.exec(id)?.[1] ?? 'mk']).catch(() => {})
    await page.goto(origin + hash, { waitUntil: 'networkidle' }).catch(() => {})
    await page.waitForTimeout(1500)
    // Search is shot with a query typed, the way a reader uses it.
    if (id.startsWith('v2-salah')) await page.waitForSelector('.sh-surah', { timeout: 15000 }).catch(() => {})
    if (id === 'v2-salah-cal') await page.click('text=Find a date').then(() => page.waitForSelector('.sl-day:not([disabled])', { timeout: 15000 })).catch(() => {})
if (id === 'v2-settings') await page.screenshot({ path: `${OUT}/${name}-${id}-full.png`, fullPage: true })
    if (id.startsWith('v2-translation')) {
      await page.click('[aria-label^="View: Reading"]', { timeout: 3000 }).catch(() => {}).then(() => page.waitForSelector('.vs-tr', { timeout: 15000 })).then(() => page.waitForTimeout(900)).catch(() => {})
      if (id.endsWith('-menu')) await page.locator('[data-page="10"] .vs-more').first().click().then(() => page.waitForTimeout(700)).catch(() => {})
    }
    if (id === 'v2-reciter-bio-open') await page.click('.rc-bio-toggle').then(() => page.waitForTimeout(700)).catch(() => {})
    if (id.startsWith('v2-exam')) await page.click('.ex .rd-main').then(() => page.waitForTimeout(900)).catch(() => {})
    if (id === 'v2-exam-answer') await page.click('text=Show answer').then(() => page.click('text=Stumbled')).then(() => page.waitForTimeout(900)).catch(() => {})
    if (id === 'v2-hifz-line') await page.click('[aria-label="Show the next line"]', { clickCount: 3 }).then(() => page.waitForTimeout(900)).catch(() => {})
    if (id === 'v2-recite-pop') await page.click('[aria-label="Reading settings"]').then(() => page.waitForTimeout(700)).catch(() => {})
    if (id === 'v2-sweep') await page.click('.th-btn').then(() => page.waitForTimeout(480)).catch(() => {})
    if (id === 'v2-mushaf-gold') await page.click('[aria-label="Reading settings"]').then(() => page.waitForTimeout(700)).catch(() => {})
    if (id.startsWith('v2-search')) {
      await page.fill('.sh-input', id === 'v2-search' ? 'sudais 2019' : id === 'v2-search-isha' ? 'isha' : 'mulk 2019')
      await page.waitForTimeout(400)
    }
    // The Haramain pages wait for haramain.info's feed (through the Worker), then are shot whole too.
    if (id.startsWith('v2-haramain') || id === 'v2-imam' || id === 'v2-muadhin') {
      await page.waitForSelector('.hr-latest, .hr-list li, .hr-note[role=alert]', { timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(1600)
      await page.screenshot({ path: `${OUT}/${name}-${id}-full.png`, fullPage: true })
    }
    if (id.startsWith('v2-home') || id === 'v2-library') {
      await page.waitForSelector('.hs-studio li, .rg', { timeout: 15000 }).catch(() => {})
      // The scene gathers over 2.8 s of its own clock, which runs slowly here.
      await page.waitForTimeout(9000)
      await page.screenshot({ path: `${OUT}/${name}-${id}.png` })
      // The rings as they are when scrolled to; then the whole page with the scroll-tied panels simply there.
      await page.evaluate(() => document.querySelector('.rg')?.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${OUT}/${name}-${id}-rings.png` })
      await page.evaluate(() => scrollTo(0, 0))
      await page.addStyleTag({ content: '.hs-sec,.hs-bento{animation:none!important}' })
      await page.screenshot({ path: `${OUT}/${name}-${id}-full.png`, fullPage: true })
    }
    else await page.screenshot({ path: `${OUT}/${name}-${id}.png` })
    // Does the scene hear the recitation? The stretch of the file it asks for, and what the host answered.
    if (id === 'v2-home-st-night') {
      const asked = []
      const note = (q) => q.request().resourceType() === 'fetch' && q.request().headers().range && asked.push([q.request().headers().range, q.status()])
      page.on('response', note)
      await page.click('.hs-hear').catch(() => {})
      await page.waitForTimeout(12000)
      page.off('response', note)
      report.scene[`${name}-heard`] = asked
      await page.screenshot({ path: `${OUT}/${name}-v2-home-playing.png` })
    }
    // Nothing may be wider than the window: a phone would zoom the whole page out.
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    if (wide > 1) errs.push(`${id}: ${wide} px wider than the window`)
    // Arabic names in Cairo: none may stick out of its box, or fall back to another font for a mark Cairo lacks.
    const spill = await page.evaluate(() => {
      const bad = []
      for (const el of document.querySelectorAll('.v2 *')) {
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('')
        if (!/[\u0621-\u06ff]/.test(own) || !getComputedStyle(el).fontFamily.startsWith('Cairo')) continue
        const r = document.createRange()
        r.selectNodeContents(el)
        const t = r.getBoundingClientRect()
        let box = el.parentElement
        while (box && getComputedStyle(box).display === 'inline') box = box.parentElement
        const b = box?.getBoundingClientRect()
        if (b && t.width && (t.left < b.left - 2 || t.right > b.right + 2)) bad.push(`${el.className || el.tagName} "${own.trim()}" spills ${Math.round(Math.max(b.left - t.left, t.right - b.right))} px`)
        if (/[\u06d6-\u06ed]/.test(own)) bad.push(`${el.className || el.tagName} "${own.trim()}" has a mark Cairo lacks`)
      }
      return bad.slice(0, 8)
    })
    for (const x of spill) errs.push(`${id}: ${x}`)
    // The point cloud: is WebGL drawing it, and how it looks mid-change and settled after switching to Madinah.
    if (id === 'v2-haramain') {
      report.scene[name] = await page.evaluate(() => {
        const c = document.querySelector('.hr-canvas')
        return c ? { canvas: true, width: c.width, height: c.height } : { canvas: false }
      })
      await page.click('.hr-toggle button:nth-of-type(2)').catch(() => {})
      // CI draws in software, a few frames a second, and the scene's clock steps at most 50 ms a frame: wait it out.
      await page.waitForTimeout(700)
      await page.screenshot({ path: `${OUT}/${name}-${id}-morphing.png` })
      await page.waitForTimeout(9000)
      await page.screenshot({ path: `${OUT}/${name}-${id}-morphed.png` })
      // Put the stored mosque back for the next page.
      await page.click('.hr-toggle button:nth-of-type(1)').catch(() => {})
      // The Kaaba arriving, frame by frame: its black must rise with its lights, not appear.
      for (let i = 1; i <= 5; i++) {
        await page.waitForTimeout(900)
        await page.screenshot({ path: `${OUT}/${name}-${id}-rising${i}.png` })
      }
    }
    if (id === 'lab') {
      await page.screenshot({ path: `${OUT}/${name}-lab-full.png`, fullPage: true })
      // Bubble fit: for several words, how far the bubble's centre sits from the word's ink box centre.
      const keys = ['114:1:1', '114:1:4', '114:4:4', '113:2:2', '112:1:3', '114:6:2']
      const fits = []
      for (const k of keys) {
        const word = page.locator(`.lab-paper [data-k="${k}"]`)
        if (!(await word.count())) continue
        // A tap without scrolling, as a finger would; logs which word a crash follows.
        errs.push(`tap ${k}`)
        await word.dispatchEvent('click')
        await page.waitForTimeout(700)
        fits.push(
          await page.evaluate((k) => {
            const w = document.querySelector(`.lab-paper [data-k="${k}"]`).getBoundingClientRect()
            const b = document.querySelector('.lab-paper .bubble').getBoundingClientRect()
            return {
              k,
              dx: +(b.left + b.width / 2 - (w.left + w.width / 2)).toFixed(1),
              wordW: +w.width.toFixed(1),
              bubbleW: +b.width.toFixed(1),
              bubbleH: +b.height.toFixed(1),
              inside: b.left <= w.left + 1 && b.right >= w.right - 1,
            }
          }, k),
        )
        if (k === '114:4:4') await page.locator('.lab-paper').screenshot({ path: `${OUT}/${name}-lab-bubble.png` })
      }
      report.bubble[name] = fits
    }
  }
  // A recitation from our own Worker (Madinah 1446 is proxied) playing under the Haramain hero: does the player still play, and does
  // the scene's listening copy (src/v2/listen.ts; left out on an iPhone) play beside it?
  if (name === 'desktop' || name === 'iphone') {
    try {
      if (page.isClosed()) await fresh()
      await page.goto('about:blank')
      await page.addInitScript(() => {
        window.__audios = []
        const play = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function () {
          if (!window.__audios.includes(this)) window.__audios.push(this)
          return play.call(this)
        }
      })
      await page.goto(origin + '#/2/ramadan/madinah/1446', { waitUntil: 'networkidle' }).catch(() => {})
      await page.locator('.sh-item.sh-surah').first().click()
      await page.waitForTimeout(2500)
      await page.evaluate(() => (location.hash = '#/2/haramain'))
      await page.waitForTimeout(5000)
      const at = () =>
        page.evaluate(() => window.__audios.map((a) => ({ cors: a.crossOrigin, host: a.src ? new URL(a.src).host : '', paused: a.paused, t: +a.currentTime.toFixed(2), error: a.error?.code ?? 0 })))
      const one = await at()
      await page.waitForTimeout(2000)
      const two = await at()
      report.scene[name + '-playing'] = two.map((a, i) => ({ ...a, moved: +(a.t - (one[i]?.t ?? 0)).toFixed(2) }))
      await page.screenshot({ path: `${OUT}/${name}-v2-haramain-playing.png` })
      // Its full player: the mosque at that prayer's hour, the imam's arch, "Ramadan 1446 · An-Nabawi".
      await page.evaluate(() => (location.hash = '#/2/player'))
      await page.waitForTimeout(2500)
      await page.screenshot({ path: `${OUT}/${name}-v2-player-haramain.png` })
      // The mini player (progress ring), then the full player on an ayah-timed reciter: the ayah stage and the scrubber's ticks.
      await page.evaluate(() => (location.hash = '#/2'))
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${OUT}/${name}-v2-mini-playing.png` })
      await page.evaluate(() => (location.hash = '#/2/reciter/dosari'))
      await page.waitForTimeout(2500)
      await page.locator('.sh-surah').first().click()
      await page.waitForTimeout(9000)
      await page.evaluate(() => (location.hash = '#/2/player'))
      await page.waitForTimeout(2000)
      await page.screenshot({ path: `${OUT}/${name}-v2-player-playing.png` })
      await page.getByRole('button', { name: 'Hear this surah from another imam' }).click()
      await page.waitForTimeout(900)
      await page.screenshot({ path: `${OUT}/${name}-v2-player-voices.png` })
    } catch (e) {
      errs.push(`haramain playing: ${String(e).split('\n')[0]}`)
    }
  }
  report.errors[name] = errs
  // Frame times while scrolling, with Chromium's CPU throttled 4x as on a mid-range phone.
  if (browserType === chromium) {
    if (page.isClosed()) await fresh()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    for (const [id, hash] of [['app', ''], ['v2-reciter', '#/2/reciter/dosari'], ['lab', '#/lab'], ['v2-haramain', '#/2/haramain']]) {
      await page.goto('about:blank')
      // Paper colour for the themed Mushaf shots; every other page gets the default.
    const paper = id.startsWith('v2-mushaf-') ? id.slice(10) : 'cream'
    await page.goto(origin + 'privacy.html', { waitUntil: 'domcontentloaded' }).catch(() => {})
    await page.evaluate((p) => Object.keys({ mushaf: 1, 'mushaf-preview': 1 }).forEach((ns) => localStorage.setItem(ns + ':v2-paper', p)), paper).catch(() => {})
    await page.goto(origin + hash, { waitUntil: 'networkidle' }).catch(() => {})
      await page.waitForTimeout(1500)
      report.frames[id] = await page.evaluate(async () => {
        const d = []
        let last = performance.now()
        let run = true
        const loop = (t) => {
          d.push(t - last)
          last = t
          if (run) requestAnimationFrame(loop)
        }
        requestAnimationFrame(loop)
        const scroller = [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(e).overflowY)) || document.scrollingElement
        for (let i = 0; i < 60; i++) {
          scroller.scrollBy(0, i < 30 ? 40 : -40)
          await new Promise((r) => setTimeout(r, 33))
        }
        run = false
        const s = d.slice(2).sort((a, b) => a - b)
        return { frames: s.length, p50: +s[Math.floor(s.length / 2)].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1) }
      })
    }
  }
  await browser.close()
}

// On a Mac, WebKit draws text as an iPhone does (Core Text, colour palettes): the reading pages only, then stop.
if (process.env.MAC) {
  await run('mac', webkit, devices['iPhone 14'], PAGES.filter(([id]) => /v2-(translation|reciter|mushaf|verses|recite|hifz|exam|settings|home-night|home-st-night|imam)/.test(id)))
  process.exit(0)
}
await run('iphone', webkit, devices['iPhone 14'])
await run('android', chromium, devices['Pixel 7'])
// A laptop browser window, for the wide layout: the main screens only.
const WIDE = ['v2-home-md', 'v2-home-md-night', 'v2-home-st', 'v2-home-st-night', 'v2-home-night', 'v2-haramain-night', 'v2-sweep', 'v2-haramain', 'v2-haramain-md', 'v2-imam', 'v2-live', 'v2-home', 'v2-library', 'v2-studio', 'v2-person', 'v2-player', 'v2-mushaf', 'v2-mushaf-dark', 'v2-recite', 'v2-search', 'v2-surah67']
await run('desktop', chromium, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, PAGES.filter(([id]) => WIDE.includes(id)))
// A foldable opened out (Galaxy Z Fold inner screen, about 673 x 841 CSS px): the Mushaf as an open book.
// The website at a small laptop and a large monitor (1440 is the desktop run above).
for (const w of [1024, 1280, 1600])
  await run(`w${w}`, chromium, { viewport: { width: w, height: { 1024: 768, 1280: 800 }[w] ?? 1000 }, deviceScaleFactor: 1 }, PAGES.filter(([id]) => ['v2-home', 'v2-library', 'v2-haramain-imams', ...(w === 1280 ? ['v2-studio', 'v2-search-isha', 'v2-settings', 'v2-salah', 'v2-mushaf', 'v2-haramain'] : [])].includes(id)))
// Keyboard walk at 1280: Tab through the main screens, recording each stop in order, whether it is on screen,
// and whether it shows a focus ring (outline or ring shadow). A screenshot after six stops shows the ring itself.
report.keys = {}
{
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  for (const [id, hash] of [['home', '#/2'], ['studio', '#/2/library/studio'], ['haramain', '#/2/haramain'], ['search', '#/2/search'], ['mushaf', '#/2/mushaf/604']]) {
    try {
      await page.goto(origin + hash, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {})
      await page.waitForTimeout(1200)
      const stops = []
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press('Tab')
        await page.waitForTimeout(60)
        stops.push(
          await page.evaluate(() => {
            const e = document.activeElement
            if (!e || e === document.body) return null
            const r = e.getBoundingClientRect()
            const cs = getComputedStyle(e)
            return {
              el: e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : ''),
              name: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
              x: Math.round(r.left),
              y: Math.round(r.top),
              seen: r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
              ring: cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px',
            }
          }),
        )
        if (i === 5) await page.screenshot({ path: `${OUT}/keys-${id}.png` })
      }
      report.keys[id] = stops
    } catch (e) {
      report.keys[id] = String(e).split('\n')[0]
    }
  }
  await browser.close()
}
await run('fold', chromium, { viewport: { width: 673, height: 841 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true }, PAGES.filter(([id]) => ['v2-mushaf', 'v2-mushaf-dark', 'v2-home', 'v2-recite'].includes(id)))
// The still pictures shown where WebGL is missing (public/scene-*.webp, converted from these).
{
  const browser = await chromium.launch()
  for (const w of ['mk', 'md', 'st', 'hi', 'sk'])
    for (const t of ['night', 'day']) {
      const ctx = await browser.newContext({ storageState: settled, viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
      const page = await ctx.newPage()
      await page.goto(origin + 'privacy.html', { waitUntil: 'domcontentloaded' }).catch(() => {})
      await page.evaluate(([w, t]) => {
        localStorage.setItem('mushaf-preview:v2-theme', t === 'day' ? 'light' : 'dark')
        localStorage.setItem('mushaf-preview:v2-haramain-city', w)
        localStorage.setItem('mushaf-preview:v2-home-studio', w === 'mk' || w === 'md' ? '0' : '1')
        localStorage.setItem('mushaf-preview:v2-studio-scene', w)
      }, [w, t])
      await page.goto('about:blank')
      await page.goto(origin + '#/2', { waitUntil: 'networkidle' }).catch(() => {})
      // Home opens on the mark.
      await page.evaluate((n) => document.querySelectorAll('.hs-toggle > button')[n]?.click(), w === 'mz' ? 0 : w === 'mk' ? 1 : w === 'md' ? 2 : 3)
      await page.addStyleTag({
        content: `*,*::before,*::after{visibility:hidden!important;background:none!important;mask:none!important;-webkit-mask:none!important}
        .hr-scene-hero{position:fixed!important;inset:0!important;width:900px!important;height:900px!important;translate:none!important}.hr-scene-hero,.hr-canvas{visibility:visible!important}`,
      })
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${OUT}/scene-${w}-${t}.png`, omitBackground: true })
      await ctx.close()
    }
  await browser.close()
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
server.close()
