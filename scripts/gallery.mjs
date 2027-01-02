// Every screen from top to bottom, for judging the design: PART=light|dark|ar (.github/workflows/gallery.yml). Pictures go to gallery/.
import { settled } from './lib/settled.mjs'
import { chromium, webkit } from 'playwright'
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
mkdirSync('gallery', { recursive: true })
const part = process.env.PART ?? 'light'
/** PHONE=320x568: the same screens on another size of phone. */
const [width, height] = (process.env.PHONE || '393x852').split('x').map(Number)
const WORDS = JSON.parse(readFileSync('src/v2/words.json', 'utf8'))
const SCREENS = {
  home: '#/2', homemd: '#/2', listen: '#/2/library/studio', reciters: '#/2/library/studio', lmakkah: '#/2/library/makkah', lmadinah: '#/2/library/madinah',
  ramadan: '#/2/ramadan/makkah/1440', person: '#/2/person/sudais', reciter: '#/2/reciter/husary', dosari: '#/2/reciter/dosari', surah: '#/2/surah/67', player: '#/2/player', who: '#/2/library/67/makkah',
  haramain: '#/2/haramain', imams: '#/2/haramain/imams', muadhins: '#/2/haramain/muadhins', imam: '#/2/imam/sudais', muadhin: '#/2/muadhin/ali-ahmed-mulla', live: '#/2/live/madinah', salah: '#/2/salah/2020-04-26',
  mushaf: '#/2/mushaf/604', recite: '#/2/recite/604', hifz: '#/2/hifz/604', challenge: '#/2/challenge', mistakes: '#/2/mistakes', kept: '#/2/mistakes', search: '#/2/search', searched: '#/2/search', me: '#/2/me', settings: '#/2/settings', 'set-look': '#/2/settings/look', 'set-reading': '#/2/settings/reading', 'set-practice': '#/2/settings/practice', 'set-sound': '#/2/settings/sound', 'set-offline': '#/2/settings/offline', ayah: '#/2/ayah', fath: '#/2/fath',
  card: '#/2/mushaf/604', cardmore: '#/2/mushaf/604', khutbah: '#/2/khutbah', duas: '#/2/duas',
}
// Dark in Chrome, as Android is: Linux's WebKit knows no palettes and leaves most letters of a tajweed page black on black.
const browser = await (process.env.PART?.startsWith('dark') ? chromium : webkit).launch()
const at = Date.now()
const HEARD = JSON.stringify({ open: [{ r: 'qdc-afasy', s: 67, t: 200, d: 480, at }, { r: 'qdc-husary', s: 36, t: 300, d: 1200, at }], log: [{ r: 'qdc-afasy', s: 108, at }, { r: 'qdc-afasy', s: 55, at: at - 86400000 }] })
async function one([name, hash]) {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width, height }, deviceScaleFactor: 2, colorScheme: part === 'dark' ? 'dark' : 'light', serviceWorkers: 'block', hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('ERROR', name, String(e).slice(0, 200)))
  await page.addInitScript(([part, heard, kept]) => {
    if (sessionStorage.seeded) return
    sessionStorage.seeded = 1
    const put = (k, v) => localStorage.setItem('mushaf-preview:' + k, v)
    put('v2-theme', part === 'dark' ? 'dark' : 'light')
    put('v2-lang', part === 'ar' ? 'ar' : 'en')
    put('v2-last-read', '293')
    put('v2-history', heard)
    if (kept) put('v2-mistakes', JSON.stringify({ '67:2': { page: 562, slips: [{ at: Date.now() - 9e5, w: [3], v: [6] }], right: [Date.now() - 6e5], fixed: [] } }))
    put('v2-recent-played', '["qdc-afasy","qdc-husary"]')
  }, [part, HEARD, name === 'kept'])
  try {
    await page.goto('http://localhost:4173' + BASE + hash)
    await page.waitForTimeout(3200)
    if (name === 'homemd') await page.locator('.nh [role=tab], .nh-seg button').nth(1).click({ timeout: 3000 }).catch(() => console.log('no switch on Home'))
    if (name === 'reciters') await page.click('.fl-words button:last-child')
    if (name === 'searched') await page.fill('input', part === 'ar' ? 'الملك' : 'mulk')
    if (name.startsWith('card')) await page.getByRole('button', { name: part === 'ar' ? WORDS['Reading settings'][0] : 'Reading settings' }).first().click()
    if (name === 'cardmore') (await page.waitForTimeout(700), await page.getByRole('button', { name: part === 'ar' ? WORDS['More settings'][0] : 'More settings' }).first().click({ timeout: 8000 }))
    await page.waitForTimeout(1600)
    await page.screenshot({ path: `gallery/${part}-${name}-0.png` })
    // Every flower in sight must be drawn by now.
    const bare = await page.evaluate(() => [...document.querySelectorAll('canvas.sh-mark')].filter((c) => {
      const r = c.getBoundingClientRect()
      return r.width && r.bottom > 0 && r.top < innerHeight && r.left < innerWidth && !c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data.some((v) => v)
    }).map((c) => `${c.className} ${c.width} ${c.parentElement.textContent.slice(0, 30)}`))
    if (bare.length) console.log('BARE', name, bare.join(' | '))
    // What lies below, a screen at a time, as it is seen.
    const more = await page.evaluate(() => Math.min(3, Math.ceil((document.documentElement.scrollHeight - innerHeight - 60) / 700)))
    for (let i = 1; i <= more; i++) {
      await page.evaluate((i) => scrollTo(0, i * 700), i)
      await page.waitForTimeout(500)
      await page.screenshot({ path: `gallery/${part}-${name}-${i}.png` })
    }
    // Words cut short or spilling sideways, and what is too small for a finger.
    const faults = await page.evaluate(() => {
      const out = []
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`page ${document.documentElement.scrollWidth} wide`)
      for (const b of document.querySelectorAll('.v2 button, .v2 a')) {
        const r = b.getBoundingClientRect()
        if (!r.width || getComputedStyle(b).visibility === 'hidden') continue
        const h = Math.max(r.height, ...['::before', '::after'].map((q) => getComputedStyle(b, q)).map((g) => (g.position === 'absolute' ? parseFloat(g.height) || 0 : 0)))
        if (h < 40 && r.width < 400) out.push(`small ${Math.round(r.width)}x${Math.round(r.height)} ${b.className || b.tagName} "${(b.getAttribute('aria-label') ?? b.textContent).trim().slice(0, 24)}"`)
      }
      const lum = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
      const num = (s) => (s.match(/[\d.]+/g) ?? []).map(Number)
      for (const e of document.querySelectorAll('.v2 *')) {
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
        const s = getComputedStyle(e)
        if (parseFloat(s.fontSize) < 11 && e.getBoundingClientRect().width) out.push(`type ${s.fontSize} ${e.className} "${e.textContent.trim().slice(0, 20)}"`)
        let [p, bg] = [e, null]
        while (p && !bg) { const c = getComputedStyle(p); if (c.backgroundImage !== 'none') break; const n = num(c.backgroundColor); if (c.backgroundColor.startsWith('rgb') && (n.length < 4 || n[3] > 0.95)) bg = n; p = p.parentElement }
        const fg = num(s.color)
        if (!bg || !s.color.startsWith('rgb') || (fg[3] ?? 1) < 1) continue
        const [a, b] = [lum(fg.slice(0, 3)), lum(bg.slice(0, 3))]
        const c = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        if (c < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5)) out.push(`contrast ${c.toFixed(1)} ${e.className || e.tagName} "${e.textContent.trim().slice(0, 20)}"`)
      }
      // Words cut short by their own box, and whatever runs out past the side of the screen without a row that slides.
      for (const e of document.querySelectorAll('.v2 *')) {
        const r = e.getBoundingClientRect()
        if (!r.width || !r.height || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
        const s = getComputedStyle(e)
        const words = `${e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`
        if (s.overflowX !== 'visible' && s.overflowX !== 'auto' && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1) out.push(`cut ${e.scrollWidth} in ${e.clientWidth} ${words}`)
        let p = e.parentElement
        while (p && !/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) p = p.parentElement
        if ((!p || p === document.body || p === document.documentElement) && (r.right > innerWidth + 1 || r.left < -1)) out.push(`over ${Math.round(r.left)}..${Math.round(r.right)} ${words}`)
      }
      return [...new Set(out)].slice(0, 30)
    })
    for (const f of faults) console.log('SEE', width, part, name, f)
  } catch (e) {
    console.log('ERROR', name, String(e).slice(0, 160))
  }
  await ctx.close()
}
const left = Object.entries(SCREENS).filter((_, i) => !process.env.HALF || i % 2 === +process.env.HALF)
await Promise.all([0, 1, 2].map(async () => { for (let s; (s = left.shift()); ) await one(s) }))
await browser.close()
server.close()
