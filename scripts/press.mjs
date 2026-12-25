// Presses every button, link, switch, list and slider on every kind of screen, and reports the ones that do nothing,
// are covered, or raise an error (.github/workflows/press.yml). PRESS_ON picks the device, PRESS_PART "1/3" a third of the screens.
import { settled } from './lib/settled.mjs'
import { execSync } from 'node:child_process'
import { chromium, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('press', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const ON = {
  se: { w: 375, h: 667, scheme: 'light', lang: 'en', touch: true },
  promax: { w: 440, h: 956, scheme: 'dark', lang: 'ar', touch: true },
  fold: { w: 280, h: 653, scheme: 'dark', lang: 'en', touch: true },
  tablet: { w: 820, h: 1180, scheme: 'light', lang: 'ar', touch: true },
  computer: { w: 1366, h: 820, scheme: 'dark', lang: 'en', touch: false },
  safari: { w: 402, h: 874, scheme: 'light', lang: 'en', touch: true, engine: webkit },
  // Apple's, in Safari's engine; the iPhone Duo closed and open, as in testers.mjs.
  'iphone-se': { w: 375, h: 667, scheme: 'dark', lang: 'en', touch: true, engine: webkit },
  'iphone-max': { w: 440, h: 956, scheme: 'dark', lang: 'ar', touch: true, engine: webkit },
  'duo-closed': { w: 466, h: 678, scheme: 'light', lang: 'en', touch: true, engine: webkit },
  'duo-open': { w: 669, h: 951, scheme: 'dark', lang: 'en', touch: true, engine: webkit },
  ipad: { w: 820, h: 1180, scheme: 'light', lang: 'en', touch: true, engine: webkit },
  'ipad-pro': { w: 1376, h: 1032, scheme: 'dark', lang: 'en', touch: true, engine: webkit },
  // Android's, in Chrome's; a wide Galaxy Z Fold, about its size closed and open.
  'android-small': { w: 360, h: 740, scheme: 'light', lang: 'en', touch: true },
  pixel: { w: 412, h: 915, scheme: 'dark', lang: 'ar', touch: true },
  'fold-closed': { w: 360, h: 840, scheme: 'dark', lang: 'en', touch: true },
  'fold-open': { w: 749, h: 832, scheme: 'light', lang: 'en', touch: true },
}
const id = process.env.PRESS_ON || 'se'
const on = ON[id]
const [part, of] = (process.env.PRESS_PART || '1/1').split('/').map(Number)
const SCREENS = [
  '#/2', '#/2/haramain/makkah', '#/2/haramain/madinah', '#/2/library/makkah', '#/2/library/madinah', '#/2/library/studio', '#/2/library/makkah?imam=sudais',
  '#/2/library/36', '#/2/ramadan/makkah/1440', '#/2/ramadan/madinah/1443', '#/2/person/sudais', '#/2/surah/67', '#/2/search', '#/2/salah', '#/2/haramain/imams',
  '#/2/haramain/muadhins', '#/2/imam/sudais', '#/2/live/makkah', '#/2/me', '#/2/mistakes', '#/2/settings', '#/2/challenge', '#/2/player', '#/2/mushaf/50', '#/2/recite/50', '#/2/hifz/50',
].filter((h, i) => (process.env.PRESS_ONLY ? process.env.PRESS_ONLY.split(' ').includes(h) : i % of === part - 1))
if (process.env.PRESS_ONLY) SCREENS.push(...SCREENS, ...SCREENS, ...SCREENS)

const browser = await (on.engine ?? chromium).launch(on.engine ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const errs = []
let page, ctx, cdp
/** The last presses, for a crash. */
const trail = []
/** What is being pressed and since when. A page that no longer answers is a fault of its own: say where, and what it was running. */
let doing = ['start', Date.now()]
const paused = (how) => new Promise((ok) => { cdp?.once('Debugger.paused', ok); cdp?.send('Debugger.pause').catch(() => {}); setTimeout(() => ok(how), 8000) })
setInterval(async () => {
  if (Date.now() - doing[1] < 45_000) return
  const what = doing[0]
  doing = [what, Infinity]
  console.log('PRESS', id, 'HUNG at', what)
  for (const l of trail) console.log('  before it:', l)
  try { console.log(execSync("top -H -b -n 1 -w 150 | sed -n '7,18p'; ps -eLo pid,tid,comm,stat,pcpu,wchan:24 | grep -iE 'headless|chrome|Comp|Viz|Gpu' | sort -k5 -rn | head -14").toString()) } catch { /* only for looking */ }
  for (let i = 0; i < 3; i++) {
    const p = await paused(null)
    console.log('PRESS', id, 'HUNG in', p ? p.callFrames.slice(0, 12).map((c) => `${c.functionName || '?'} ${c.url.split('/').pop()}:${c.location.lineNumber + 1}:${c.location.columnNumber}`).join(' < ') : 'no script: nothing answered')
    cdp?.send('Debugger.resume').catch(() => {})
    await wait(300)
  }
  process.exit(1)
}, 5000)
async function fresh() {
  await ctx?.close()
  ctx = await browser.newContext({ storageState: settled, viewport: { width: on.w, height: on.h }, colorScheme: on.scheme, hasTouch: on.touch, serviceWorkers: 'block' })
  await ctx.addInitScript((way) => {
    if (way === 'still') delete Document.prototype.startViewTransition
    const css = { nofaces: '.fd-av{view-transition-name:none!important}', noart: '.sh-mini-tile,.pl-art{view-transition-name:none!important}', noanimations: '.v2 *,.v2 *::before,.v2 *::after{animation:none!important}' }[way]
    if (css) addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: css })))
    if (way === 'noplay') HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
    if (way === 'nosession') delete Navigator.prototype.mediaSession
    if (way === 'nogl') {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a) }
    }
  }, process.env.PRESS_WAY ?? '')
  page = await ctx.newPage()
  page.setDefaultTimeout(4000)
  // The browser's own page process died: nothing on it answers after that.
  page.on('crash', async () => {
    console.log('PRESS', id, 'CRASHED at', doing[0])
    for (const l of trail) console.log('  before it:', l)
    process.exit(1)
  })
  cdp = on.engine ? null : await ctx.newCDPSession(page)
  await cdp?.send('Debugger.enable')
  page.on('pageerror', (e) => errs.push(String(e).split('\n')[0].slice(0, 160)))
  page.on('dialog', (d) => { said = d.message(); void d.dismiss() })
  await page.goto('http://localhost:4173' + BASE + '#/2')
  await page.evaluate((l) => localStorage.setItem('mushaf-preview:v2-lang', l), on.lang)
  await page.reload()
  await wait(3500)
}
let said = ''
const CONTROL = 'button, a[href], [role=button], [role=tab], [role=radio], [role=switch], select, summary, input:not([type=hidden]):not([type=file])'
/** The controls on the screen now, three of a kind at most, each with how to find it again. */
const list = () =>
  page.evaluate((sel) => {
    const kinds = {}
    return [...document.querySelectorAll(sel)].flatMap((el, i) => {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height || el.disabled || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('[inert]')) return []
      const kind = `${el.tagName}.${typeof el.className === 'string' ? el.className.split(/\s+/)[0] : ''}<${el.parentElement?.className?.toString().split(/\s+/)[0]}`
      kinds[kind] = (kinds[kind] ?? 0) + 1
      const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 60)
      if (kinds[kind] > 3) return []
      return [{ i, kind, label, tag: el.tagName, type: el.type ?? '', out: el.tagName === 'A' && !el.getAttribute('href').startsWith('#'), href: el.getAttribute('href'), on: el.matches('[aria-selected=true],[aria-pressed=true],[data-hold],[aria-checked=true],[aria-current]:not([aria-current=false])') || el.getAttribute('href') === location.hash }]
    })
  }, CONTROL)
/** All that a press could change and a reader could notice. */
const state = () =>
  page.evaluate(() => {
    const attrs = [...document.querySelectorAll('*')].map((e) => [...e.attributes].filter((a) => /^(aria-|open|data-v2|disabled|checked)/.test(a.name)).map((a) => a.name + a.value).join()).join('|')
    const audio = window.__heard ?? 0
    return [location.href, document.body.innerText, attrs, document.documentElement.className, JSON.stringify({ ...localStorage }), Math.round(scrollY / 20), document.querySelectorAll('*').length, [...document.querySelectorAll('input,select')].map((e) => e.value + e.checked).join(), audio].join('\u0001')
  })
/** The same without what a playing recording moves by itself: its times, its slider, what is remembered of it. In Safari's
    engine a recording really plays, and a dead button beside it looked as if it had done something. */
const still = (s) => {
  const p = s.split('\u0001')
  p[1] = p[1].replace(/[\d\u0660-\u0669]+/g, '#')
  p[2] = p[2].replace(/aria-value(now|text)[^,|]*/g, '')
  p[4] = ''
  return p.join('\u0001')
}

const found = []
let pressed = 0
const note = (screen, c, what) => {
  found.push({ screen, what, label: c.label, kind: c.kind })
  console.log('PRESS', id, screen, what, JSON.stringify(c.label), c.kind)
}
await fresh()
console.log('BROWSER', browser.version())
for (const screen of SCREENS) {
  const t0 = Date.now()
  doing = [`${screen} opening`, t0]
  const open = async (again) => {
    if (again) {
      await page.evaluate(() => (location.hash = '#/2/me'))
      await wait(500)
    }
    if (screen === '#/2/player') {
      await page.evaluate(() => (location.hash = '#/2/ramadan/makkah/1440'))
      await wait(1500)
      await page.locator('.fd-go').click().catch(() => {})
      await wait(800)
    }
    await page.evaluate((h) => (location.hash = h), screen)
    await wait(again ? 1300 : 3000)
  }
  try {
    await open(false)
    const controls = await list()
    if (!controls.length) note(screen, { label: '', kind: '' }, 'no controls at all')
    let same = true
    for (const c of controls) {
      doing = [`${screen} ${JSON.stringify(c.label)} ${c.kind}`, Date.now()]
      trail.push(`${new Date().toISOString().slice(14, 23)} ${doing[0]}`)
      if (trail.length > 12) trail.shift()
      if (Date.now() - t0 > 240_000) { note(screen, c, 'not reached: out of time from here on'); break }
      // "See the welcome again" was pressed: it stands over everything until it is closed.
      if (await page.locator('.hi-skip').count()) await open(true)
      else if (!same) await open(true)
      const el = page.locator(CONTROL).nth(c.i)
      // The screen may have settled differently: only press what is still the same control.
      const there = await el.evaluate((e, l) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 60) === l, c.label).catch(() => false)
      const target = there ? el : page.locator(CONTROL).filter({ hasText: c.label }).first()
      if (!there && !(c.label && (await target.count()))) continue
      if (c.out) {
        if (!/^(https:|mailto:|\/)/.test(c.href)) note(screen, c, `link leads nowhere: ${c.href}`)
        continue
      }
      errs.length = 0
      said = ''
      const before = await state()
      pressed++
      try {
        if (c.tag === 'SELECT') {
          const other = await target.evaluate((s) => [...s.options].find((o) => o.value !== s.value && !o.disabled)?.value)
          if (other === undefined) continue
          await target.selectOption(other)
        } else if (c.type === 'range') {
          await target.focus()
          await page.keyboard.press(c.label ? 'ArrowLeft' : 'ArrowRight')
        } else if (c.tag === 'INPUT' && !['checkbox', 'radio'].includes(c.type)) await target.fill('18')
        else {
          // Gone since the last press, on purpose (the header's logo while the scene shows it): there is nothing to press.
          if (!(await target.isVisible())) continue
          // A slow machine is not a fault of the app: a second try before it is one.
          await target.click({ timeout: 2500 }).catch(async () => (await wait(1500), target.click({ timeout: 5000 })))
        }
      } catch (e) {
        const why = String(e)
        note(screen, c, /intercepts pointer/.test(why) ? 'covered by ' + (/<[^>]{0,120}>/.exec(why.slice(why.indexOf('intercepts') - 220))?.[0] ?? '?') : /outside of the viewport/.test(why) ? 'cannot be reached' : /not stable/.test(why) ? 'would not keep still' : `${why.split('\n')[0].slice(0, 60)}, last: ${why.split('\n').filter((l) => /^\s+- /.test(l)).pop()?.trim().slice(0, 90)}`)
        same = false
        continue
      }
      let after = before
      for (let k = 0; k < 8 && after === before && !said; k++) {
        await wait(250)
        after = await state().catch(() => 'left')
      }
      if (errs.length) note(screen, c, 'error: ' + errs[0])
      const crashed = await page.evaluate(() => !document.querySelector('.v2.shell')).catch(() => true)
      if (crashed) {
        note(screen, c, 'the app fell over')
        await page.screenshot({ path: `press/${id}-${found.length}.png` }).catch(() => {})
        await fresh()
        same = false
        continue
      }
      same = after === before
      if (same && !said && !c.on) {
        note(screen, c, 'does nothing')
        await page.screenshot({ path: `press/${id}-${found.length}.png` })
      } else if (!same && !said && !c.on && c.tag !== 'SELECT' && c.type !== 'range' && still(after) === still(before)) {
        // Read by hand: right for "Back 10 seconds", wrong for most others. A slow answer gets a second look.
        await wait(1500)
        if (still(await state().catch(() => 'left')) === still(before)) { note(screen, c, 'only the clock moved'); trail.slice(-5).forEach((x) => console.log('  before it:', x)) }
      }
    }
  } catch (e) {
    note(screen, { label: '', kind: '' }, 'stopped: ' + String(e).split('\n')[0].slice(0, 140))
    await fresh()
  }
  console.log('done', id, screen, Math.round((Date.now() - t0) / 1000), 's')
}
writeFileSync(`press/${id}-${part}.json`, JSON.stringify({ pressed, found }, null, 1))
console.log(`TOTAL ${id} ${part}/${of}: ${pressed} pressed, ${found.length} to look at`)
doing = [`the end`, Infinity]
await browser.close()
server.close()
process.exit(0)
