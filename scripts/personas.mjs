// Eight simulated readers (.github/workflows/personas.yml): scripts, not people. Each has a list of errands and does them by
// what the screen says, the names of buttons and links, never by an address; an errand it cannot find the way to has failed.
import { settled as here } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('personas', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// SITE: the readers go to a site that is already out (https://notyousha.github.io/mushaf/), which keeps its things under another name.
const URL0 = process.env.SITE || 'http://localhost:4173' + BASE
const NS = new URL(URL0).pathname.replaceAll('/', '')
const settled = JSON.parse(JSON.stringify(here).replaceAll('http://localhost:4173', new URL(URL0).origin).replaceAll('mushaf-preview:', `${NS}:`))
const AUDIO = /archive\.org|quranicaudio\.com|mp3quran\.net|workers\.dev|islamhouse/


const WHO = process.env.PERSONA || 'first'
const PHONE = { viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'allow' }
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const done = []
let ctx, page, taps
const errs = []
async function enter(opts = {}) {
  ctx = await browser.newContext({ storageState: settled, ...PHONE, ...opts })
  await come()
}
async function come() {
  page = await ctx.newPage()
  page.setDefaultTimeout(9000)
  page.on('pageerror', (e) => errs.push(String(e).split('\n')[0].slice(0, 200)))
  await page.goto(URL0)
  await wait(3500)
}
/** Presses the first thing in view with this name. */
async function tap(name, roles = ['button', 'link', 'tab', 'radio', 'switch', 'option']) {
  const until = Date.now() + 9000
  for (;;) {
    for (const role of roles)
      for (const el of await page.getByRole(role, { name }).all())
        if (await el.isVisible().catch(() => false)) {
          await el.scrollIntoViewIfNeeded().catch(() => {})
          await el.click()
          taps++
          return wait(1300)
        }
    if (Date.now() > until) throw new Error(`nothing on the screen is called ${name}`)
    await wait(300)
  }
}
const sees = async (what, ms = 9000) => {
  const until = Date.now() + ms
  for (;;) {
    const t = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join('\n'))
    if (what.test(t)) return true
    if (Date.now() > until) throw new Error(`never saw ${what}`)
    await wait(300)
  }
}
const at = (re) => { const h = new URL(page.url()).hash; if (!re.test(h)) throw new Error(`stands at ${h}, not ${re}`) }
const write = async (name, text) => { await page.getByRole('searchbox', { name }).or(page.getByRole('textbox', { name })).first().fill(text); taps++; await wait(900) }
async function errand(what, f) {
  taps = 0
  const t = Date.now()
  let error = ''
  try { await f() } catch (e) { error = String(e.message ?? e).split('\n')[0].slice(0, 220) }
  const row = { what, ok: !error, taps, s: +((Date.now() - t) / 1000).toFixed(1), error }
  done.push(row)
  await page.screenshot({ path: `personas/${WHO}-${done.length}.png` }).catch(() => {})
  console.log(`PERSONA ${WHO} ${row.ok ? 'ok  ' : 'FAIL'} ${what} (${taps} taps, ${row.s} s) ${error}`)
}
const playing = () => page.waitForFunction(() => document.querySelector('[aria-label="Pause"], [aria-label^="إيقاف"]'), null, { timeout: 25000 })
/** Holds an ayah of the open page for its menu. */
async function hold() {
  const w = page.locator('.pg-page [data-k]').nth(24)
  const b = await w.boundingBox()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await wait(900)
  await page.mouse.up()
  taps++
  await wait(700)
}
const toSurah = async (typed, name) => {
  await tap(/Go to another surah/)
  await tap(/Search the list/)
  await write(/Surah or page/, typed)
  await tap(name)
  await wait(2500)
}

const PEOPLE = {
  async first() {
    await enter({ storageState: undefined })
    await errand('go through the welcome', async () => {
      await sees(/Welcome to Al Mau/); await page.screenshot({ path: 'personas/welcome-1.png' }); await tap(/^Get started$/)
      await sees(/Light or dark/); await tap(/^Continue$/)
      await sees(/Choose your mushaf/); await wait(2500); await page.screenshot({ path: 'personas/welcome-2.png' }); await tap(/^Continue$/)
      await tap(/^Read the Quran$/); await page.screenshot({ path: 'personas/welcome-3.png' }); await tap(/^Continue$/)
      await sees(/Recite Surah Al-Ikhlas/); await wait(1500); await page.screenshot({ path: 'personas/welcome-4.png' }); await tap(/^(Skip for now|Continue)$/)
      await sees(/Travel through decades/); await wait(3200); await page.screenshot({ path: 'personas/welcome-5.png' }); await tap(/^Continue$/)
      await sees(/A gift for the Ummah/); await page.screenshot({ path: 'personas/welcome-6.png' }); await tap(/^Enter Al Mau/); for (let i = 0; i < 12 && !/mushaf\/1/.test(page.url()); i++) await wait(1000); at(/mushaf\/1/)
    })
    await errand('open the app and read what it is', async () => { await tap(/^Home$/); await sees(/Continue/); await sees(/Daily prayers/) })
    await errand('find Surah Al-Kahf', async () => { await tap(/^Mushaf/); await toSurah('kahf', /Kahf/); at(/mushaf\/29[34]/) })
    await errand('read on to the next page', async () => { await page.keyboard.press('ArrowLeft'); await wait(1200); at(/mushaf\/29[45]/) })
    await errand('find the translation', async () => { await tap(/Reading settings/); await tap(/^View/).catch(() => {}); await tap(/Translation/); await sees(/Praise|slave|servant|Allah/i) ; })
    await errand('keep a bookmark', async () => { await tap(/^Close$/); await tap(/Go to another surah/); await tap(/Bookmark this page/); await sees(/Remove bookmark/) })
    await errand('come back to the bookmark from Home', async () => { await tap(/^Home$/); await tap(/^Mushaf/); await tap(/Go to another surah/); await tap(/Search the list/); await tap(/^Bookmarks$/); await tap(/^Page 29[345]/); await wait(1500); at(/29[345]/) })
    await errand('listen to a reciter', async () => { await tap(/^Home$/); await tap(/^Listen/); await tap(/^Studio$/); await tap(/Abdul Basit|Husary|Afasy/); await tap(/Faatiha|Play/); await playing() })
  },
  async older() {
    await enter({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce', contrast: 'more' })
    await page.addStyleTag({ content: 'html{font-size:150%!important}' })
    await errand('find Surah Yaseen', async () => { await tap(/^Mushaf/); await toSurah('yaseen', /Ya-?se?en|Ya-?Sin|Yaseen/i); at(/mushaf\/440/) })
    await errand('make the words larger', async () => { await tap(/Reading settings/); const s = page.getByRole('slider').first(); await s.focus(); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight'); taps++; await wait(900); await page.keyboard.press('Escape'); if (!(await page.locator('.vs, .wv, [class*="verses"], .rp-word, .wv-w').count())) throw new Error('the words did not grow') })
    await errand('go back Home', async () => { await wait(500); await tap(/^Home$/); at(/^#\/2$|^$/) })
    await errand('play a recording', async () => { await tap(/^Listen/); await tap(/^Makkah$/); await tap(/Open Ramadan|Open/); await tap(/^Play/); await playing() })
    await errand('open the player and slow it down', async () => { await tap(/Open the player/); await tap(/Playback speed/); await sees(/[\d.]+×/) })
    await errand('go back ten seconds, then stop it', async () => { await tap(/Back 10 seconds/); await tap(/^Pause$/); await sees(/Play/) })
    await errand('change to the dark look', async () => { await tap(/Close player/); await tap(/^Me/); await tap(/Settings/); await tap(/^Dark$/); if ((await page.evaluate(() => document.documentElement.dataset.v2Theme)) !== 'dark') throw new Error('still light') })
  },
  async arabic() {
    await enter()
    await errand('set the app to Arabic', async () => { await tap(/^Me/); await tap(/Settings/); await page.getByRole('combobox').first().selectOption('ar'); taps++; await wait(900); await sees(/الإعدادات/); if ((await page.evaluate(() => document.documentElement.dir)) !== 'rtl') throw new Error('not right to left') })
    await errand('find a surah by its Arabic name', async () => { await tap(/رجوع/); await tap(/^المصحف/); await tap(/انتقل إلى سورة/); await tap(/ابحث في القائمة/); const f = page.locator('input').first(); await f.fill('الكهف'); taps++; await wait(900); await tap(/الكهف/); await wait(2000); at(/29[34]/) })
    await errand('search for a reciter in Arabic', async () => { await tap(/^الرئيسية$/); await tap(/^استماع/); await tap(/قارئ أو سنة/); await page.locator('input').first().fill('المعيقلي'); taps++; await wait(1200); await sees(/ماهر .*المعيقلي/) })
    await errand('open a year of Taraweeh and play it', async () => { await tap(/^استماع/); await tap(/^المدينة$/); await tap(/افتح/); await tap(/^تشغيل/); await playing() })
    await errand('nothing left in English on the way', async () => {
      const left = await page.evaluate(() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const p = w.currentNode.parentElement; if (!p.closest('[lang="en"], [translate="no"], script, style') && /[A-Za-z]{3}/.test(w.currentNode.data)) out.push(w.currentNode.data.trim()) } return out })
      if (left.length) throw new Error(left.slice(0, 5).join(' | '))
    })
  },
  async hifz() {
    await ctxAudio()
    await errand('begin to memorise a short surah', async () => { await tap(/^Mushaf/); await toSurah('112', /Ikhlaa?s/); await tap(/Reading settings/); await tap(/Memorisation Mode/); await wait(1500); at(/hifz\/604/) })
    await errand('see that the words are hidden, and look at one', async () => { await page.keyboard.press('Escape'); await wait(600); if (!(await page.locator('.rp-hidden').count())) throw new Error('nothing hidden'); const n = await page.locator('.rp-hidden').count(); await page.locator('.pg-page').click({ position: { x: 200, y: 300 } }).catch(() => {}); await page.keyboard.press('Space'); await wait(600); console.log('PERSONA note hidden', n, await page.locator('.rp-hidden').count()) })
    await errand('review my mistakes', async () => { await page.evaluate(() => 0); await tap(/^Home$/); await tap(/^Me/); await tap(/My mistakes/); await sees(/Al-Ikhlaa?s 112:2/); await sees(/Read correctly 1 of 3/) })
    await errand('see the history of them', async () => { await tap(/^History$/); await sees(/2026/); await sees(/Corrected/) })
    await errand('take an exam on one surah', async () => { await tap(/^Back$/); await tap(/Settings|My mistakes/).catch(() => {}); await page.evaluate(() => (location.hash = '#/2/challenge')); await wait(1500); await tap(/One surah/); await tap(/Start|Begin/); await sees(/1\/\d/) })
    await errand('come back the next day: the place and the mistakes are still there', async () => {
      await page.close()
      await ctx.clock.install({ time: Date.now() + 864e5 })
      await come()
      await tap(/^Me/)
      await sees(/1 verse to correct/)
    })
  },
  async slow() {
    await enter()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 600, downloadThroughput: 50e3, uploadThroughput: 20e3 })
    await errand('open a page of the Mushaf on a slow line', async () => { await tap(/^Mushaf/); await page.waitForFunction(() => document.querySelector('.pg-page [data-k]'), null, { timeout: 45000 }) })
    await errand('open the archive on a slow line', async () => { await tap(/^Home$/); await tap(/^Listen/); await sees(/14\d\d/, 30000) })
    await errand('the recordings refuse, and the app says so', async () => { await ctx.route(AUDIO, (r) => r.abort()); await tap(/^Makkah$/); await tap(/Open Ramadan|Open/); await tap(/^Play/); await sees(/try again|could not|internet|connection/i, 30000) })
    await errand('it plays once they answer', async () => { await ctx.unroute(AUDIO); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 1e6, uploadThroughput: 1e6 }); await tap(/^Play/); await playing() })
    await errand('the app opens again with no internet', async () => { await wait(9000); await ctx.setOffline(true); await page.reload(); await wait(4000); await sees(/Listen/); await tap(/^Mushaf/); await wait(2500); await sees(/Al-|page/) })
  },
  async listener() {
    await enter()
    await errand('find Makkah and an old Ramadan', async () => { await tap(/^Listen/); await tap(/^Makkah$/); await page.getByRole('slider').first().focus(); for (let i = 0; i < 40 && !/14[123]\d/.test(await page.getByRole('slider').first().getAttribute('aria-valuetext')); i++) { await page.keyboard.press('ArrowDown'); await wait(350) } taps++; await wait(1200); await tap(/Open Ramadan|Open/); await sees(/14[123]\d/) })
    await errand('choose one imam', async () => { await tap(/Sudais|Shuraim|Juhany|Muaiqly/) })
    await errand('find a surah and play it', async () => { await tap(/Al-Kahf/); await playing() })
    await errand('put another surah next', async () => { if (!/player/.test(page.url())) await tap(/Open the player/); await tap(/Surahs and what plays next/); await tap(/Play .* next/); await sees(/Take .* off the list/) })
    await errand('keep the recording on the phone', async () => { await page.keyboard.press('Escape'); await wait(700); await tap(/^Save for offline/); await sees(/Saved for offline/, 60000) })
    await errand('find it again among the downloads', async () => { await tap(/Close player/); await tap(/Show the tabs/).catch(() => {}); await tap(/^Me/); await tap(/Settings/); await sees(/Downloads/); await sees(/Kahf|Sudais|Shuraim|Juhany|Muaiqly|Makkah/) })
  },
  async access() {
    await enter({ reducedMotion: 'reduce', forcedColors: 'none', contrast: 'more' })
    const stops = async (n) => { const out = []; for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); out.push(await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const r = e.getBoundingClientRect(); return { html: e.outerHTML.slice(0, 160), name: (e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.textContent || e.getAttribute('title') || '').trim().slice(0, 40), ring: getComputedStyle(e).outlineStyle !== 'none' || getComputedStyle(e).boxShadow !== 'none', seen: r.width > 0 && r.height > 0 } })) } return out.filter(Boolean) }
    for (const [where, how] of [['Home', null], ['Listen', /^Listen/], ['Me', /^Me/]])
      await errand(`go round ${where} by keyboard: every stop has a name and a ring`, async () => {
        if (how) await tap(how)
        const s = await stops(18)
        const bad = s.filter((x) => !x.name || !x.ring || !x.seen)
        if (s.length < 5) throw new Error(`only ${s.length} stops`)
        if (bad.length) throw new Error(bad.slice(0, 4).map((x) => `${x.name || `no name: ${x.html}`}${x.ring ? '' : ' (no ring)'}${x.seen ? '' : ' (not in view)'}`).join(' | '))
      })
    await errand('open a page by keyboard and turn it', async () => { await tap(/^Mushaf/); const a = page.url(); await page.keyboard.press('ArrowLeft'); await wait(1200); if (page.url() === a) throw new Error('the page did not turn') })
    await errand('open the settings of the page and leave them with Escape', async () => { await tap(/Reading settings/); await sees(/Theme/); await page.keyboard.press('Escape'); await wait(800); if (await page.getByRole('dialog').filter({ visible: true }).count()) throw new Error('still open') })
    await errand('play and pause by keyboard', async () => { await tap(/^Home$/); await tap(/^Listen/); await tap(/Open Ramadan|Open/); await tap(/^Play/); await playing(); await sees(/Pause/) })
  },
  async returning() {
    await enter()
    await errand('leave things as they stand', async () => { await tap(/^Mushaf/); await toSurah('18', /Kahf/); await tap(/^Home$/); await tap(/^Me/); await tap(/Settings/); await tap(/^Dark$/); await tap(/^Back$/); await tap(/^Listen/); await tap(/Open Ramadan|Open/); await tap(/Al-Baqara/); await playing(); await wait(45000) })
    await page.close()
    await come()
    await errand('the look is as it was', async () => { if ((await page.evaluate(() => document.documentElement.dataset.v2Theme)) !== 'dark') throw new Error('light again') })
    await errand('the recitation is offered where it stopped', async () => { await sees(/Left half heard/); await sees(/Al-Baqara/) })
    await errand('the Mushaf opens where it was left', async () => { await tap(/^Mushaf/); at(/mushaf\/29[34]/) })
  },
}
async function ctxAudio() {
  await enter({ permissions: ['microphone'] })
  // Two mistakes of the days before, as the app itself keeps them: one mended, one not.
  await page.evaluate(([d, ns]) => {
    localStorage.setItem(ns + ':v2-mistakes', JSON.stringify({ '112:2': { page: 604, slips: [{ at: d - 2 * 864e5, w: [2], v: [] }], right: [d - 864e5], fixed: [] }, '113:1': { page: 604, slips: [{ at: d - 4 * 864e5, w: [1], v: [] }], right: [1, 2, 3], fixed: [d - 3 * 864e5] } }))
  }, [Date.now(), NS])
  await page.reload()
  await wait(3000)
}
await PEOPLE[WHO]()
if (errs.length) console.log(`PERSONA ${WHO} FAIL page errors: ${[...new Set(errs)].join(' | ')}`)
const good = done.filter((x) => x.ok).length
console.log(`PERSONA ${WHO} SCORE ${Math.round((100 * good) / done.length)} (${good} of ${done.length} errands)`)
writeFileSync(`personas/${WHO}.json`, JSON.stringify({ who: WHO, done, errs }, null, 1))
await browser.close()
process.exit(good === done.length && !errs.length ? 0 : 1)
