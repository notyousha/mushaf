// That moving about the app is smooth, in a real browser (CI, workflow Look): Back returns to the place left, a tap
// during a screen change counts, a face flies to its page, slides run off the main thread, a pull does not redraw the app.
import { settled } from './lib/settled.mjs'
import { chromium, devices } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4175, r))
mkdirSync('look', { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const page = await (await browser.newContext({ storageState: settled, ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage()
let bad = 0
page.on('pageerror', (e) => (bad++, console.log('FAIL  page error:', String(e).slice(0, 200))))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const go = async (hash, ms = 2000) => (await page.evaluate((h) => void (location.hash = h), hash), await wait(ms))
const check = async (name, run) => {
  try {
    console.log(`ok    ${name}: ${(await run()) ?? ''}`)
  } catch (e) {
    bad++
    console.log(`FAIL  ${name}: ${String(e).split('\n')[0]}`)
  }
}
const must = (x, why) => {
  if (!x) throw new Error(why)
}
await page.goto(`http://localhost:4175${BASE}#/2`)
await wait(5000)

await check('Back returns to the place left', async () => {
  await go('#/2/library/studio')
  await page.evaluate(() => scrollTo(0, 900))
  await wait(300)
  const was = await page.evaluate(() => scrollY)
  must(was > 300, `the list is only ${was} px long`)
  // From the first frame that Settings is on the screen: a slow machine may still be showing the list when `go` comes back.
  await page.evaluate(() => {
    const from = performance.now(), seen = (window.__top = { came: -1, y: [] })
    const look = () => {
      if ([...document.querySelectorAll('h1')].some((h) => h.textContent.trim() === 'Settings')) {
        if (seen.came < 0) seen.came = Math.round(performance.now() - from)
        seen.y.push(Math.round(scrollY))
      }
      if (seen.y.length < 12 && performance.now() - from < 9000) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await go('#/2/settings')
  await page.waitForFunction(() => window.__top.y.length >= 12, null, { timeout: 9000 }).catch(() => {})
  const top = await page.evaluate(() => window.__top)
  must(top.y.length, 'Settings never came')
  must(top.y.slice(1).every((y) => y === 0), `a new screen did not open at its top: came after ${top.came} ms, then ${top.y}`)
  await page.evaluate(() => history.back())
  await wait(1500)
  const now = await page.evaluate(() => scrollY)
  must(Math.abs(now - was) < 3, `left at ${was}, back at ${now}`)
  return `${was} px; Settings came after ${top.came} ms`
})
await check('a face flies to its page and back; every slide leaves the main thread alone', async () => {
  await go('#/2/haramain/imams')
  const watch = () => page.evaluate(() => {
    window.__vt = new Set()
    const end = performance.now() + 900
    const look = () => {
      for (const a of document.getAnimations()) {
        const p = a.effect?.pseudoElement
        if (!p?.startsWith('::view-transition')) continue
        window.__vt.add(p)
        if (p.endsWith('(root)')) for (const k of a.effect.getKeyframes()) for (const q of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity', 'filter', 'mixBlendMode'].includes(q)) window.__vt.add(`paints ${q}`)
      }
      if (performance.now() < end) requestAnimationFrame(look)
    }
    look()
  })
  const link = page.locator('.sh-main a[href^="#/2/imam/"]:has(.hr-arch)').first()
  await link.scrollIntoViewIfNeeded()
  await wait(800)
  for (const [way, act] of [['there', () => link.click()], ['back', () => page.evaluate(() => history.back())]]) {
    await watch()
    await act()
    await wait(1600)
    const saw = await page.evaluate(() => [...window.__vt])
    must(saw.some((x) => x.includes('group(face)')), `${way}: no face among ${saw.join(', ')}; ${await page.evaluate(() => location.hash)}`)
    must(!saw.some((x) => x.startsWith('paints')), saw.filter((x) => x.startsWith('paints')).join(', '))
  }
})
await check('a tap while a screen still slides in is taken', async () => {
  await go('#/2')
  // Slowed down so that the tap surely lands inside the slide.
  await page.addStyleTag({ content: 'html[data-nav]::view-transition-group(*), html[data-nav]::view-transition-old(*), html[data-nav]::view-transition-new(*) { animation-duration: 1300ms !important }' }).catch(() => {})
  const tab = await page.locator('.sh-dock a[href="#/2/library"]').boundingBox()
  await page.evaluate(() => void (location.hash = '#/2/haramain/imams'))
  await wait(350)
  const during = await page.evaluate(() => 'nav' in document.documentElement.dataset)
  await page.mouse.click(tab.x + tab.width / 2, tab.y + tab.height / 2)
  await wait(2500)
  const at = await page.evaluate(() => location.hash)
  must(at === '#/2/library', `still at ${at}`)
  return during ? 'mid-slide' : 'the slide had ended before the tap'
})
await check('pulling the mini player redraws nothing else', async () => {
  await go('#/2/ramadan/makkah/1440')
  await page.locator('.fd-go').click()
  await wait(2500)
  await go('#/2/library')
  const b = await page.locator('.sh-mini').boundingBox()
  const y = b.y + b.height / 2
  await page.mouse.move(b.x + 120, y)
  await page.mouse.down()
  await page.mouse.move(b.x + 140, y)
  await page.evaluate(() => {
    window.__touched = 0
    new MutationObserver((l) => (window.__touched += l.filter((m) => !m.target.closest?.('.sh-mini')).length)).observe(document.querySelector('.shell'), { subtree: true, childList: true, attributes: true })
  })
  for (let i = 0; i < 10; i++) await page.mouse.move(b.x + 140 + i * 5, y)
  const [moved, touched] = await page.evaluate(() => [document.querySelector('.sh-mini').style.translate, window.__touched])
  must(parseFloat(moved) > 40, `it did not follow: "${moved}"`)
  await page.mouse.move(b.x + 125, y)
  await wait(150)
  await page.mouse.up()
  await wait(900)
  const rest = await page.evaluate(() => getComputedStyle(document.querySelector('.sh-mini')).translate)
  must(rest === 'none' || parseFloat(rest) === 0, `left at ${rest}`)
  return `pulled ${moved}, ${touched} changes elsewhere`
})
await check('the slide back to Home is not held up', async () => {
  const slide = async () => {
    await go('#/2/library', 2500)
    return page.evaluate(async () => {
      location.hash = '#/2'
      let [last, worst] = [performance.now(), 0]
      const end = last + 500
      while (performance.now() < end) {
        await new Promise((r) => setTimeout(r, 0))
        if (!document.documentElement.dataset.nav && last > end - 450) break
        worst = Math.max(worst, performance.now() - last)
        last = performance.now()
      }
      const scene = !!document.querySelector('.hr-canvas')
      await new Promise((r) => setTimeout(r, 1500))
      return { worst: Math.round(worst), scene, after: !!document.querySelector('.hr-canvas') }
    })
  }
  const [a, b] = [await slide(), await slide()]
  must(b.after, 'the scene never came')
  return `longest hold ${a.worst} ms, then ${b.worst} ms`
})
await check('the mini player does not hang over a page that opens', async () => {
  must(await page.locator('.sh-mini').count(), 'nothing is playing')
  const seen = await page.evaluate(async () => {
    const seen = new Set()
    location.hash = '#/2/mushaf/50'
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => requestAnimationFrame(r))
      if (document.querySelector('.rd-page') && document.querySelector('.sh-mini')) seen.add('the bar itself')
      for (const a of document.getAnimations()) if (/\(mini\)/.test(a.effect?.pseudoElement ?? '')) seen.add(a.effect.pseudoElement)
    }
    return [...seen].join(', ')
  })
  must(!seen, `over the page: ${seen}`)
  await go('#/2/library')
  must(await page.locator('.sh-mini').count(), 'it did not come back')
})
await check('Back from the live page', async () => {
  // The feed names today's stream only after the page is drawn: the frame then has a second address.
  const p = await (await browser.newContext({ storageState: settled, ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 700)))
  p.on('console', (m) => m.type() === 'error' && /crashed/.test(m.text()) && errors.push(m.text().slice(0, 900)))
  await p.route(/youtube/, (r) => r.fulfill({ contentType: 'text/html', body: '<p>video</p>' }))
  await p.route(/\/haramain(\?|$)/, async (r) => {
    await wait(5000)
    await r.fulfill({ json: { recs: [], weeks: [], videos: [], streams: { mk: { live: true, id: 'abcdefghijk' }, makkah: { live: true, id: 'abcdefghijk' } } }, headers: { 'access-control-allow-origin': '*' } })
  })
  await p.goto(`http://localhost:4175${BASE}#/2/haramain/makkah`)
  await wait(3000)
  const before = await p.evaluate(() => [location.hash, history.length])
  await p.evaluate(() => void (location.hash = '#/2/live/makkah'))
  await wait(6000)
  const [src, steps] = await p.evaluate(() => [document.querySelector('iframe')?.src, history.length])
  must(src, 'no video')
  must(steps === before[1] + 1, `the video added ${steps - before[1] - 1} steps to the history`)
  await p.evaluate(() => history.back())
  await wait(2500)
  const after = await p.evaluate(() => [location.hash, !!document.querySelector('.hs-toggle'), document.querySelector('.crash-msg')?.textContent ?? ''])
  await p.close()
  must(after[0] === '#/2' && after[1] && !after[2] && !errors.length, `landed at ${after}; ${errors.join('; ')}`)
  return src
})
await check('Home does not jump when the prayer feed arrives', async () => {
  const rec = { id: 'x', c: 'mk', d: '2026-12-23', p: 'fajr', s: [[2, '1-5']], im: ['juhany'], parts: [{ u: 'x.mp3' }] }
  const fresh = await browser.newContext({ storageState: settled, viewport: { width: 390, height: 763 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark', serviceWorkers: 'block' })
  const said = []
  for (const visit of ['first', 'second']) {
    const p = await fresh.newPage()
    let answer
    const held = new Promise((r) => (answer = r))
    await p.route(/\/haramain(\?|$)/, async (r) => {
      await held
      await r.fulfill({ json: { recs: [rec], weeks: [], videos: [], streams: {} }, headers: { 'access-control-allow-origin': '*' } })
    })
    await p.goto(`http://localhost:4175${BASE}#/2`)
    // Home opens on the mark; the prayers are Makkah's.
    await p.locator('.hs-toggle > button:nth-of-type(2)').click()
    await wait(5000)
    const at = () => p.evaluate(() => ['.hs-toggle', '.hs-title', '.hs-do .hr-live', '.hs-hear'].map((q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b ? [b.x, b.y, b.width].map(Math.round).join() : 'none' }).join(' | '))
    const named = () => p.evaluate(() => !!document.querySelector('button.hs-hear'))
    const [before, early] = [await at(), await named()]
    await p.screenshot({ path: `look/home-${visit}-before.png` })
    answer()
    await wait(1200)
    const after = await at()
    await p.screenshot({ path: `look/home-${visit}-after.png` })
    must(await named(), 'the play button never came')
    must(before === after, `${visit} visit moved: ${before} to ${after}`)
    must(visit === 'first' || early, 'the second visit did not show the last prayer at once')
    said.push(before)
    await p.close()
  }
  return said[0]
})
for (const scheme of ['dark', 'light'])
  await check(`the surah list and the mushafs, ${scheme}`, async () => {
    const p = await (await browser.newContext({ storageState: settled, viewport: { width: 390, height: 763 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, serviceWorkers: 'block' })).newPage()
    await p.goto(`http://localhost:4175${BASE}#/2/mushaf/50`)
    // Stayed on for over five seconds: it is a recent page.
    await wait(9000)
    await p.locator('.rd-where').click()
    await wait(600)
    await p.getByRole('button', { name: 'Search the list, or open a bookmark' }).click()
    await wait(1200)
    await p.screenshot({ path: `look/goto-${scheme}.png` })
    must((await p.locator('.gt-tabs').boundingBox()).height < 60, 'the tabs take two rows')
    must((await p.locator('.gt-recent i').first().textContent()) === '50', 'page 50 is not among the recent pages')
    await p.locator('.gt-head input').fill('mulk')
    await wait(300)
    must((await p.locator('.gt-row').count()) === 1, 'a search for "mulk" did not find one surah')
    await p.getByRole('button', { name: 'Choose Mushaf' }).click()
    await wait(5000)
    await p.screenshot({ path: `look/mushafs-${scheme}.png` })
    const drawn = await p.locator('.ms-leaf .qf-w').count()
    await p.locator('.ms').nth(1).click()
    await wait(500)
    must((await p.locator('.ms').nth(1).getAttribute('aria-checked')) === 'true', 'Tajweed was not chosen')
    await p.close()
    must(drawn > 100, `only ${drawn} words drawn in the samples`)
    return `${drawn} words drawn`
  })
await check('pictures of Home and the Haramain, both cities', async () => {
  for (const scheme of ['dark', 'light']) {
    const p = await (await browser.newContext({ storageState: settled, viewport: { width: 390, height: 763 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, serviceWorkers: 'block' })).newPage()
    for (const [name, hash] of [['home', '#/2'], ['haramain', '#/2/haramain']]) {
      await p.goto(`http://localhost:4175${BASE}${hash}`)
      await wait(5000)
      await p.screenshot({ path: `look/theme-${name}-mk-${scheme}.png` })
      await p.locator('.hr-toggle :text("Madinah")').first().click()
      await wait(3500)
      await p.screenshot({ path: `look/theme-${name}-md-${scheme}.png` })
    }
    await p.close()
  }
})
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
