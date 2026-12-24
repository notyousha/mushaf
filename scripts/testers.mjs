// Free phone testers, run in CI. The idea of mobile-agent-testers (personas on many
// phones, a report of what broke), without a paid model: each persona is a real WebKit
// or Chromium phone, the checks are deterministic, and the screenshots are read by a
// person afterwards. Writes testers/REPORT.md, report.json and one screenshot per page.
import { settled } from './lib/settled.mjs'
import { chromium, devices, firefox, webkit } from 'playwright'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const OUT = 'testers'
mkdirSync(OUT, { recursive: true })
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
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

// Who uses the app, on what. `lang: 'ar'` is the whole app in Arabic. An Android phone the browser list does not have is
// its size in dp on the Pixel's profile: an approximation of the screen, not of the phone.
const android = (width, height) => ({ ...devices['Pixel 7'], viewport: { width, height } })
const EVERYONE = [
  // Safari's text size control zooms the whole page, so 150% lays out like a screen two-thirds as wide.
  { id: 'sara', who: 'iPhone SE (the smallest iPhone) with Safari text zoomed to 150%', engine: webkit, device: { ...devices['iPhone SE'], viewport: { width: 250, height: 445 }, deviceScaleFactor: 3 } },
  { id: 'omar', who: 'Pixel 7, dark mode, reduced motion, Arabic (Saudi) locale', engine: chromium, device: devices['Pixel 7'], colorScheme: 'dark', reducedMotion: 'reduce', locale: 'ar-SA', lang: 'ar' },
  { id: 'aisha', who: 'iPhone 15 Pro Max, light mode, Urdu (Pakistan) locale', engine: webkit, device: devices['iPhone 15 Pro Max'], colorScheme: 'light', locale: 'ur-PK' },
  { id: 'yusuf', who: 'a folded Galaxy Z Fold: 280 px wide, the narrowest phone', engine: chromium, device: { ...devices['Pixel 7'], viewport: { width: 280, height: 653 } } },
  { id: 'maryam', who: 'iPad mini in landscape', engine: webkit, device: devices['iPad Mini landscape'] },
  // Every iPhone screen in use (owner, 10 Dec). Models newer than Playwright's list reuse the iPhone 15's
  // Safari profile at their own size in points; iPhone Duo sizes are Apple's pixel specs divided by 3, and
  // the inner display's is a third-party estimate (669 x 951) until Apple publishes points.
  ...[
    ['iphone-se', 'iPhone SE (3rd gen)', devices['iPhone 8']],
    ['iphone-13-mini', 'iPhone 13 mini', devices['iPhone 13 Mini']],
    ['iphone-15', 'iPhone 15 / 16', devices['iPhone 15']],
    ['iphone-15-plus', 'iPhone 15 Plus / 16 Plus', devices['iPhone 15 Plus']],
    ['iphone-16e', 'iPhone 16e', { ...devices['iPhone 15'], viewport: { width: 390, height: 844 } }],
    ['iphone-17-pro', 'iPhone 16 Pro / 17 Pro', { ...devices['iPhone 15'], viewport: { width: 402, height: 874 } }],
    ['iphone-air', 'iPhone Air', { ...devices['iPhone 15'], viewport: { width: 420, height: 912 } }],
    ['iphone-17-pro-max', 'iPhone 16 Pro Max / 17 Pro Max', { ...devices['iPhone 15'], viewport: { width: 440, height: 956 } }],
    ['duo-outer', 'iPhone Duo, closed (outer display)', { ...devices['iPhone 15'], viewport: { width: 466, height: 678 } }],
    ['duo-inner', 'iPhone Duo, open (inner display)', { ...devices['iPhone 15'], viewport: { width: 669, height: 951 } }],
    ['duo-inner-landscape', 'iPhone Duo, open, turned sideways', { ...devices['iPhone 15'], viewport: { width: 951, height: 669 } }],
    ['iphone-17-pro-landscape', 'iPhone 17 Pro on its side', { ...devices['iPhone 15'], viewport: { width: 874, height: 402 } }],
  ].map(([id, who, device]) => ({ id, who, engine: webkit, device })),
  { id: 'fatimah', who: 'iPhone 17 Pro, the whole app in Arabic, dark', engine: webkit, device: { ...devices['iPhone 15'], viewport: { width: 402, height: 874 } }, colorScheme: 'dark', locale: 'ar-SA', lang: 'ar' },
  { id: 'hasan', who: 'iPhone SE in Arabic, Safari text at 150%', engine: webkit, device: { ...devices['iPhone SE'], viewport: { width: 250, height: 445 }, deviceScaleFactor: 3 }, locale: 'ar-SA', lang: 'ar' },
  ...[
    ['android-small', 'a small, cheap Android phone', android(320, 640)],
    ['galaxy-a', 'Samsung Galaxy A series', android(384, 832)],
    ['galaxy-s', 'Samsung Galaxy S25', android(360, 780)],
    ['galaxy-ultra', 'Samsung Galaxy S25 Ultra', android(412, 891)],
    ['pixel-pro', 'Google Pixel 10 Pro XL', android(448, 997)],
    ['flip-open', 'Samsung Galaxy Z Flip, open', android(412, 1004)],
    ['flip-cover', 'Samsung Galaxy Z Flip, closed (cover screen)', android(360, 374)],
    ['fold-open', 'Samsung Galaxy Z Fold, open', android(768, 884)],
    ['pixel-fold', 'Google Pixel Fold, open, on its side', android(841, 701)],
    ['surface-duo', 'Surface Duo, one screen', android(540, 720)],
    ['android-split', 'an Android phone in split screen', android(412, 420)],
    ['android-landscape', 'an Android phone on its side', android(915, 412)],
    ['tablet-small', 'a small Android tablet', android(600, 960)],
    ['tablet-large', 'a large Android tablet', android(1280, 800)],
  ].map(([id, who, device], i) => ({ id, who, engine: chromium, device, colorScheme: i % 2 ? 'light' : 'dark' })),
  { id: 'ipad', who: 'iPad Air, upright', engine: webkit, device: { ...devices['iPad Mini'], viewport: { width: 820, height: 1180 } } },
  { id: 'ipad-pro', who: 'iPad Pro 13, on its side', engine: webkit, device: { ...devices['iPad Mini landscape'], viewport: { width: 1376, height: 1032 } }, colorScheme: 'dark' },
  { id: 'laptop', who: 'a laptop', engine: chromium, device: { viewport: { width: 1366, height: 768 } } },
  { id: 'monitor', who: 'a large monitor in Firefox', engine: firefox, device: { viewport: { width: 2560, height: 1300 } }, colorScheme: 'dark' },
]
// PART=2/6: the second of six runs side by side.
const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number)
const PERSONAS = EVERYONE.filter((_, i) => i % parts === part - 1)

const PAGES = [
  ['home', '#/2'],
  ['makkah', '#/2/haramain/makkah'],
  ['madinah', '#/2/haramain/madinah'],
  ['library', '#/2/library/makkah'],
  ['studio', '#/2/library/studio'],
  ['imam', '#/2/imam/sudais'],
  ['live', '#/2/live/makkah'],
  ['me', '#/2/me'],
  ['mistakes', '#/2/mistakes'],
  ['settings', '#/2/settings'],
  ['exam', '#/2/challenge'],
  ['recite-50', '#/2/recite/50'],
  ['ramadan-1440', '#/2/ramadan/makkah/1440'],
  ['person', '#/2/person/sudais'],
  ['search', '#/2/search'],
  ['surah-67', '#/2/surah/67'],
  ['daily-prayers', '#/2/salah/2020-04-26'],
  ['mushaf-604', '#/2/mushaf/604'],
  ['hifz-604', '#/2/hifz/604'],
]

/** Runs in the page: what a careful tester would notice. */
function inspect() {
  const W = innerWidth
  const seen = (el) => {
    const cs = getComputedStyle(el)
    return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05
  }
  const name = (el) => {
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
    const label = el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 30)
    return `${el.tagName.toLowerCase()}${cls}${label ? ` "${label}"` : ''}`
  }
  // An ancestor that scrolls or clips sideways owns the overflow on purpose.
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true
    return false
  }
  // What is still sliding in is measured where it lands.
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().iterations !== Infinity) try { a.finish() } catch {}
  const sideways = Math.max(0, document.documentElement.scrollWidth - W)
  const over = []
  const small = []
  const cut = []
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height || !seen(el)) continue
    const by = Math.round(Math.max(r.right - W, -r.left))
    if (by > 1 && getComputedStyle(el).position !== 'fixed' && !clipped(el)) over.push({ what: name(el), px: by })
    if (el.matches('button, a[href], [role=button], [role=tab], input:not([type=hidden]), select') && !el.closest('p') && !el.matches('[data-tick]')) {
      const s = Math.round(Math.min(r.width, r.height))
      if (s < 28) small.push({ what: name(el), px: s })
    }
    const cs = getComputedStyle(el)
    // The Mushaf page keeps an invisible, clipped text layer under the glyph font for copying and
    // screen readers; its lines are checked by the bubble-fit run in shots.mjs, not here.
    if (!el.closest('.pg-page') && cs.overflow === 'hidden' && cs.textOverflow !== 'ellipsis' && el.children.length === 0 && (el.textContent || '').trim() && el.scrollWidth > el.clientWidth + 2)
      cut.push({ what: name(el), px: el.scrollWidth - el.clientWidth })
  }
  // Report the outermost offenders, not every child of one wide box.
  // In Arabic, what was left in English: seen, or read out by a screen reader.
  const english = []
  if (document.documentElement.dataset.v2Lang === 'ar') {
    const latin = (s) => /[A-Za-z]{3,}/.test(s ?? '')
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('[lang="en"], script, style, iframe')) continue
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ')
      for (const s of [own, el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('placeholder')]) if (latin(s)) english.push(s.slice(0, 90))
    }
  }
  const top = (list) => [...new Map(list.map((x) => [x.what, x])).values()].sort((a, b) => b.px - a.px).slice(0, 6)
  return { sideways, overflow: top(over), small: top(small).sort((a, b) => a.px - b.px), cut: top(cut), english: [...new Set(english)].slice(0, 25), rootFont: getComputedStyle(document.documentElement).fontSize }
}

const report = {}
/** A browser that stops answering is a finding, and the next page gets a new one. It held a whole run once. */
const within = (work, ms, what) => {
  let t
  return Promise.race([work, new Promise((_, no) => (t = setTimeout(() => no(new Error(`${what}: no answer in ${ms / 1000} s`)), ms)))]).finally(() => clearTimeout(t))
}
for (const p of PERSONAS) {
  let browser, page
  const errs = []
  const open = async () => {
  browser = await p.engine.launch()
  // bypassCSP: the app's CSP (rightly) refuses the injected axe script; only the test browser waives it.
  const ctx = await browser.newContext({ storageState: settled, ...p.device, bypassCSP: true, serviceWorkers: 'block', colorScheme: p.colorScheme, reducedMotion: p.reducedMotion, locale: p.locale })
  if (p.lang) await ctx.addInitScript((l) => { try { localStorage.setItem('mushaf-preview:v2-lang', l) } catch { /* a frame of another site */ } }, p.lang)
  page = await ctx.newPage()
  page.on('pageerror', (e) => errs.push(String(e).split('\n')[0]))
  // WebKit logs Chromium's interactive-widget viewport key as an error; it is ignored, not broken.
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('interactive-widget') && errs.push(m.text().slice(0, 200)))
  }
  const again = async () => {
    await within(browser.close(), 5000, 'closing').catch(() => {})
    await open()
  }
  await open()
  const r = (report[p.id] = { who: p.who, pages: {}, flow: null })
  for (const [id, hash] of PAGES) {
    errs.length = 0
    const t0 = Date.now()
    try {
      await within((async () => {
      await page.goto('about:blank')
      await page.goto(origin + hash, { waitUntil: 'load', timeout: 30000 }).catch(() => {})
      await page.waitForTimeout(2500)
      if (id === 'search') await page.fill('.sh-input', 'mulk 2019').then(() => page.waitForTimeout(500)).catch(() => {})
      await page.screenshot({ path: `${OUT}/${p.id}-${id}.png` })
      const found = await page.evaluate(inspect)
      // A scanner that fails is a note on the report, never a page that "did not load".
      const axe = await page
        .addScriptTag({ path: AXE })
        .then(() =>
          page.evaluate(async () => {
            // Its pill slides behind the chosen button as an element of its own, which axe cannot see: read by eye in the pictures.
            const res = await window.axe.run({ exclude: [['.sh-seg2 .on']] }, { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })
            return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, on: v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${(n.any[0]?.data?.contrastRatio ?? '')}`) }))
          }),
        )
        .catch((e) => [{ id: 'scanner', impact: 'serious', n: 0, help: `axe could not run: ${String(e).split('\n')[0].slice(0, 120)}` }])
      r.pages[id] = { ...found, axe, errors: [...new Set(errs)].slice(0, 5), ms: Date.now() - t0 }
      })(), 75000, 'the page')
    } catch (e) {
      r.pages[id] = { failed: String(e).split('\n')[0] }
      console.log(p.id, id, r.pages[id].failed)
      await again()
    }
    console.log(p.id, id, Date.now() - t0, 'ms')
  }
  // The walk-through: tap the page and the bars go; tap again and they come back.
  page.on('crash', () => console.log(p.id, 'walk: the page crashed'))
  page.on('pageerror', (e) => console.log(p.id, 'walk: page error', String(e).slice(0, 200)))
  try {
    await within((async () => {
    await page.goto('about:blank')
    await page.goto(origin + '#/2/mushaf/604', { waitUntil: 'load', timeout: 30000 }).catch(() => {})
    await page.waitForSelector('.pg-page', { timeout: 15000 })
    const box = await page.locator('.pg-page').boundingBox()
    // Tap open paper above the tools and the tab bar, which stay on the Mushaf and cover the page's lower part on small screens.
    const vh = page.viewportSize().height
    const tap = () => page.mouse.click(box.x + box.width / 2, Math.min(box.y + box.height * 0.6, vh * 0.38))
    const bare = () => page.evaluate(() => document.documentElement.classList.contains('is-bare'))
    await tap()
    await page.waitForTimeout(800)
    const hid = await bare()
    await page.screenshot({ path: `${OUT}/${p.id}-mushaf-bare.png` })
    await tap()
    await page.waitForTimeout(800)
    const back = !(await bare())
    r.flow = { hid, back }
    })(), 75000, 'the walk')
  } catch (e) {
    r.flow = { failed: String(e).split('\n')[0] }
  }
  await within(browser.close(), 5000, 'closing').catch(() => {})
}
server.close()
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2))

// The report a person reads first: blockers, then issues, persona by persona.
const lines = ['# Free phone testers', '', `${PERSONAS.length} personas × ${PAGES.length} pages, real WebKit and Chromium. No model: deterministic checks plus screenshots to read.`, '']
let blockers = 0
let issues = 0
for (const [pid, r] of Object.entries(report)) {
  lines.push(`## ${pid}: ${r.who}`, '')
  for (const [id, x] of Object.entries(r.pages)) {
    const out = []
    if (x.failed) out.push(`BLOCKER did not load: ${x.failed}`)
    else {
      if (x.sideways > 1) out.push(`BLOCKER the page scrolls sideways by ${x.sideways} px`)
      for (const o of x.overflow) out.push(`ISSUE runs off the screen by ${o.px} px: ${o.what}`)
      for (const s of x.small) out.push(`ISSUE tap target ${s.px} px, under Apple's 28 px minimum: ${s.what}`)
      for (const c of x.cut) out.push(`ISSUE text cut off by ${c.px} px: ${c.what}`)
      for (const s of x.english) out.push(`ISSUE left in English: ${s}`)
      for (const a of x.axe) if (a.impact === 'critical' || a.impact === 'serious') out.push(`ISSUE accessibility (${a.impact}) ${a.id} ×${a.n}: ${a.help}`)
      for (const e of x.errors) out.push(`ISSUE console error: ${e}`)
    }
    blockers += out.filter((l) => l.startsWith('BLOCKER')).length
    issues += out.filter((l) => l.startsWith('ISSUE')).length
    lines.push(`- **${id}**${out.length ? '' : ': nothing found'}`, ...out.map((l) => `  - ${l}`))
  }
  const f = r.flow
  lines.push(`- **tap to hide the bars**: ${f?.failed ? `BLOCKER ${f.failed}` : f?.hid && f?.back ? 'works (hid, then came back)' : `BLOCKER hid=${f?.hid} came back=${f?.back}`}`, '')
  if (f?.failed || !(f?.hid && f?.back)) blockers++
}
lines.splice(3, 0, `**${blockers} blockers, ${issues} issues.**`, '')
writeFileSync(`${OUT}/REPORT.md`, lines.join('\n'))
console.log(lines.slice(0, 5).join('\n'))
// A browser that never closed would keep the run alive.
process.exit(0)
