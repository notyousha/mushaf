// Google Play's pictures, taken from the app itself: eight screens in English and Arabic (1080 by 2340) with the captions of
// docs/release/STORE_LISTING_*.md, and the 1024 by 500 graphic. voice.wav: Aal-Imran 1-9 by Alafasy, so that Recite is shown at work.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// The audio Worker answers this port and no other of this machine: from another, Makkah and Madinah have no prayers.
const URL0 = 'http://localhost:5177/mushaf-preview/'
const server = spawn('npx', ['vite', 'preview', '--port', '5177', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('voice.wav')}`] })
const DAY = 864e5
const now = Date.now()
const key = (k) => `mushaf-preview:${k}`
// An example, as the screen shows it after a few days' use.
const KEPT = {
  '2:255': { page: 42, slips: [{ at: now - 3 * DAY, w: [6], v: [] }, { at: now - 4e6, w: [12], v: [] }], right: [now - 3e6], fixed: [] },
  '2:256': { page: 42, slips: [{ at: now - 2 * DAY, w: [4], v: [] }], right: [], fixed: [] },
}
const go = (page, hash, ms) => page.evaluate((h) => (location.hash = h), hash).then(() => wait(ms))
const play = async (page) => {
  await go(page, '#/2/ramadan/makkah/1440', 3500)
  await page.locator('.fd-go').first().click()
}
const SHOTS = [
  ['page', 'light', 'The page as it is printed', 'الصفحة كما طُبعت', (p) => go(p, '#/2/mushaf/106', 7000)],
  ['recite', 'light', 'Recite, and the page follows (Beta)', 'اتلُ فتتبعك الصفحة (تجريبي)', async (p) => {
    await go(p, '#/2/recite/50', 5000)
    // The first tap asks, the second fetches the model, the third listens.
    await p.locator('.rd-recite').click()
    await wait(1500)
    await p.locator('.rd-recite').click()
    await p.waitForFunction(() => document.querySelector('.rd-recite:not([disabled]):not(.busy)'), null, { timeout: 180000 })
    await p.locator('.rd-recite').click()
    await p.locator('.pg-page .bubble:not(.gone)').first().waitFor({ state: 'attached', timeout: 60000 })
    await wait(process.argv[3] === 'film' ? 200 : 14000)
  }],
  ['mistakes', 'light', 'Each mistake stays until you mend it', 'يبقى الخطأ حتى تصححه', (p) => go(p, '#/2/mistakes', 3500)],
  ['hifz', 'dark', 'Recite from memory', 'اتلُ من حفظك', async (p) => {
    await go(p, '#/2/hifz/604', 6000)
    for (let i = 0; i < 9; i++) { await p.locator('.pg-page').first().click({ position: { x: 200, y: 420 } }); await wait(250) }
    await wait(1200)
  }],
  ['archive', 'dark', 'Taraweeh from Makkah and Madinah, year by year', 'تراويح مكة والمدينة سنةً بعد سنة', (p) => go(p, '#/2/library/makkah', 7000)],
  ['player', 'dark', 'Listen, and save it for offline', 'استمع واحفظ للاستماع بلا إنترنت', async (p) => { await play(p); await go(p, '#/2/player', 9000) }],
  ['settings', 'light', 'Your page, your colours', 'صفحتك بألوانك', async (p) => { await go(p, '#/2/mushaf/106', 6000); await p.locator('.rd-tools > button:not(.rd-recite)').last().click(); await wait(1500) }],
  ['home', 'dark', 'Free, no adverts, no account', 'مجاني بلا إعلانات ولا حساب', (p) => go(p, '#/2', 30000)],
]
// The bare screens at an iPhone 17 Pro Max's size, for the connected pictures (scripts/panels): node scripts/store-shots.mjs en raw
// and at the size of a foldable held open, a tablet and a laptop; `film` takes the same screens as they move.
const kind = process.argv[3]
const raw = !!kind
const film = kind === 'film'
const SIZE = { raw: [440, 956, 3], walk: [412, 915, 2], film: [440, 956, 2], fold: [672, 774, 3], tablet: [1280, 800, 2], desk: [1440, 900, 2] }[kind] ?? [412, 915, 2.5]
/** Home, at the one mosque or the other. */
const place = (n) => async (p) => {
  await go(p, '#/2', 5000)
  await p.evaluate((n) => document.querySelectorAll('.ab-sw button')[n].click(), n)
  await wait(20000)
}
/** A studio recitation in the full player, some ayahs in. */
const studio = async (p) => {
  await go(p, '#/2/reciter/dosari', 3000)
  await p.waitForFunction(() => document.querySelectorAll('.sh-surah').length > 66, null, { timeout: 20000 })
  await p.evaluate(() => document.querySelectorAll('.sh-surah')[66].click())
  await go(p, '#/2/player', 1000)
  await p.waitForFunction(() => document.querySelector('.pl-ayah .cur .on, .pl-ayah .cur [data-w]'), null, { timeout: 40000 })
  await wait(22000)
}
const view = (times) => async (p) => {
  await go(p, '#/2/mushaf/562', 7000)
  for (let i = 0; i < times; i++) { await p.locator('.rd-tools [aria-label*=":"]').first().click(); await wait(4000) }
}
if (raw) {
  // The last picture says "Open it and read": Home is shown with the mosques.
  SHOTS.find(([n]) => n === 'home')[4] = (p) => go(p, '#/2/mushaf/293', 8000)
  SHOTS.push(
    ['makkah', 'dark', '', '', place(0)],
    ['madinah', 'dark', '', '', place(1)],
    ['studio', 'dark', '', '', studio],
    ['rings', 'dark', '', '', (p) => go(p, '#/2/library/madinah', 7000)],
    ['reciters', 'dark', '', '', (p) => go(p, '#/2/library/studio', 7000)],
    ['translation', 'dark', '', '', view(1)],
    ['words', 'dark', '', '', view(2)],
    ['page-dark', 'dark', '', '', (p) => go(p, '#/2/mushaf/106', 7000)],
    ['me', 'dark', '', '', (p) => go(p, '#/2/me', 4000)],
  )
  // Every screen once, to read a language of the menus through: node scripts/store-shots.mjs ur walk
  if (kind === 'walk') {
    for (const [name, at] of Object.entries({ salah: 'salah', imams: 'haramain/imams', khutbah: 'khutbah', duas: 'duas', exam: 'challenge', options: 'settings', fath: 'fath', live: 'live/makkah', reciter: 'reciter/dosari', search: 'search', who: 'who', muadhins: 'haramain/muadhins', ramadan: 'ramadan/makkah/1447', surah: 'surah/67' }))
      SHOTS.push([name, 'dark', '', '', (p) => go(p, `#/2/${at}`, 6000)])
    SHOTS.push(['welcome', 'light', '', '', async (p) => { await p.evaluate((k) => localStorage.setItem(k, 'open'), key('v2-welcome')); await p.goto(`${URL0}?new#/2`); await wait(6000) }])
    SHOTS.push(['home-foot', 'dark', '', '', async (p) => { await go(p, '#/2', 8000); await p.evaluate(() => document.querySelector('.nh-practice')?.scrollIntoView({ block: 'center' })); await wait(2000) }])
  }
  const wanted = film ? process.argv[4] || 'recite makkah madinah studio archive' : kind === 'raw' || kind === 'walk' ? '' : 'page recite mistakes home archive makkah madinah studio words player'
  if (wanted) SHOTS.splice(0, SHOTS.length, ...SHOTS.filter(([name]) => wanted.split(' ').includes(name)))
}
/** The picture under its caption, drawn on the app's own page so that its fonts are there. */
const frame = async (page, png, caption, dark, ar) => {
  await page.setViewportSize({ width: 432, height: 936 })
  await page.evaluate(async ([src, caption, dark, ar]) => {
    document.body.innerHTML = `<div dir="${ar ? 'rtl' : 'ltr'}" style="position:fixed;inset:0;z-index:9;overflow:hidden;background:${dark ? '#0b0c10' : '#f1e8d6'};color:${dark ? '#f2ede3' : '#1c1710'}">
      <p style="position:absolute;top:34px;left:26px;right:26px;height:84px;margin:0;display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance;font:600 ${ar ? 30 : 29}px/1.3 ${ar ? "'Cairo'" : "'Figtree'"},sans-serif"></p>
      <img style="position:absolute;top:142px;left:41px;width:350px;border-radius:34px;box-shadow:0 0 0 1px ${dark ? '#dcc18a66' : '#7a5a1244'},0 24px 60px ${dark ? '#000' : '#7a5a1240'}"></div>`
    document.querySelector('p').textContent = caption
    const img = document.querySelector('img')
    img.src = src
    await img.decode()
    await document.fonts.ready
  }, [`data:image/png;base64,${png.toString('base64')}`, caption, dark, ar])
  await wait(300)
}
let bad = 0
// A screen as it moves: <name>/000150.jpg is 150 ms in. A screencast comes at one pixel to the point, too soft for the
// film; so the page's clock is stopped and let on a step at a time, with a sharp picture at each. Only the recitation
// runs in real time, its sound being real: as many pictures as the machine can take.
async function reel(page, dir, name) {
  mkdirSync(dir, { recursive: true })
  const cdp = await page.context().newCDPSession(page)
  const shot = async (ms) => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 })
    writeFileSync(`${dir}/${String(Math.round(ms)).padStart(6, '0')}.jpg`, Buffer.from(data, 'base64'))
  }
  const from = Date.now()
  let n = 0
  if (name === 'recite') {
    for (let t = 0; t < 12000; t = Date.now() - from, n++) await shot(t)
  } else {
    if (name === 'archive') await page.locator('input[type=range]').first().focus()
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    for (; n < 76; n++) {
      if (name === 'archive' && n % 4 === 3) await page.keyboard.press('ArrowLeft')
      // Not runFor: that draws the scene three times a step, a second each on a machine without a graphics card.
      await page.clock.fastForward(50)
      await shot(n * 50)
    }
  }
  console.log('      ', name, n, 'pictures in', Math.round((Date.now() - from) / 1000), 's')
}
const only = process.argv[2]
for (const lang of only ? [only] : ['en', 'ar']) {
  mkdirSync(`store-shots/${lang}`, { recursive: true })
  for (const [i, [name, scheme, en, arabic, steps]] of SHOTS.entries()) {
    const ctx = await browser.newContext({ storageState: settled, ...(raw ? { viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: SIZE[2] } : { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.5 }), colorScheme: scheme, isMobile: kind !== 'desk', hasTouch: kind !== 'desk', permissions: ['microphone'], serviceWorkers: 'block' })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.log('FAIL ', lang, name, 'in the page:', String(e.stack ?? e).slice(0, 400)))
    try {
      // Room for the clock and the bar at the foot, as on the phone.
      if (kind === 'raw' || film) await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34 } }).catch((e) => console.log('no insets', String(e).slice(0, 90)))
      await page.goto(URL0)
      // The note that memorising is in beta has been read, or it lies over the page.
      await page.evaluate((all) => all.forEach(([k, v]) => localStorage.setItem(k, v)), [[key('v2-lang'), lang], [key('v2-hifz-beta-seen'), '1'], [key('v2-mistakes'), JSON.stringify(name === 'mistakes' ? KEPT : {})]])
      await page.reload()
      await wait(2500)
      await steps(page)
      const png = await page.screenshot(raw ? { path: `store-shots/${lang}/${kind}-${name}.png`, timeout: 90000 } : undefined)
      if (film) await reel(page, `store-shots/${lang}/film-${name}`, name)
      if (raw) { console.log('ok   ', lang, name); await ctx.close(); continue }
      await frame(page, png, lang === 'ar' ? arabic : en, scheme === 'dark', lang === 'ar')
      await page.screenshot({ path: `store-shots/${lang}/${i + 1}-${name}.png` })
      console.log('ok   ', lang, name)
    } catch (e) {
      bad++
      console.log('FAIL ', lang, name, String(e).slice(0, 200))
    }
    await ctx.close()
  }
  if (raw) continue
  // The graphic of the listing: the mark, the name and what the app is.
  const ctx = await browser.newContext({ storageState: settled, viewport: { width: 1024, height: 500 }, colorScheme: 'dark', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  await page.goto(`${URL0}#/2/settings`)
  await wait(3000)
  const mark = `data:image/webp;base64,${readFileSync('public/mauiza-mark.webp').toString('base64')}`
  await page.evaluate(async ([mark, ar]) => {
    document.body.innerHTML = `<div dir="${ar ? 'rtl' : 'ltr'}" style="position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;gap:64px;background:radial-gradient(90% 120% at 30% 50%,#241c0e,#0b0c10 70%);color:#f2ede3">
      <img src="${mark}" style="width:330px"><div style="max-width:470px"><p style="margin:0;color:#dcc18a;font:700 ${ar ? 78 : 66}px/1.25 ${ar ? "'Cairo'" : "'Figtree'"},sans-serif">${ar ? 'الموعظة' : "Al Mau'iza"}</p>
      <p style="margin:10px 0 0;font:500 32px/1.45 ${ar ? "'Cairo'" : "'Figtree'"},sans-serif">${ar ? 'اقرأ القرآن واستمع إليه واتله واحفظه' : 'Read, listen, recite and memorise the Quran'}</p></div></div>`
    await document.querySelector('img').decode()
    await document.fonts.ready
  }, [mark, lang === 'ar'])
  await wait(500)
  await page.screenshot({ path: `store-shots/${lang}/feature-graphic.png` })
  await ctx.close()
}
await browser.close()
process.kill(-server.pid)
process.exit(bad ? 1 : 0)
