// Stills of a computer's window and of the reader's states, with what they claim measured (.github/workflows/look.yml).
// Serves the built app and drives it in Chromium; the page data and fonts come from the live services.
import { settled } from './lib/settled.mjs'
import { webkit, chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { films } from './lens.mjs'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('look', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const NS = 'mushaf-preview'
const ONLY = new RegExp(process.env.LOOK_ONLY || '.')
// LOOK_PART "1/3": every third set of pictures, so the parts run side by side.
const [part, of] = (process.env.LOOK_PART || '1/1').split('/').map(Number)
let nth = 0
// The microphone hears a real recitation (scripts/look.yml fetches it): the page is seen being followed.
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(existsSync('voice.wav') ? ['--use-file-for-fake-audio-capture=voice.wav%noloop'] : [])] })

let safari = null
async function open(name, w, h, scheme, prefs, steps) {
  if (!ONLY.test(name) || nth++ % of !== part - 1) return
  const ctx = await (name.startsWith('safari-') ? (safari ??= await webkit.launch()) : browser).newContext({ storageState: settled, viewport: { width: w, height: h }, colorScheme: scheme, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('LOOK error', name, String(e).slice(0, 200)))
  // LOOK_BUSY=1: what a page was busy with, named by function.
  const cdp = process.env.LOOK_BUSY && !name.startsWith('safari-') ? await ctx.newCDPSession(page) : null
  if (cdp) await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink', 'cc', 'gpu', 'v8', 'disabled-by-default-v8.cpu_profiler'] } }).catch((e) => console.log('LOOK busy', String(e).slice(0, 200)))
  const events = []
  cdp?.on('Tracing.dataCollected', (d) => events.push(...d.value.filter((e) => e.dur > 300000)))
  await page.goto('http://localhost:4173' + BASE + '#/2')
  await page.evaluate((o) => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)), prefs)
  await page.reload()
  await wait(3000)
  const go = async (hash, ms = 3500) => {
    await page.evaluate((h) => (location.hash = h), hash)
    await wait(ms)
  }
  const shot = (what, full = false) => page.screenshot({ path: `look/${name}-${what}.png`, fullPage: full })
  try {
    await steps(page, go, shot)
  } catch (e) {
    console.log('LOOK failed', name, String(e).replace(/\s+/g, ' ').slice(0, 1500))
    // Whether the page itself had stopped, or only the picture of it, and whether a second one comes.
    const state = () =>
      page.evaluate(
        () =>
          new Promise((done) => {
            const t = performance.now()
            let n = 0
            const say = () => done(`${location.hash} at ${Math.round(scrollY)}, ${n} frames in ${Math.round(performance.now() - t)} ms, ${document.visibilityState}, ${document.getAnimations().filter((a) => a.playState === 'running').length} moving, turning ${!!document.activeViewTransition}, ${document.documentElement.className}`)
            const f = () => (performance.now() - t > 3000 ? say() : (n++, requestAnimationFrame(f)))
            f()
            setTimeout(say, 6000)
          }),
      )
    const held = (p) => Promise.race([p, wait(12000).then(() => 'no answer in 12 s')]).catch((x) => String(x).slice(0, 160))
    console.log('LOOK state', name, await held(state()))
    console.log('LOOK again', name, await held(page.screenshot({ path: `look/${name}-again.png`, timeout: 11000 }).then(() => 'a second picture came')))
  }
  if (cdp) {
    const over = new Promise((done) => cdp.on('Tracing.tracingComplete', done))
    await cdp.send('Tracing.end').catch(() => {})
    await Promise.race([over, wait(60000)])
    const from = Math.min(...events.map((e) => e.ts))
    for (const e of events.sort((a, z) => z.dur - a.dur).slice(0, 40)) console.log('LOOK busy', name, `${((e.ts - from) / 1e6).toFixed(1)}s`, `${Math.round(e.dur / 1000)} ms`, `t${e.tid}`, e.name, JSON.stringify(e.args).slice(0, 260))
  }
  await ctx.close()
}
const key = (k) => `${NS}:${k}`
const spread = (page) =>
  page.evaluate(() => {
    const q = [...document.querySelectorAll('.rd-page > .qf:not(.pg-side, .pg-held)')].map((e) => [Math.round(e.getBoundingClientRect().left), +getComputedStyle(e).opacity, !!e.querySelector('[data-now]'), e.querySelector('[data-k]')?.dataset.k])
    return JSON.stringify({ title: document.querySelector('.rd-where')?.textContent, pages: q })
  })

// Nothing just appears (the owner's recordings, 24 and 25 December): each panel under Makkah and Madinah is first seen on
// its way in, and the bars come while the opening lifts, not after it.
await open('safari-arrive', 393, 852, 'dark', {}, async (page, go, shot) => {
  for (const [i, name] of [[1, 'Makkah'], [2, 'Madinah'], [1, 'Makkah again']]) {
    await page.evaluate(() => {
      scrollTo(0, 0)
      const seen = (window.seen = new Map())
      const run = (window.run = {})
      const first = new Set()
      let was = performance.now()
      const look = () => {
        if (window.run !== run) return
        // A frame longer than the slide itself (620 ms) would hide it: said beside whatever was just there.
        const gap = Math.round(performance.now() - was)
        was += gap
        for (const e of document.querySelectorAll('.hs-bento > *, .hs-h2, .hr-h2, .hs-arches > li, .hr-shelf > li, .hr-card')) {
          const b = e.getBoundingClientRect()
          // Judged a frame after it is first in view: the app begins its move between this look and the painting.
          if (first.has(e) && !seen.has(e)) seen.set(e, [e.getAnimations().length ? 0 : +getComputedStyle(e).opacity, `${e.className || e.tagName} (frame ${gap} ms)`])
          if (first.has(e) || b.bottom < 8 || b.top > innerHeight - 8 || b.right < 8 || b.left > innerWidth - 8 || !b.height) continue
          first.add(e)
        }
        requestAnimationFrame(look)
      }
      window.look = look
    })
    await page.locator('.hs-toggle button').nth(i).click()
    await page.evaluate(() => look())
    await wait(250)
    await shot(`${name}-coming`)
    await wait(1500)
    for (let k = 0; k < 9; k++) (await page.evaluate(() => scrollBy({ top: 300, behavior: 'smooth' })), await wait(450))
    await shot(`${name}-below`)
    const all = await page.evaluate(() => [...window.seen.values()])
    const popped = all.filter(([o]) => o > 0.9).map(([, n]) => n)
    const ok = all.length > 5 && !popped.length
    console.log('LOOK safari-arrive', ok ? 'ok' : 'FAIL', name, all.length, 'panels seen,', popped.length, 'just there', popped.slice(0, 6).join(' | '))
    if (!ok) process.exitCode = 1
  }
})
await open('safari-opening', 393, 852, 'dark', {}, async (page, go, shot) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })
    sessionStorage.removeItem('v2-opened')
    addEventListener('opening-done', () => (window.done = +getComputedStyle(document.querySelector('.op') ?? document.body).opacity))
  })
  await page.reload()
  await page.waitForFunction(() => window.done !== undefined, null, { timeout: 15000 })
  await shot('lifting')
  await wait(900)
  await shot('after')
  const [veil, gone] = await page.evaluate(() => [window.done, !document.querySelector('.op')])
  const ok = veil > 0.5 && gone && (await page.evaluate(() => !!window.done))
  console.log('LOOK safari-opening', ok ? 'ok' : 'FAIL', 'bars are let in with the opening at', veil, 'of its strength; gone after', gone)
  if (!ok) process.exitCode = 1
})

// Every screen on a phone, top to bottom.
for (const scheme of ['light', 'dark'])
  await open(`phone-${scheme}`, 393, 852, scheme, {}, async (page, go, shot) => {
    await wait(3500)
    for (const [id, hash] of [['home', '#/2'], ['listen', '#/2/library'], ['studio', '#/2/library/studio'], ['makkah', '#/2/library/makkah'], ['haramain', '#/2/haramain'], ['season', '#/2/ramadan/makkah/1440'], ['settings', '#/2/settings'], ['exam', '#/2/challenge']]) {
      await go(hash)
      for (let i = 0; i < (scheme === 'light' ? 4 : 2); i++) {
        await shot(`${id}-${i}`)
        const more = await page.evaluate(() => {
          const was = scrollY
          scrollBy(0, 700)
          return scrollY > was + 40
        })
        if (!more) break
        await wait(900)
      }
    }
    await go('#/2/library/studio')
    await page.locator('.sh-main a[href^="#/2/r"], .sh-main a[href*="reciter"]').first().click({ timeout: 4000 }).catch(() => {})
    await wait(2500)
    await shot('reciter-0')
    await go('#/2/ramadan/makkah/1440', 2000)
    await page.locator('.fd-go').click()
    await wait(2500)
    await shot('mini')
    await go('#/2/player')
    await shot('player')
  })

// The bar drawing itself in under a recitation, the archive's rings and its surahs, and the player's list.
for (const scheme of ['light', 'dark'])
  await open(`bar-${scheme}`, 393, 852, scheme, {}, async (page, go, shot) => {
    await go('#/2/library/makkah', 2500)
    await shot('rings')
    await page.locator('.fd-ones').scrollIntoViewIfNeeded()
    await shot('ones')
    await go('#/2/ramadan/makkah/1440', 2000)
    await page.locator('.fd-go').click()
    await wait(2500)
    await go('#/2/library/studio', 2000)
    await shot('open')
    await page.mouse.wheel(0, 700)
    await wait(150)
    await shot('way')
    await wait(900)
    await shot('tight')
    await page.getByRole('button', { name: 'Show the tabs' }).click()
    await wait(800)
    await shot('again')
    await go('#/2/player')
    await page.getByRole('button', { name: 'Surahs and what plays next' }).click()
    await wait(700)
    await page.getByRole('button', { name: /^Play .* next$/ }).nth(3).click()
    await wait(300)
    await shot('list')
    await go('#/2/me')
    await shot('me')
    await go('#/2/settings')
    await shot('settings')
  })

// Every vibration asked for while the real controls are dragged and pressed.
await open('haptic', 393, 852, 'light', {}, async (page, go, shot) => {
  await page.evaluate(() => {
    window.felt = []
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => (window.felt.push(p), true) })
  })
  const felt = async (what, need, act) => {
    await page.evaluate(() => void (window.felt = []))
    await act()
    await wait(700)
    const got = await page.evaluate(() => window.felt)
    console.log('LOOK haptic', what, got.length, JSON.stringify(got.slice(0, 12)), got.length >= need ? 'ok' : 'MISSING')
  }
  const drag = async (sel, from, to) => {
    const el = page.locator(sel).first()
    await el.scrollIntoViewIfNeeded()
    await wait(500)
    const b = await el.boundingBox()
    const y = b.y + b.height / 2
    await page.mouse.move(b.x + b.width * from, y)
    await page.mouse.down()
    for (let i = 1; i <= 20; i++) {
      await page.mouse.move(b.x + b.width * (from + ((to - from) * i) / 20), y)
      await wait(45)
    }
    await page.mouse.up()
  }
  await wait(3000)
  await felt('footer bar dragged', 2, () => drag('[role="tablist"][aria-label="Sections"]', 0.12, 0.85))
  await go('#/2/haramain/makkah', 2500)
  await felt('taraweeh years', 5, () => drag('.gr input[type="range"]', 0.9, 0.2))
  await go('#/2/settings', 1500)
  await felt('a switch', 1, () => page.locator('.rd-switch input').first().click())
  await page.getByText('Sounds and vibration').scrollIntoViewIfNeeded()
  await wait(400)
  await shot('settings')
  await go('#/2/mushaf/50', 3500)
  await page.locator('.rd-where').click()
  await wait(1200)
  await felt('surah picker scrolled', 3, () => page.locator('.rd-row-pages').evaluate(async (el) => {
    for (let i = 0; i < 12; i++) {
      el.scrollLeft -= 60
      await new Promise((r) => setTimeout(r, 60))
    }
  }))
})

// Home on the mark: what each part turns into, the way to Makkah and back, and a press that opens the page it names.
for (const [who, w, h, scheme] of [['mark-dark', 393, 852, 'dark'], ['mark-light', 393, 852, 'light'], ['mark-small', 360, 640, 'dark'], ['mark-wide', 1366, 768, 'dark']])
  await open(who, w, h, scheme, {}, async (page, go, shot) => {
    const door = (d) => page.locator(`.hs-door[data-door=${d}]`)
    await door('rd').waitFor()
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      await shot('open' + n)
      await wait(350)
    }
    await wait(7000)
    await shot('0')
    console.log('LOOK', who, JSON.stringify(await page.evaluate(() => {
      const r = (q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && [b.left, b.top, b.right, b.bottom].map(Math.round) }
      return { wide: document.documentElement.scrollWidth - innerWidth, pick: r('.hs-toggle'), map: r('.hs-door[data-door=mp]'), recite: r('.hs-door[data-door=rc]'), go: r('.hs-go'), dock: r('.dock, nav[class*=dock]') }
    })))
    await page.click('.hs-toggle > button:nth-of-type(2)')
    for (const n of [1, 2, 3, 4, 5]) {
      await wait(250)
      await shot('way' + n)
    }
    await wait(6000)
    // What stands under each tab: only its own.
    const under = async (n) => {
      console.log('LOOK', who, n, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.h-wrap h2, .hs-tile b, .h-khatm, .h-today, .h-practice')].map((e) => e.textContent.trim().slice(0, 34)))))
      await page.evaluate(() => scrollTo(0, innerHeight * 0.8))
      await wait(900)
      await shot('under-' + n, true)
      await page.evaluate(() => scrollTo(0, 0))
      await wait(500)
    }
    // The Me tab: a guest, then somebody with a name and pages recited.
    await page.evaluate(() => (location.hash = '#/2/me'))
    await wait(2500)
    await shot('me-guest')
    await page.click('.me-who')
    await page.fill('.me-head input', 'Yusuf')
    await page.click('.me-head form button')
    await page.evaluate(() => {
      const ns = Object.keys(localStorage).find((k) => k.endsWith('v2-name')).slice(0, -7)
      const pages = [...Array(24).keys()].map((i) => 581 + i).concat([1, 2, 3, 4, 5, 50, 51, 52])
      localStorage.setItem(ns + 'v2-finished-pages', JSON.stringify(pages))
      localStorage.setItem(ns + 'v2-page-memory', JSON.stringify(Object.fromEntries(pages.map((p, i) => [p, { at: Date.now() - i * 2e7, clean: i % 5 > 0 }]))))
    })
    await page.evaluate(() => (location.hash = '#/2/settings'))
    await wait(1500)
    await page.evaluate(() => (location.hash = '#/2/me'))
    await wait(2500)
    await shot('me', true)
    console.log('LOOK', who, 'me', JSON.stringify(await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.querySelector('.dock-tab.on')?.getAttribute('aria-label')])))
    await page.evaluate(() => (location.hash = '#/2/haramain/makkah'))
    await wait(6000)
    await shot('makkah')
    await under('makkah')
    await page.click('.hs-toggle > button:nth-of-type(3)')
    await wait(7000)
    await shot('madinah')
    await under('madinah')
    const hear = page.locator('.hs-do button').first()
    if (await hear.count()) {
      await hear.click()
      await wait(6000)
      await shot('madinah-play')
      await page.click('.hs-toggle > button:nth-of-type(1)')
      await wait(6000)
      await shot('mark-play')
    }
    await page.click('.hs-toggle > button:nth-of-type(4)')
    await wait(7000)
    await shot('studio')
    await under('studio')
    for (const id of ['sudais', 'hudhaify']) {
      await go(`#/2/imam/${id}`)
      await wait(1500)
      await shot(`imam-${id}`)
    }
    await go('#/2')
    await wait(4000)
    await page.click('.hs-toggle > button:nth-of-type(1)')
    await wait(7000)
    await under('mark')
    await page.click('button.hs-go')
    await wait(1500)
    await shot('journey')
    await page.keyboard.press('Escape')
    await wait(1200)
    await go('#/2/mushaf/1')
    await page.evaluate(() => (location.hash = '#/2'))
    for (const n of [1, 2, 3, 4]) {
      await wait(500)
      await shot('back' + n)
    }
    page.evaluate(() => (location.hash = '#/2/library'))
    await wait(130)
    await shot('slide')
    await go('#/2/library')
    await go('#/2')
    for (const [d, want] of [['rc', '#/2/recite/1'], ['ex', '#/2/challenge'], ['hf', '#/2/hifz/1'], ['rd', '#/2/mushaf/1']]) {
      await door(d).click()
      await wait(1500)
      const got = await page.evaluate(() => location.hash)
      console.log('LOOK', who, d, got.startsWith(want) ? 'opens' : 'WRONG', got)
      await go('#/2', 2500)
    }
  })
for (const [w, h, scheme] of [[1920, 945, 'light'], [1366, 768, 'dark']])
  await open(`${w}`, w, h, scheme, {}, async (page, go, shot) => {
    await wait(4000)
    await shot('home')
    await page.evaluate(() => scrollTo(0, 1500))
    await wait(900)
    await shot('home-down')
    for (const [id, hash] of [['listen', '#/2/library'], ['haramain', '#/2/haramain'], ['ramadan', '#/2/ramadan/makkah/1440'], ['settings', '#/2/settings'], ['reciter', '#/2/library/studio']]) {
      await go(hash)
      await shot(id)
      console.log('LOOK', w, id, await page.evaluate(() => {
        const m = document.querySelector('.sh-main').getBoundingClientRect()
        return `main ${Math.round(m.left)} to ${Math.round(m.right)} of ${innerWidth}, sideways scroll ${document.documentElement.scrollWidth - innerWidth}`
      }))
    }
    await go('#/2/ramadan/makkah/1440', 2000)
    await page.locator('.fd-go').click()
    await wait(1500)
    await go('#/2/player')
    await shot('player')
    await go('#/2/mushaf/2')
    console.log('LOOK', w, 'playing', await spread(page))
    await shot('playing')
    await page.getByRole('button', { name: 'Reading settings' }).click()
    await wait(600)
    await shot('panel')
  })
// The player: the surah's name stays inside its tile, and the ayah being recited is never cut, however long.
for (const [w, h, scheme] of [[390, 844, 'light'], [375, 620, 'dark'], [320, 568, 'light'], [1366, 768, 'light']])
  await open(`fit-${w}`, w, h, scheme, {}, async (page, go, shot) => {
    const seek = (f) => page.evaluate((f) => {
      const i = document.querySelector('.pl-scrub input')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, String(Number(i.max) * f))
      i.dispatchEvent(new Event('input', { bubbles: true }))
    }, f)
    const ayah = () => page.evaluate(() => Number(document.querySelector('.pl-ayah-n')?.textContent.replace(/\D/g, '') || document.querySelector('.pl-ayah .cur')?.getAttribute('aria-label')?.replace(/\D/g, '')))
    for (const [n, want] of [[1, 1], [1, 7], [2, 282], [63, 4], [79, 10], [26, 5]]) {
      await go('#/2/reciter/qdc-afasy', 1200)
      await page.locator('.sh-surah').nth(n - 1).click()
      await go('#/2/player', 3500)
      let lo = 0
      let hi = 1
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2
        await seek(mid)
        await wait(700)
        const a = await ayah()
        if (a === want) break
        if (a < want) lo = mid
        else hi = mid
      }
      await wait(900)
      console.log('LOOK fit', w, `${n}:${await ayah()}`, await page.evaluate(() => {
        const box = (q) => document.querySelector(q)?.getBoundingClientRect()
        const tile = box('.pl-art')
        const name = box('.pl-art-ar .fit-ar')
        const st = document.querySelector('.pl-ayah')
        const text = st?.querySelector('.cur .pl-ayah-text')
        const range = document.createRange()
        if (text) range.selectNodeContents(text)
        const t = text && range.getBoundingClientRect()
        const s = st?.getBoundingClientRect()
        return JSON.stringify({ nameInside: !!tile && name.left >= tile.left && name.right <= tile.right, name: name && Math.round(name.width), tile: tile && Math.round(tile.width), px: text && getComputedStyle(text).fontSize, scrolls: st && st.scrollHeight - st.clientHeight, cut: t && st.scrollHeight <= st.clientHeight + 1 ? t.bottom > s.bottom || t.top < s.top : null })
      }))
      await shot(`${n}-${want}`)
    }
  })
// Turning a page with the finger: the next one is beside it from the first pixel, and nothing blinks as it lands.
for (const [w, h, scheme, at] of [[390, 844, 'light', 50], [390, 844, 'dark', 604], [1920, 945, 'light', 51]])
  await open(`swipe-${w}-${scheme}`, w, h, scheme, {}, async (page, go, shot) => {
    await go(`#/2/mushaf/${at}`, 6000)
    const drag = async (way, name) => {
      await page.evaluate(() => {
        window.seen = []
        const step = (t) => {
          const q = [...document.querySelectorAll('.rd-page > .qf')]
          const box = document.querySelector('.rd-page').getBoundingClientRect()
          // Every page on the screen in this frame: how much of the width they cover, and whether one is still loading.
          const on = q.filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => [e.getBoundingClientRect(), e.classList.contains('qf-loading')]).filter(([r]) => r.right > box.left + 1 && r.left < box.right - 1)
          window.seen.push([t, on.length, on.some((x) => x[1]), Math.round(on[0]?.[0].left ?? -9999)])
          window.raf = requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      })
      const x = w / 2 - way * 90
      await page.mouse.move(x, h / 2)
      await page.mouse.down()
      await page.mouse.move(x + way * 190, h / 2 + 4, { steps: 14 })
      if (name) await shot(name)
      await page.mouse.up()
      await wait(1500)
      return page.evaluate(() => {
        cancelAnimationFrame(window.raf)
        const f = window.seen
        return JSON.stringify({ at: location.hash, frames: f.length, empty: f.filter((x) => !x[1]).length, loading: f.filter((x) => x[2]).length, slowest: Math.round(Math.max(...f.slice(1).map((x, i) => x[0] - f[i][0]))), rests: document.querySelector('.rd-page').hasAttribute('data-turning') ? 'NO' : 'yes', sides: document.querySelectorAll('.pg-side').length })
      })
    }
    console.log('LOOK swipe', w, scheme, 'next', await drag(1, 'mid'))
    await shot('landed')
    console.log('LOOK swipe', w, scheme, 'previous', await drag(-1))
    console.log('LOOK swipe', w, scheme, 'previous again', await drag(-1))
  })
// Swiping fast, on a full machine and on one five times slower: every flick turns a page, and the frames keep coming.
await open('flick', 390, 844, 'light', {}, async (page, go, shot) => {
  const cdp = await page.context().newCDPSession(page)
  for (const [rate, gap] of [[1, 90], [1, 250], [5, 90], [5, 250]]) {
    await go('#/2/mushaf/50', 5000)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate })
    await page.evaluate(() => {
      window.seen = []
      window.going = true
      const f = (t) => {
        window.seen.push([t, document.querySelector('.roll')?.textContent, [...document.querySelectorAll('.roll [data-n]')].map((x) => x.dataset.n).join('')])
        if (window.going) requestAnimationFrame(f)
      }
      requestAnimationFrame(f)
    })
    const t0 = Date.now()
    for (let i = 0; i < 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 120, y: 420 }] })
      for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 120 + k * 25, y: 420 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await wait(gap)
    }
    const took = Date.now() - t0
    if (gap === 90) await shot(`after ${rate}`)
    await wait(rate === 1 ? 1500 : 4000)
    console.log('LOOK flick', `slowed ${rate}x, ${gap} ms apart: ten in ${took} ms,`, await page.evaluate(() => {
      window.going = false
      const g = window.seen.slice(1).map((x, i) => x[0] - window.seen[i][0]).sort((a, b) => b - a)
      const q = document.querySelector('.rd-page > .qf:not(.pg-side)')
      const r = q.getBoundingClientRect()
      return `now ${location.hash}, page drawn ${q.dataset.n} at ${Math.round(r.left)}, number ${window.seen.at(-1)[2]}, longest frames ${g.slice(0, 5).map(Math.round)}, over 50 ms ${g.filter((x) => x > 50).length}, frozen ${Math.round(g.filter((x) => x > 34).reduce((s, x) => s + x, 0))} ms in all`
    }))
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  }
  await shot('rested')
})
// Is Makkah alive while a picture of it is asked for? Frames drawn, the longest wait between two, and how long an answer and a picture take.
for (const [w, h] of [[393, 852], [1920, 945]])
  await open(`alive-${w}`, w, h, 'light', {}, async (page, go) => {
    for (const hash of ['#/2', '#/2/library/makkah', '#/2/haramain/makkah', '#/2/haramain/madinah']) {
      await go(hash, 4000)
      const seen = await page.evaluate(() => new Promise((ok) => {
        let n = 0, long = 0, was = performance.now()
        const t0 = was
        const f = (t) => { n++; long = Math.max(long, t - was); was = t; t - t0 < 5000 ? requestAnimationFrame(f) : ok(`${n} frames in 5 s, longest wait ${Math.round(long)} ms`) }
        requestAnimationFrame(f)
      }))
      let t = Date.now()
      const pic = await page.screenshot({ timeout: 45000 }).then(() => `${Date.now() - t} ms`, () => 'none in 45 s')
      t = Date.now()
      await page.evaluate(() => 1)
      console.log('LOOK alive', w, hash, seen, '| picture', pic, '| answers in', Date.now() - t, 'ms')
    }
  })
// The words view: a request that fails is asked again; the page returns to the recitation after a look around; the glass colour stays on the word.
await open('rejoin', 393, 852, 'light', { [key('v2-glass-hue')]: 'violet' }, async (page, go, shot) => {
  let refused = 0
  await page.route('**/verses/by_page/**word_translation_language**', (r) => (refused < 4 ? (refused++, r.abort()) : r.continue()))
  await go('#/2/reciter/burhaji-nabawi', 3000)
  await page.locator('.sh-surah').nth(6).click()
  await wait(2500)
  await go('#/2/mushaf/151', 4000)
  const inSight = () => page.evaluate(() => {
    const r = document.querySelector('.pg-page .bubble:not(.gone)')?.getBoundingClientRect()
    return !!r && r.height > 0 && r.top > 60 && r.bottom < innerHeight - 60
  })
  const until = async (what) => {
    const t = Date.now()
    while (Date.now() - t < 12000 && !(await inSight())) await wait(50)
    console.log('LOOK rejoin', what, (await inSight()) ? `word in sight after ${Date.now() - t} ms` : 'NOT in sight in 12 s', page.url().split('#')[1])
  }
  await page.getByRole('button', { name: /^View/ }).click()
  await until('translation opened')
  await page.getByRole('button', { name: /^View/ }).click()
  await until(`words opened, ${refused} requests refused`)
  await shot('words')
  await page.mouse.move(200, 400)
  for (const far of [900, 6000, -4000]) {
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, far / 6)
      await wait(60)
    }
    console.log('LOOK rejoin away', far, 'in sight', await inSight(), page.url().split('#')[1])
    await until(`after scrolling ${far}`)
  }
  await shot('back')
  // Swiped to other pages in the printed view, then another view asked for.
  await page.getByRole('button', { name: /^View/ }).click()
  await wait(1500)
  await go('#/2/mushaf/156', 2500)
  await page.getByRole('button', { name: /^View/ }).click()
  await until('from page 156 into translation')
})
// The two long lists, flicked: every frame, and whether the rows line up.
await open('lists', 390, 844, 'light', {}, async (page, go, shot) => {
  const cdp = await page.context().newCDPSession(page)
  const flicked = async (what, box, across, rows) => {
    for (const rate of [1, 5]) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate })
      await page.evaluate(() => {
        window.ticks = []
        window.going = true
        const f = (t) => (window.ticks.push(t), window.going && requestAnimationFrame(f))
        requestAnimationFrame(f)
      })
      await wait(1500)
      // What the same screen costs with nobody touching it.
      const still = await page.evaluate(() => { const g = window.ticks.slice(1).map((x, i) => x - window.ticks[i]).sort((a, b) => b - a); window.ticks = []; return g.slice(0, 3).map(Math.round) + ' of ' + g.length })
      const b = await page.locator(box).first().boundingBox()
      const [x, y] = [b.x + b.width / 2, Math.min(b.y + b.height / 2, 600)]
      for (let i = 0; i < 6; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [across ? { x: x + k * 25, y } : { x, y: y - k * 40 }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await wait(200)
      }
      await wait(1500)
      console.log('LOOK lists', what, `slowed ${rate}x`, `untouched ${still},`, await page.evaluate((rows) => {
        window.going = false
        const g = window.ticks.slice(1).map((x, i) => x - window.ticks[i]).sort((a, b) => b - a)
        const r = [...document.querySelectorAll(rows)].map((e) => e.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth)
        return `longest frames ${g.slice(0, 4).map(Math.round)}, over 50 ms ${g.filter((x) => x > 50).length}, heights ${[...new Set(r.map((x) => Math.round(x.height)))]}, tops ${[...new Set(r.map((x) => Math.round(x.top)))].slice(0, 4)}, lefts ${[...new Set(r.map((x) => Math.round(x.left)))].slice(0, 5)}`
      }, rows))
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    // What the time goes on, once more from where it lies.
    await page.context().browser().startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-v8.cpu_profiler'] })
    const b = await page.locator(box).first().boundingBox()
    const [x, y] = [b.x + b.width / 2, Math.min(b.y + b.height / 2, 600)]
    for (let i = 0; i < 3; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [across ? { x: x - k * 25, y } : { x, y: y + k * 40 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await wait(200)
    }
    await wait(800)
    const all = JSON.parse((await page.context().browser().stopTracing()).toString()).traceEvents
    const sum = {}
    for (const e of all) if (e.ph === 'X' && e.dur > 8000) {
      const s = (sum[`${e.name} ${e.args?.data?.type ?? e.args?.data?.functionName ?? ''}`] ??= [0, 0, 0])
      s[0]++
      s[1] += e.dur / 1000
      s[2] = Math.max(s[2], e.dur / 1000)
    }
    for (const [n, [c, t, m]] of Object.entries(sum).sort((a, b) => b[1][1] - a[1][1]).slice(0, 9)) console.log('LOOK lists', what, 'cost', n, c, 'times', Math.round(t), 'ms, longest', Math.round(m))
    await shot(what)
  }
  await go('#/2/reciter/qdc-afasy', 3000)
  await page.locator('.sh-surah').first().click()
  await wait(1500)
  await go('#/2/player', 3000)
  await page.getByRole('button', { name: 'Surahs and what plays next' }).click()
  await wait(1200)
  await flicked('up next', '.sh-sheet-body', false, '.pl-q')
  await go('#/2/mushaf/50', 5000)
  await page.locator('.rd-where').first().click()
  await wait(1500)
  await flicked('surah row', '.rd-row-pages', true, '.rd-row-pages b')
  await page.getByRole('button', { name: /Search the list/ }).click()
  await wait(1200)
  await flicked('surah list', '.gt-list', false, '.gt-row')
})
// The graphics taken away, as an iPhone does: the scene comes back by itself, and its light has no edges.
for (const scheme of ['light', 'dark'])
  await open(`scene-lost-${scheme}`, 393, 852, scheme, {}, async (page, go, shot) => {
    const drawn = () => page.evaluate(() => {
      const c = document.querySelector('.hr-canvas')
      if (!c) return 'no scene'
      const d = document.createElement('canvas')
      d.width = d.height = 60
      const x = d.getContext('2d')
      x.drawImage(c, 0, 0, 60, 60)
      return `${x.getImageData(0, 0, 60, 60).data.filter((v, i) => i % 4 === 3 && v > 20).length} of 3600 drawn`
    })
    for (const w of ['Makkah', 'Madinah']) {
      await page.locator('.hs-toggle button', { hasText: w }).click()
      await wait(5000)
      await shot(w)
      const was = await drawn()
      await page.evaluate(() => document.querySelector('.hr-canvas').getContext('webgl').getExtension('WEBGL_lose_context').loseContext())
      await wait(100)
      const gone = await drawn()
      await shot(`${w}-gone`)
      await wait(6000)
      console.log('LOOK scene lost', scheme, w, was, '| taken:', gone, '| after 6 s:', await drawn(), '| still picture', await page.locator('.hr-scene-still').count())
      await shot(`${w}-back`)
    }
  })
// Zooming out in every awkward moment: the page not here yet, still running from a flick, or just swiped to. Never an empty page.
await open('zoom-blank', 390, 844, 'light', { [key('v2-reader')]: JSON.stringify({ view: 'verses', verseSize: 40 }) }, async (page, go, shot) => {
  const cdp = await page.context().newCDPSession(page)
  let slow = 0
  await page.route('**/verses/by_page/**', async (r) => { if (slow) await wait(slow); await r.continue().catch(() => {}) })
  const touch = (type, touchPoints = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pinch = async (from, to) => {
    const at = (g) => [{ x: 195 - g / 2, y: 420, id: 0 }, { x: 195 + g / 2, y: 422, id: 1 }]
    await touch('touchStart', at(from))
    for (let i = 1; i <= 12; i++) { await touch('touchMove', at(from + ((to - from) * i) / 12)); await wait(16) }
    await touch('touchEnd')
  }
  const flick = async (dx, dy, n = 1) => {
    for (let i = 0; i < n; i++) {
      await touch('touchStart', [{ x: 150, y: 560 }])
      for (let k = 1; k <= 6; k++) await touch('touchMove', [{ x: 150 + dx * k, y: 560 + dy * k }])
      await touch('touchEnd')
      await wait(70)
    }
  }
  const seen = () => page.evaluate(() => {
    const b = document.querySelector('.rd-page').getBoundingClientRect()
    const words = [...document.querySelectorAll('.rd-page [data-k]')].filter((e) => {
      const r = e.getBoundingClientRect()
      return r.width && r.bottom > b.top && r.top < b.bottom && r.left >= -2 && r.right <= innerWidth + 2 && getComputedStyle(e).visibility === 'visible'
    }).length
    return { words, view: JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('v2-reader')))).view, at: location.hash.slice(11), print: !!document.querySelector('.rd-page > .qf:not(.pg-held, .pg-side, .qf-loading)'), scroll: document.querySelector('.rd-page').scrollTop, stuck: document.querySelector('.rd-page').style.cssText }
  })
  const say = async (what) => {
    const all = []
    for (const ms of [120, 400, 900, 5000]) { await wait(ms); all.push(await seen()) }
    console.log('LOOK zoom-blank', what, all.every((x) => x.words > 5) ? 'never empty' : 'EMPTY', what.startsWith('larger') || all.at(-1).print ? 'and zoomed' : 'NOT ZOOMED', JSON.stringify(all.map((x) => x.words)), JSON.stringify(all.at(-1)))
  }
  const large = async (n) => { await page.evaluate(([k]) => { const v = JSON.parse(localStorage.getItem(k)); return v }, [key('v2-reader')]); await go(`#/2/mushaf/${n}`, 2500); if ((await seen()).view === 'page') { await pinch(80, 240); await wait(1500) } }
  await large(215)
  slow = 4000
  await flick(30, 0)
  await wait(150)
  await pinch(300, 40)
  await wait(100)
  await shot('not here yet')
  await say('page not here yet')
  slow = 0
  await wait(3000)
  for (const [what, before] of [['running from a flick', () => flick(0, -60, 2)], ['running back', () => flick(0, 60, 2)], ['just swiped', () => flick(30, 0, 1)]]) {
    await large(220)
    await wait(1200)
    await before()
    await pinch(300, 40)
    await say(what)
    await shot(what)
  }
  // From the printed page: five fast swipes, then larger and back.
  await large(229)
  await pinch(300, 40)
  await wait(1500)
  await go('#/2/mushaf/230', 3000)
  await flick(30, 0, 5)
  await pinch(80, 260)
  await say('larger after five swipes')
  await pinch(300, 40)
  await say('and back')
  await shot('after swipes')
})
// Read is lit on a recording timed to its words, and only there.
for (const scheme of ['light', 'dark'])
  await open(`read-lit-${scheme}`, 390, 844, scheme, {}, async (page, go, shot) => {
    for (const who of ['qdc-husary', 'maasrawi-khalaf']) {
      await go(`#/2/reciter/${who}`, 3000)
      await page.locator('[data-warm]').first().click()
      await wait(1500)
      await go('#/2/player', 4000)
      await shot(who)
      console.log('LOOK read-lit', scheme, who, await page.locator('.pl-lit').count(), await page.locator('.pl-sub, .pl h1').first().innerText().catch(() => ''))
    }
  })
// Two real fingers on the page: apart for larger ayahs, together for the printed page again. The word between them stays.
await open('pinch', 390, 844, 'light', {}, async (page, go, shot) => {
  await go('#/2/mushaf/50', 5000)
  const cdp = await page.context().newCDPSession(page)
  const [x, y] = [195, 400]
  const pinch = async (from, to, what, held, slow) => {
    const at = (g) => [{ x: x - g / 2, y, id: 0 }, { x: x + g / 2, y: y + 2, id: 1 }]
    const word = () => page.evaluate(([x, y]) => { const e = [0, 14, -14, 28, -28].map((d) => document.elementFromPoint(x, y + d)?.closest('[data-k]')).find(Boolean); if (!e) return null; const b = e.getBoundingClientRect(); return [e.dataset.k, Math.round(b.top + b.height / 2)] }, [x, y])
    const was = await word()
    // The size of the letters as seen in every frame: the largest jump between two, and the longest frame.
    await page.evaluate(() => {
      const el = document.querySelector('.rd-page')
      const all = (window.sizes = [])
      window.sizing = true
      const f = (t) => {
        const p = JSON.parse(localStorage.getItem('mushaf-preview:v2-reader') ?? '{}')
        all.push([t, (p.view === 'verses' ? p.verseSize : 26 / 1.2) * new DOMMatrix(getComputedStyle(el).transform).a])
        if (window.sizing) requestAnimationFrame(f)
      }
      requestAnimationFrame(f)
    })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from).slice(0, 1) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) })
    for (let i = 1; i <= 30; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + ((to - from) * i) / 30) })
      await wait(16)
    }
    if (held) await shot(`${what}, fingers down`)
    const kept = await word()
    if (slow) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 5 })
      await page.context().browser().startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-v8.cpu_profiler'] })
    }
    await page.evaluate(() => (window.lifted = performance.now()))
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const flying = await page.evaluate(() => document.querySelector('.rd-page').getAnimations({ subtree: true }).filter((a) => a.effect.getKeyframes().some((k) => /translate/.test(k.transform))).length)
    if (held) for (let i = 0; i < 3; i++) await shot(`${what}, let go ${i}`)
    await wait(1500)
    if (slow) {
      // What the wait is made of: every step on the app's own thread over 4 ms, in order from the lift.
      const all = JSON.parse((await page.context().browser().stopTracing()).toString()).traceEvents
      const main = all.filter((e) => e.ph === 'X' && e.dur > 4000 && !/RunTask|Rasterize|Raster|ImageDecode|V8.GC/.test(e.name)).sort((a, b) => a.ts - b.ts)
      for (const e of main.slice(0, 45)) console.log('LOOK cost', Math.round((e.ts - main[0].ts) / 1000), e.name, Math.round(e.dur / 1000), 'ms', e.args?.data?.functionName ?? e.args?.data?.type ?? '', e.args?.elementCount ?? e.args?.beginData?.dirtyObjects ?? '')
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    }
    await shot(what)
    const now = await page.evaluate((k) => ({
      ...(({ view, verseSize }) => ({ view, verseSize }))(JSON.parse(localStorage.getItem('mushaf-preview:v2-reader') ?? '{}')),
      page: location.hash, whole: visualViewport.scale, left: document.querySelector('.rd-page').style.transform,
      top: k && Math.round(document.querySelector(`.rd-page [data-k="${k}"]`)?.getBoundingClientRect().top ?? -1),
    }), was?.[0])
    const smooth = await page.evaluate(() => {
      window.sizing = false
      const s = window.sizes
      const jump = Math.max(...s.slice(1).map((x, i) => Math.abs(x[1] / s[i][1] - 1)))
      return `${s.length} frames, largest jump ${(jump * 100).toFixed(1)}%, longest frame ${['fingers down', 'let go'].map((k, up) => `${k} ${Math.round(Math.max(0, ...s.slice(1).map((x, i) => (+(x[0] > window.lifted) === up ? x[0] - s[i][0] : 0))))}`).join(', ')} ms, card open ${!![...document.querySelectorAll('[role=dialog]')].find((e) => e.getBoundingClientRect().height)}, words still flying ${document.querySelector('.rd-page').getAnimations({ subtree: true }).filter((a) => a.effect.getKeyframes().some((k) => /translate/.test(k.transform))).length}, pages left over ${document.querySelectorAll('.rd-page').length - 1}`
    })
    const end = kept && await page.evaluate((k) => { const b = document.querySelector(`.rd-page [data-k="${k}"]`)?.getBoundingClientRect(); return b && Math.round(b.top + b.height / 2) }, kept[0])
    console.log('LOOK pinch', what, smooth, `flew ${flying}, word at lift ${kept}, after ${end}`, '|', 'word', JSON.stringify(was), JSON.stringify(now))
  }
  await pinch(80, 130, 'a little apart')
  await pinch(60, 300, 'far apart')
  await page.evaluate(() => (document.querySelector('.rd-page').scrollTop += 900))
  await wait(600)
  await pinch(200, 150, 'a little together')
  await pinch(320, 60, 'together')
  await pinch(200, 100, 'together on the printed page')
  // Seen while held, which stops the frames: so not measured above.
  await pinch(100, 200, 'held apart', true)
  await pinch(200, 110, 'held together', true)
  await pinch(100, 200, 'apart again')
  await wait(1200)
  // The printed page beneath must be the very size it is shown at, or it is measured a second time as it appears.
  const sizes = () => page.evaluate(() => { const q = document.querySelector('.rd-page > .qf:not(.pg-side)'); return JSON.stringify([['.rd-page', '.rd-top', '.rd-tools', '.rd-pill'].map((c) => { const b = document.querySelector(c)?.getBoundingClientRect(); return b && [c, Math.round(b.top), Math.round(b.height)] }), q?.className, q?.clientWidth, q?.clientHeight, q?.style.fontSize, ...[...(q?.querySelectorAll('.qf-line[data-row]') ?? [])].slice(0, 5).map((l) => [l.lastElementChild?.className, l.lastElementChild?.offsetWidth, l.lastElementChild?.offsetHeight])]) })
  console.log('LOOK held', await sizes())
  await page.evaluate(() => { const q = document.querySelector('.rd-page > .qf'); window.refits = 0; if (q) new MutationObserver((m) => { if (m.some((x) => String(x.oldValue).includes('qf-measure'))) window.refits++ }).observe(q, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }) })
  await pinch(200, 110, 'together, a slow phone', false, true)
  console.log('LOOK shown', await sizes(), 'measured again', await page.evaluate(() => window.refits))
})
// Tafsir: from an ayah's menu, in Arabic and in English.
for (const [w, h, scheme] of [[390, 844, 'light'], [390, 844, 'dark'], [1366, 768, 'light']])
  await open(`tafsir-${w}-${scheme}`, w, h, scheme, { [key('v2-reader')]: JSON.stringify({ view: 'translation' }) }, async (page, go, shot) => {
    await go('#/2/mushaf/2', 5000)
    await page.locator('.vs-more').nth(2).click()
    await wait(600)
    await shot('menu')
    await page.getByRole('button', { name: 'Tafsir' }).click()
    for (const id of ['en-kathir', 'en-maarif', 'ar-mokhtasar', 'ar-kathir']) {
      await page.locator('.tf-pick').selectOption(id)
      await wait(3500)
      console.log('LOOK tafsir', w, id, (await page.locator('.tf-text').innerText()).length, 'letters;', (await page.locator('.tf-by').innerText()).slice(0, 90))
      console.log('LOOK tafsir', w, id, 'text over the credit by', await page.evaluate(() => Math.round(document.querySelector('.tf-text').lastElementChild.getBoundingClientRect().bottom - document.querySelector('.tf-by').getBoundingClientRect().top)), 'px')
      if (/en-kathir|ar-mokhtasar|ur-/.test(id)) await shot(id)
    }
    await page.getByRole('button', { name: 'Next ayah' }).click()
    await wait(2500)
    console.log('LOOK tafsir next', await page.locator('.sh-sheet h2').innerText())
  })
for (const script of ['indopak', 'amiri', 'tajweed'])
  await open(script, 1920, 945, 'light', { [key('v2-script')]: script }, async (page, go, shot) => {
    await go('#/2/mushaf/2', 5000)
    console.log('LOOK', script, await spread(page))
    await shot('pages')
    await page.keyboard.press('ArrowLeft')
    await wait(4000)
    console.log('LOOK', script, 'turned', await spread(page))
    await shot('turned')
  })
// Both pages of an opening wait together while a voice is followed, with and without "Dim all but the line being read".
for (const focus of [false, true])
  await open(focus ? 'follow-focus' : 'follow', 1920, 945, 'light', { [key('v2-reader')]: JSON.stringify({ focus }) }, async (page, go, shot) => {
    await go('#/2/reciter/qdc-afasy')
    await page.locator('.sh-surah').first().click()
    await wait(1500)
    await go('#/2/mushaf/1', 5000)
    const ink = await page.evaluate(() => {
      const row = document.querySelector('.qf:not(.pg-side) > .qf-row:not([data-now])')
      return `words ahead ${[...new Set([...document.querySelectorAll('.qf:not(.pg-side) > .qf-row:not([data-now]) > .qf-ahead')].map((e) => +getComputedStyle(e).opacity * +getComputedStyle(e.parentElement).opacity))]}, other lines ${row && getComputedStyle(row).opacity}`
    })
    console.log('LOOK follow, focus', focus, await spread(page), ink)
    await shot('playing')
  })
// The Go to list scrolls up and down only, on every tab.
for (const [who, scheme, id] of [['takes-light', 'light', 'husary'], ['takes-dark', 'dark', 'maasrawi']])
  await open(who, 393, 852, scheme, {}, async (page, go, shot) => {
    await go('#/2/reciter/' + id, 2500)
    await page.locator('.rc-take-now').scrollIntoViewIfNeeded()
    await shot('page')
    await page.locator('.rc-take-now').click()
    await wait(1000)
    await shot('sheet')
    const to = page.locator('.rc-reader button[aria-pressed=false]').first()
    console.log('LOOK', who, 'pick', await to.innerText())
    await to.click()
    await wait(1200)
    console.log('LOOK', who, 'now', await page.locator('.rc-take-now b').innerText(), page.url().split('#')[1], 'sheet left', await page.locator('.sh-sheet').count())
  })
await open('goto', 390, 844, 'light', {}, async (page, go, shot) => {
  await go('#/2/mushaf/6')
  await shot('bar')
  await page.locator('.rd-list').click()
  await wait(900)
  for (const tab of [0, 1, 2]) {
    await page.locator('.gt-tabs button').nth(tab).click()
    await wait(400)
    console.log('LOOK goto', tab, await page.evaluate(() => {
      const l = document.querySelector('.gt-list')
      l.scrollLeft = 200
      const wide = [...l.querySelectorAll('.gt-row')].filter((r) => r.getBoundingClientRect().right > l.getBoundingClientRect().right + 0.5 || r.getBoundingClientRect().left < l.getBoundingClientRect().left - 0.5).length
      return `slid ${l.scrollLeft}px, wider by ${l.scrollWidth - l.clientWidth}px, rows sticking out ${wide}`
    }))
    await shot(`tab${tab}`)
  }
  await page.getByRole('button', { name: 'Choose Mushaf' }).click()
  await wait(4000)
  await shot('mushafs')
})
for (const [n, w, h, scheme] of [['lens-phone', 390, 844, 'light'], ['lens-night', 390, 844, 'dark'], ['lens-pc', 1920, 945, 'light']])
  await open(n, w, h, scheme, {}, (page, go) => films(page, go, 'look', n, (...x) => console.log('LOOK', ...x)))
// The mini player and the dock on a computer, and the mini player under the mouse: at rest, hovered, pulled.
for (const scheme of ['light', 'dark'])
  await open(`mini-${scheme}`, 1920, 945, scheme, {}, async (page, go, shot) => {
    await go('#/2/ramadan/makkah/1440', 2000)
    await page.locator('.fd-go').click()
    await wait(1500)
    await go('#/2/haramain', 5000)
    await shot('haramain')
    await page.evaluate(() => {
      window.__drags = 0
      addEventListener('dragstart', (e) => e.defaultPrevented || window.__drags++)
    })
    const b = await page.locator('.sh-mini').boundingBox()
    const d = await page.locator('.sh-dock').boundingBox()
    const clip = { x: b.x - 160, y: b.y - 40, width: b.width + 320, height: d.y + d.height - b.y + 50 }
    const close = (what) => page.screenshot({ path: `look/mini-${scheme}-${what}.png`, clip })
    await close('rest')
    await page.mouse.move(b.x + 200, b.y + b.height / 2)
    await wait(400)
    await close('hover')
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + 200 + i * 10, b.y + b.height / 2)
    await wait(200)
    await close('pulled')
    const at = await page.evaluate(() => getComputedStyle(document.querySelector('.sh-mini')).translate)
    await page.mouse.up()
    const box = (o) => `${Math.round(o.width)}x${Math.round(o.height)} at ${Math.round(o.y)}`
    console.log('LOOK mini', scheme, 'mini', box(b), 'dock', box(d), 'pulled to', at, 'native drags', await page.evaluate(() => window.__drags))
  })
const T = JSON.stringify({ view: 'translation' })
await open('translation', 390, 844, 'dark', { [key('v2-reader')]: T }, async (page, go, shot) => {
  for (const mode of ['recite', 'hifz']) {
    await go(`#/2/${mode}/2`)
    if (mode === 'hifz') for (let i = 0; i < 4; i++) await page.locator('.vs-ar').first().click()
    await wait(500)
    await shot(mode)
    console.log('LOOK', mode, await page.evaluate(() => `${document.querySelectorAll('.vs-ayah').length} ayahs, ${document.querySelectorAll('.vs-tr').length} meanings, ${document.querySelectorAll('.rp-hidden').length} hidden words, ${document.querySelectorAll('.rp-shown').length} shown`))
  }
  // The print cannot load: its ayahs show large instead.
  await page.route(/qurancdn|quran\.foundation/, (r) => r.abort())
  await page.evaluate(() => localStorage.removeItem('mushaf-preview:v2-reader'))
  await page.reload()
  await go('#/2/mushaf/50', 3000)
  await shot('offline')
  console.log('LOOK offline', await page.evaluate(() => `${document.querySelectorAll('.vs-ayah').length} ayahs, ${document.querySelectorAll('.qf:not(.pg-side)').length} printed pages`))
})
// The reader's bars, what opens from them, and the page being recited to.
for (const [n, w, h, scheme] of [['reader', 393, 852, 'light'], ['reader-night', 393, 852, 'dark'], ['reader-small', 360, 640, 'light'], ['reader-pc', 1440, 900, 'light'], ['reader-side', 852, 393, 'light']])
  await open(n, w, h, scheme, {}, async (page, go, shot) => {
    const clipped = () => page.evaluate(() => {
      const wide = [...document.querySelectorAll('.rd-top, .rd-bar, .rd-pick, .rd-card2, .rd-page')].map((e) => [e.className.split(' ')[0], e.getBoundingClientRect()]).filter(([, b]) => b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1).map(([c, b]) => `${c} ${Math.round(b.left)}..${Math.round(b.right)} to ${Math.round(b.bottom)}`)
      const at = (q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && `${q} ${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}` }
      return [at('.rd-pill'), at('.rd-tools'), at('.rd-page > :is(.qf, .tv, .wv):not(.pg-side, .pg-held)'), at('.rd-card2'), 'out: ' + (wide.join('; ') || 'none')].join(' | ')
    })
    const say = async (what) => console.log('LOOK', n, what, await clipped())
    for (const [id, at] of [['page', 50], ['opening', 2], ['three', 604]]) {
      await go(`#/2/mushaf/${at}`, 4500)
      await shot(id)
      await say(id)
    }
    await go('#/2/mushaf/50', 2500)
    await page.locator('.rd-where').click()
    await wait(2500)
    await shot('pick-page')
    await say('pick')
    for (const by of ['Surah', 'Juz']) {
      await page.locator('.rd-by button', { hasText: by }).click()
      await wait(1200)
      await shot(`pick-${by.toLowerCase()}`)
    }
    await page.locator('.rd-where').click()
    await wait(600)
    await page.getByRole('button', { name: 'Reading settings' }).click()
    await wait(700)
    await shot('card')
    await say('card')
    await page.locator('.rd-card2 .rc-row', { hasText: 'Theme' }).click()
    await wait(500)
    await shot('card-themes')
    await page.getByRole('button', { name: 'Reading settings' }).click()
    await wait(400)
    await page.getByRole('button', { name: /^View/ }).click()
    await wait(3000)
    await shot('translation')
    await say('translation')
    await page.getByRole('button', { name: /^View/ }).click()
    await wait(3500)
    await shot('words')
    await say('words')
    await page.getByRole('button', { name: /^View/ }).click()
    await go('#/2/hifz/50', 2500)
    await shot('hifz')
    await say('hifz')
    // Turning a page: how long the new one takes to be there with its words, and how the turn looks half way.
    await go('#/2/mushaf/50', 4500)
    const turned = (act) => page.evaluate(() => { window.__t0 = performance.now(); window.__was = location.hash }).then(act).then(() => page.waitForFunction(() => location.hash !== window.__was && document.querySelector('.qf:not(.pg-side):not(.qf-left *) [data-k]') && Math.round(performance.now() - window.__t0), null, { timeout: 8000, polling: 'raf' })).then((h) => h.jsonValue())
    console.log('LOOK recite turn by key', n, await turned(() => page.keyboard.press('ArrowLeft')).catch((e) => e.message.split('\n')[0]), 'ms')
    await wait(120)
    await shot('turn')
    await wait(1500)
    // Colours, the cursor and the reading options.
    const settings = page.getByRole('button', { name: 'Reading settings' })
    await settings.click()
    await wait(500)
    const row = (text) => page.locator('.rd-card2 .rc-row:visible', { hasText: text }).click()
    const back = async () => (await page.getByRole('button', { name: 'Back', exact: true }).last().click(), await wait(500))
    await row('Reading and Screen')
    await wait(600)
    await shot('card-screen')
    await page.getByRole('tab', { name: 'Glow' }).click()
    await page.locator('.rd-card2 input[aria-labelledby="rc-hide"]').click({ force: true })
    await back()
    await row('Arabic font')
    await wait(500)
    await shot('card-script')
    await back()
    await page.getByRole('tab', { name: 'Translation' }).click()
    await wait(600)
    await row('Translation')
    await wait(500)
    await shot('card-meaning')
    await back()
    await page.getByRole('tab', { name: 'Reading' }).click()
    await wait(600)
    await row('Theme')
    await wait(400)
    await page.getByRole('radio', { name: 'Rose' }).first().click()
    await row('Ink and cursor')
    await wait(400)
    await page.getByRole('radio', { name: 'Blue' }).last().click()
    await wait(600)
    await shot('card-custom')
    await settings.click()
    await wait(700)
    await shot('custom')
  })
for (const lang of ['ar', 'ur'])
  await open(`lang-${lang}`, 393, 852, 'light', { [key('v2-lang')]: lang }, async (page, go, shot) => {
    for (const [id, hash] of [['home', '#/2'], ['listen', '#/2/library'], ['haramain', '#/2/haramain'], ['settings', '#/2/settings'], ['reciter', '#/2/reciter/qdc-afasy'], ['me', '#/2/me'], ['search', '#/2/search'], ['salah', '#/2/salah'], ['ramadans', '#/2/library/makkah'], ['archive', '#/2/ramadan/makkah/1440'], ['imams', '#/2/haramain/imams'], ['exam', '#/2/challenge'], ['recite', '#/2/recite/50']]) {
      await go(hash, 2500)
      await shot(id)
    }
    await go('#/2/mushaf/50', 4000)
    await page.locator('.rd-tools button').nth(1).click()
    await wait(900)
    await shot('card')
  })
// A sheet over a white page in the dark theme, as on the owner's iPhone: solid, its heading readable, one button.
for (const [name, scheme, lang] of [['sheet-dark', 'dark', 'en'], ['sheet-light', 'light', 'en'], ['sheet-ar', 'dark', 'ar']])
  await open(name, 393, 852, scheme, { [key('v2-paper')]: 'white', [key('v2-lang')]: lang, [key('v2-hifz-beta-seen')]: '' }, async (page, go, shot) => {
    await go('#/2/hifz/1', 4000)
    await shot('beta')
    console.log('LOOK', name, JSON.stringify(await page.evaluate(() => {
      const s = document.querySelector('.sh-sheet')
      const pane = s.querySelector('.g-pane > i') ?? s
      return { heading: getComputedStyle(s.querySelector('h2')).color, ground: getComputedStyle(pane).backgroundImage, blur: getComputedStyle(pane).backdropFilter, buttons: s.querySelectorAll('button').length }
    })))
    await page.locator('.sh-sheet-close').click()
    await wait(900)
    console.log('LOOK', name, 'closed', !(await page.locator('.sh-sheet').count()), 'kept', await page.evaluate((k) => localStorage.getItem(k), key('v2-hifz-beta-seen')))
    await go('#/2/mushaf/50', 3000)
    await page.locator('.rd-list').click()
    await wait(1200)
    await shot('goto')
    const shut = await page.evaluate(() => {
      const out = []
      for (let e = document.querySelector('.sh-sheet .g-pane > i')?.parentElement; e && e !== document.body; e = e.parentElement) {
        const s = getComputedStyle(e)
        const fades = e.getAnimations().some((a) => a.effect.getKeyframes().some((k) => 'opacity' in k))
        if (s.opacity !== '1' || s.filter !== 'none' || s.mixBlendMode !== 'normal' || fades) out.push(e.className)
      }
      return out
    })
    console.log('LOOK', name, shut.length ? `FAIL the sheet's glass is shut off from the page by ${shut}` : 'the glass sees the page')
    if (shut.length) process.exitCode = 1
  })
// The welcome from Settings, the note on Hifz, the report, what is ready offline; on an ordinary phone and the smallest.
for (const [name, w, h, scheme, lang] of [['fresh-dark', 393, 852, 'dark', 'en'], ['fresh-ar', 393, 852, 'light', 'ar'], ['fresh-ar-small', 320, 568, 'dark', 'ar'], ['safari-fresh', 375, 667, 'light', 'en']])
  await open(name, w, h, scheme, { [key('v2-lang')]: lang, [key('v2-hifz-beta-seen')]: '' }, async (page, go, shot) => {
    await go('#/2/settings', 2000)
    await page.locator('.st-voice').scrollIntoViewIfNeeded()
    await shot('offline')
    const rows = page.locator('button.st-go')
    await rows.nth(1).click()
    await wait(900)
    await shot('report')
    await page.keyboard.press('Escape')
    await wait(700)
    await rows.nth(0).click()
    await wait(1600)
    for (const n of ['hello', 'look', 'mushaf', 'wants', 'recite', 'years', 'gift']) {
      await wait(n === 'mushaf' ? 3000 : n === 'years' ? 3500 : 900)
      await shot(n)
      if (n === 'recite') await page.locator('.hi-row .hi-skip').last().click()
      else await page.locator('.hi-go').click()
    }
    await go('#/2/hifz/604', 4000)
    await shot('beta')
  })
// Mistakes kept until they are mended: on the page, in the list, in the history.
const DAY = 864e5
const KEPT = {
  '2:255': { page: 42, slips: [{ at: Date.now() - 3 * DAY, w: [6], v: [] }, { at: Date.now() - 4e6, w: [12, 13], v: [20] }], right: [Date.now() - 3e6], fixed: [] },
  '2:256': { page: 42, slips: [{ at: Date.now() - 2 * DAY, w: [4], v: [] }], right: [], fixed: [] },
  '1:7': { page: 1, slips: [{ at: Date.now() - 6 * DAY, w: [], v: [3] }], right: [1, 2, 3], fixed: [Date.now() - 5 * DAY] },
}
for (const [name, scheme, lang] of [['kept-light', 'light', 'en'], ['kept-dark', 'dark', 'en'], ['kept-ar', 'light', 'ar']])
  await open(name, 393, 852, scheme, { [key('v2-lang')]: lang, [key('v2-mistakes')]: JSON.stringify(KEPT) }, async (page, go, shot) => {
    await go('#/2/me', 2500)
    await shot('me')
    await go('#/2/mistakes', 2500)
    await shot('list', true)
    await page.locator('.mk-tabs button').nth(1).click()
    await wait(500)
    await shot('history', true)
    await go('#/2/recite/42', 4000)
    await shot('page')
    await page.locator('.rp-saved').first().click()
    await wait(700)
    await shot('why')
    await go('#/2/hifz/42', 3500)
    if (await page.locator('.pg-why').count()) throw new Error('a card from Recite stands over the hidden page')
    await shot('hifz')
  })
// To the reader and back while the dock's glass is still on its way: no glass may be left standing on the bar.
await open('dock-return', 393, 852, 'light', {}, async (page, go, shot) => {
  await wait(1500)
  for (const [i, off] of [0, 150, 350].entries()) {
    await go('#/2/mushaf/50', 2500 + off)
    await go('#/2', 250)
    await shot(`${i}-early`)
    await wait(1600)
    await shot(`${i}-late`)
    console.log('LOOK recite dock', i, await page.evaluate(() => {
      const c = document.querySelector('.sh-dock canvas')
      const d = c && c.width ? c.getContext('2d').getImageData(0, 0, c.width, c.height).data : []
      return `painted ${d.filter((v, k) => k % 4 === 3 && v > 8).length} of ${d.length / 4}, moving ${'glassMoving' in document.querySelector('.sh-dock').dataset}`
    }))
  }
})
// Every word on some pages, large: does the glass hold all of it?
await open('glass-fit', 393, 852, 'light', { [key('v2-reader')]: JSON.stringify({ view: 'translation' }) }, async (page, go, shot) => {
  await go('#/2/reciter/burhaji-nabawi', 3000)
  await page.locator('.sh-surah').nth(11).click()
  await wait(3000)
  await go('#/2/mushaf/235', 5000)
  for (let i = 0; i < 24; i++) {
    await wait(700)
    if (i % 3 === 0) await shot(`${i}`)
    console.log('LOOK recite fit', i, await page.evaluate(() => {
      const b = document.querySelector('.pg-page .bubble:not(.gone)')?.getBoundingClientRect(), w = document.querySelector('.pg-page .rp-now')
      if (!b || !w) return 'none'
      const r = w.getBoundingClientRect()
      return `${w.dataset.k} glass ${[b.x, b.y, b.width, b.height].map(Math.round)} word ${[r.x, r.y, r.width, r.height].map(Math.round)} gone ${document.querySelectorAll('.bubble.gone').length}`
    }))
  }
})
// Reading along with a reciter, in each view: the page being read, and the one after it.
for (const [who, surah, at] of [['qdc-afasy', 1, 1], ['qdc-afasy', 42, 483], ['burhaji-nabawi', 42, 483]])
await open(`follow-views-${who}-${surah}`, 393, 852, 'light', {}, async (page, go, shot) => {
  await go(`#/2/reciter/${who}`, 3000)
  await page.locator('.sh-surah').nth(surah - 1).click()
  await wait(4000)
  await shot('pressed')
  await go(`#/2/mushaf/${at}`, 6000)
  await page.mouse.move(200, 400)
  await page.mouse.wheel(0, 600)
  await wait(400)
  console.log('LOOK recite locked', await page.evaluate(() => `scrolled ${scrollY} + ${document.querySelector('.rd-page').scrollTop}, page ${document.documentElement.scrollHeight} in ${innerHeight}`))
  for (const v of ['page', 'translation', 'words']) {
    await shot(v)
    console.log('LOOK recite follow', who, surah, v, await page.evaluate(() => JSON.stringify({ at: location.hash, glass: document.querySelectorAll('.pg-page .bubble:not(.gone)').length, blue: document.querySelectorAll('.pg-page .rp-read').length, ahead: document.querySelectorAll('.pg-page :is(.qf-ahead, .wv-ahead, .rp-ahead)').length })))
    await page.getByRole('button', { name: /^View/ }).click()
    await wait(6000)
  }
})
// A surah that starts half way down its page, its first word being read as the view changes: it must be in sight at once.
for (const kind of ['', 'safari-'])
await open(`${kind}switch-view`, 393, 852, 'light', {}, async (page, go, shot) => {
  await go('#/2/reciter/burhaji-nabawi', 3000)
  await page.locator('.sh-surah').nth(6).click()
  await wait(2500)
  await go('#/2/mushaf/151', 2500)
  for (const v of ['page', 'translation', 'words']) {
    for (const ms of [1200, 1500]) {
      await wait(ms)
      await shot(`${v}-${ms}`)
      console.log('LOOK recite switch', kind, v, ms, await page.evaluate(() => {
        const b = document.querySelector('.pg-page .bubble:not(.gone)')?.getBoundingClientRect()
        return `at ${document.querySelector('audio')?.currentTime} glass ${b && [b.x, b.y, b.width, b.height].map(Math.round)}`
      }))
    }
    await page.getByRole('button', { name: /^View/ }).click()
  }
  for (let i = 0; i < 5; i++) {
    await wait(3000)
    await shot(`later-${i}`)
  }
})
// Reciting page 50 while another page is open: the listener finds the place, and the glass must be there with the page.
await open('recite-moved', 393, 852, 'light', {}, async (page, go, shot) => {
  await go('#/2/recite/300', 4000)
  await page.getByRole('button', { name: 'Recite', exact: true }).click()
  await wait(1500)
  await page.getByRole('button', { name: 'Recite', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('.rd-recite')?.disabled, null, { timeout: 180000 })
  await page.getByRole('button', { name: 'Recite', exact: true }).click()
  let was = ''
  const from = Date.now()
  while (Date.now() - from < 32000) {
    const now = await page.evaluate(() => `${location.hash} glass ${document.querySelectorAll('.pg-page .bubble:not(.gone)').length}`)
    if (now !== was) {
      console.log('LOOK recite moved', Date.now() - from, now)
      await shot(`${Math.round((Date.now() - from) / 100)}`)
    }
    was = now
    await wait(100)
  }
})
// How many taps on View come first: none is the printed page, one the translation, two the words.
for (const [name, scheme, taps, hifz] of [['recite', 'light', 0], ['recite-dark', 'dark', 0], ['recite-words', 'light', 2], ['recite-words-dark', 'dark', 2], ['recite-tr', 'light', 1], ['hifz-page', 'light', 0, 1], ['hifz-tr', 'light', 1, 1], ['hifz-words', 'dark', 2, 1]])
await open(name, 393, 852, scheme, {}, async (page, go, shot) => {
  await go('#/2/mushaf/50', 4000)
  for (let i = 0; i < taps; i++) {
    await page.getByRole('button', { name: /^View/ }).click()
    await wait(2500)
  }
  if (hifz) await go('#/2/hifz/50', 3000)
  await page.getByRole('button', { name: 'Recite', exact: true }).click()
  await wait(1500)
  await shot('ask')
  await page.getByRole('button', { name: 'Recite', exact: true }).click()
  // The first time the model comes down; then the tap that listens.
  await page.waitForFunction(() => !document.querySelector('.rd-recite')?.disabled, null, { timeout: 180000 })
  await page.getByRole('button', { name: 'Recite', exact: true }).click()
  for (let i = 0; i < (name === 'recite' ? 9 : 5); i++) {
    await wait(3000)
    await shot(`on-${i}`)
    console.log('LOOK recite', i, await page.evaluate(() => `${location.hash} ${document.querySelector('.rd-where')?.innerText.replace(/\s+/g, ' ')} | word ${document.querySelector('.qf-row [data-now], .qf-row .on')?.getAttribute('data-k')} | stop ${!!document.querySelector('.listen-pill')}`))
  }
  // The glass between words: how many places it was drawn in over four seconds, and how many lines it changed.
  console.log('LOOK recite glass', name, await page.evaluate(() => new Promise((done) => {
    const at = new Set(), made = new Set(), t0 = performance.now()
    const look = () => {
      const b = document.querySelector('.pg-page .bubble:not(.gone)')
      if (b) at.add(getComputedStyle(b).transform), made.add(b)
      performance.now() - t0 < 4000 ? requestAnimationFrame(look) : done(`${at.size} places, ${made.size} lines, ${document.querySelectorAll('.pg-page .rp-read, .pg-page .qf-ahead, .pg-page .wv-ahead, .pg-page .rp-ahead').length} words tinted or waiting`)
    }
    look()
  })))
  await page.locator('.listen-pill').first().click({ timeout: 5000 })
  await wait(900)
  await shot('over')
})
// Words fading on the printed page: on a sheet of their own (as while they fade) they must show all the ink they show without.
await open('safari-fade', 390, 844, 'light', {}, async (page, go) => {
  const shotAt = async (css) => {
    const tag = await page.addStyleTag({ content: css })
    await wait(700)
    const png = (await page.screenshot()).toString('base64')
    await tag.evaluate((e) => e.remove())
    return png
  }
  const still = '.qf-line > .qf-w { opacity: 0.6 !important; transition: none !important; }'
  const lost = (a, b) =>
    page.evaluate(async ([a, b]) => {
      const [x, y] = await Promise.all([a, b].map(async (s) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + s
        await img.decode()
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d')
        c.drawImage(img, 0, 0)
        return c.getImageData(0, 0, img.width, img.height).data
      }))
      let ink = 0, gone = 0
      for (let i = 1; i < x.length; i += 4) if (x[i] < 170) (ink++, y[i] - x[i] > 40 && gone++)
      return { ink, gone }
    }, [a, b])
  for (const n of [3, 50, 255, 582]) {
    await go('#/2/mushaf/' + n, 5000)
    const plain = await shotAt(still)
    const again = await shotAt(still)
    const own = await shotAt(still + '.qf-line > .qf-w { will-change: opacity; }')
    const bare = await shotAt(still + '.qf-line > .qf-w { will-change: opacity; } .qf-w::before { display: none !important; }')
    console.log('LOOK safari-fade', n, await page.locator('.qf:not(.pg-side) .qf-w').count(), 'words; same twice', JSON.stringify(await lost(plain, again)), 'now', JSON.stringify(await lost(plain, own)), 'before the fix', JSON.stringify(await lost(plain, bare)))
  }
})
await safari?.close()
await browser.close()
server.close()
