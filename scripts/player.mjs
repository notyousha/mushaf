// The full player (src/v2/PlayerArt.tsx): a surah drawn from its ayahs, and the two mosques, in both themes and four sizes
// (.github/workflows/above.yml). Pictures go to above/.
import { settled } from './lib/settled.mjs'
import { chromium, webkit } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' }
const server = createServer((req, res) => {
  const p = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4173, r))
mkdirSync('above', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, ...x) => (ok || bad++, console.log(ok ? 'ok  ' : 'FAIL', ...x))
const which = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'
const browser = await (which === 'webkit' ? webkit : chromium).launch()

async function open(name, theme, [width, height], from, surah, { lang = 'en', ...more } = {}) {
  const ctx = await browser.newContext({ storageState: settled, viewport: { width, height }, deviceScaleFactor: 2, colorScheme: theme === 'light' ? 'dark' : 'light', serviceWorkers: 'block', hasTouch: true, ...more })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, name, String(e).slice(0, 240)))
  await page.addInitScript((theme) => localStorage.setItem('mushaf-preview:v2-theme', theme), theme)
  await page.addInitScript((l) => localStorage.setItem('mushaf-preview:v2-lang', l), lang)
  await page.addInitScript(() => { const P = HTMLMediaElement.prototype, was = P.play; P.play = function () { window.__au = this; return was.call(this) } })
  await page.goto('http://localhost:4173' + BASE + `#/2/reciter/${from}`)
  await page.locator('.sh-surah').nth(surah - 1).click()
  await wait(500)
  await page.evaluate(() => (location.hash = '#/2/player'))
  await page.waitForSelector('.pl-sky')
  await wait(6000)
  const fits = await page.evaluate(() => {
    const box = (q) => document.querySelector(q)?.getBoundingClientRect()
    const lum = (c) => (([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255)(c.match(/[\d.]+/g).map(Number))
    const pl = document.querySelector('.pl')
    const [art, bar, ayah, body] = ['.pl-art', '.pl-bar', '.pl-ayah', '.pl-body'].map(box)
    return { ground: ['--top', '--ground'].map((k) => lum(pl.style.getPropertyValue(k))), art: [art.width, art.height].map(Math.round), bar: Math.round(innerHeight - bar.bottom), scrolls: pl.scrollHeight - pl.clientHeight, wide: document.documentElement.scrollWidth - innerWidth, overlap: ayah ? Math.round(ayah.bottom - body.top) : null }
  })
  say(theme === 'light' ? Math.min(...fits.ground) > 0.8 : Math.max(...fits.ground) < 0.25, name, 'keeps the theme', JSON.stringify(fits))
  say(Math.abs(fits.art[0] - fits.art[1]) < 2 && fits.bar >= 0 && fits.scrolls <= 0 && fits.wide <= 0 && !(fits.overlap > 0), name, 'all on one screen')
  // The surah's Arabic name in the heart of its flower, whatever the language: whole, and inside the circle.
  const heart = await page.evaluate(() => {
    const [o, i] = ['.pl-art-ar', '.pl-art-ar .fit-ar'].map((q) => document.querySelector(q))
    return o?.offsetWidth && { text: o.textContent.trim(), room: Math.round(o.getBoundingClientRect().width), wide: Math.round(i?.getBoundingClientRect().width ?? 999), size: i && getComputedStyle(i).fontSize }
  })
  if (heart) say(/^[\u0621-\u064a ]+$/.test(heart.text) && heart.wide <= heart.room + 1, name, 'the Arabic name is in the flower', JSON.stringify(heart))
  return { ctx, page, shot: (n) => page.screenshot({ path: `above/${which}-${name}-${n}.png` }) }
}
const still = async (...a) => {
  const { ctx, page, shot } = await open(...a)
  await page.waitForSelector('.pl-play[aria-label=Pause]', { timeout: 15000 }).catch(() => console.log('NOTE', a[0], 'has not started'))
  await wait(2500)
  await shot('playing')
  await ctx.close()
}
const PHONE = [393, 852]
const run = [
  // A surah: the petals fill, a tap on one plays from it, a tap beside hides the controls, a pull is for the next surah.
  async () => {
    const { ctx, page, shot } = await open('mulk-dark', 'dark', PHONE, 'dosari', 67)
    const ayah = () => page.evaluate(() => Number(document.querySelector('.pl-ayah-n')?.textContent.replace(/\D/g, '') ?? 0))
    await page.waitForSelector('.pl.timed', { timeout: 15000 }).catch(() => console.log('NOTE no timings yet'))
    await wait(2500)
    await shot('playing')
    const c = await page.locator('.pl-art').boundingBox()
    const [x, y] = [c.x + c.width / 2, c.y + c.height / 2]
    // Half way round the outer ring.
    await page.mouse.click(x + 2, y + c.height * 0.44)
    await wait(3000)
    const at = await ayah()
    say(at > 15 && at < 30, 'a tap on the outer ring plays from its ayah:', at)
    await shot('petal')
    // Held on a petal, then round the ring: it names each ayah, and plays from the last when let go.
    await page.mouse.move(x + 2, y + c.height * 0.44)
    await page.mouse.down()
    await wait(400)
    for (let i = 1; i <= 10; i++) await page.mouse.move(x + Math.sin(i * 0.12) * c.height * 0.44, y + Math.cos(i * 0.12) * c.height * 0.44).then(() => wait(40))
    const found = Number((await page.locator('.pl-where small').textContent()).replace(/\D/g, ''))
    await shot('find')
    await page.mouse.up()
    await wait(2500)
    say(found > at && (await ayah()) === found && (await page.locator('.pl-body h1').textContent()) === 'Al-Mulk', 'held and drawn round it finds an ayah, and plays from it:', found, await ayah())
    await page.mouse.click(x, y)
    await wait(900)
    await page.locator('.pl-play').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {})
    say(await page.locator('.pl-play').isHidden(), 'a tap in the middle leaves the picture and the words')
    await shot('full')
    await page.mouse.click(30, 830)
    await wait(600)
    say(await page.locator('.pl-play').isVisible(), 'a tap anywhere brings the controls back')
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) await page.mouse.move(x - i * 20, y).then(() => wait(30))
    await shot('pull')
    await page.mouse.up()
    for (const ms of [250, 500, 900]) await wait(ms).then(() => shot(`next-${ms}`))
    say((await page.locator('.pl-body h1').textContent()) === 'Al-Qalam', 'a pull goes to the next surah:', await page.locator('.pl-body h1').textContent())
    say(await page.locator('.pl-play').isVisible(), 'and the pull was not a tap')
    await ctx.close()
  },
  // The word being said is lit and moves on with the voice; a word, an ayah, a range and a speed can each be asked for.
  async () => {
    for (const [name, theme, from, n] of [['words-light', 'light', 'dosari', 67], ['warsh-dark', 'dark', 'husary-warsh', 67]]) {
      const { ctx, page, shot } = await open(name, theme, PHONE, from, n)
      const lit = () => page.evaluate(() => {
        const on = [...document.querySelectorAll('.pl-ayah .cur [data-is=on]')]
        return { on: on.length, w: on[0] && `${document.querySelector('.pl-ayah-n')?.textContent}:${on[0].dataset.w}`, font: on[0] && getComputedStyle(on[0]).fontFamily }
      })
      const at = () => page.evaluate(() => Number(document.querySelector('.pl-ayah-n')?.textContent.replace(/\D/g, '')))
      await page.waitForSelector('.pl-ayah .cur [data-is=on]', { timeout: 60000 }).catch(async () => console.log('NOTE', name, JSON.stringify(await page.evaluate(() => ({ cls: document.querySelector('.pl')?.className, times: document.querySelector('.pl-times')?.textContent, play: document.querySelector('.pl-play')?.ariaLabel, error: document.querySelector('.pl-error')?.textContent, files: performance.getEntriesByType('resource').filter((r) => /timings-|warsh|layout/.test(r.name)).map((r) => `${r.name.split('/').pop()} ${Math.round(r.duration)}ms ${r.responseStatus}`) })))))
      const seen = new Set()
      let most = 0
      for (let i = 0; i < 40; i++) {
        const l = await lit()
        most = Math.max(most, l.on)
        if (l.w) seen.add(l.w)
        await wait(100)
      }
      say(seen.size >= 3 && most === 1, name, 'one word at a time is lit, and it moves on:', [...seen].join(' '))
      if (from.includes('warsh')) say(/kf-warsh/.test((await lit()).font ?? ''), name, "in its own reading's letters", (await lit()).font)
      await shot('word')
      const a = await at()
      await page.getByRole('button', { name: 'Next ayah' }).click()
      await wait(900)
      const b = await at()
      say(b === a + 1 || b === a + 2, name, 'next ayah:', a, b)
      await page.getByRole('button', { name: 'Previous ayah' }).click()
      await wait(700)
      say((await at()) < b || b === 1, name, 'previous ayah:', await at())
      // Stopped, so that the word asked for is the word still lit.
      await page.locator('.pl-play').click()
      const word = page.locator('.pl-ayah .cur [data-w]').nth(1)
      await word.click()
      await wait(700)
      say((await word.getAttribute('data-is')) === 'on', name, 'a tap on a word goes to it:', JSON.stringify(await lit()))
      await page.getByRole('button', { name: /^Playback speed/ }).click()
      await wait(900)
      await shot('sheet')
      const sheet = page.getByRole('dialog')
      await sheet.getByRole('button', { name: '1.5×' }).click()
      await sheet.getByRole('button', { name: 'Ayahs', exact: true }).click()
      await wait(400)
      say((await sheet.locator('select').count()) === 2, name, 'a range of ayahs can be chosen')
      say(await sheet.evaluate((x) => x.scrollWidth <= x.clientWidth), name, 'the sheet has no sideways scroll')
      await shot('range')
      const meaning = sheet.getByRole('switch', { name: 'Translation under the ayah' })
      if (await meaning.count()) await meaning.click()
      await page.keyboard.press('Escape')
      await wait(1500)
      say((await page.locator('.pl-controls').textContent()).includes('1.5×'), name, 'the speed is kept')
      if (from === 'dosari') say((await page.locator('.pl-said').textContent()).length > 5, name, 'the translation stands under the ayah')
      await shot('meaning')
      const frames = page.evaluate(() => new Promise((done) => { let n = 0; const t = performance.now(); const f = () => (n++, performance.now() - t < 1500 ? requestAnimationFrame(f) : done(n)); requestAnimationFrame(f) }))
      say((await Promise.race([frames, wait(12000).then(() => 0)])) > 5, name, 'the page still draws')
      say(await page.evaluate(() => { const [s, b, a] = ['.pl-said', '.pl-body', '.pl-ayah'].map((q) => document.querySelector(q)?.getBoundingClientRect()); return !s || (s.height > 15 && s.bottom <= b.top + 1 && a.bottom <= s.top + 1) }), name, 'the translation has its own room')
      const face = await page.locator('.pl-art').boundingBox()
      await page.mouse.click(face.x + face.width / 2, face.y + face.height / 2)
      await wait(900)
      await shot('bare')
      say(await page.evaluate(() => { const e = document.querySelector('.pl-ayah'); return e.scrollHeight <= e.clientHeight + 1 }), name, 'the whole ayah shows with the controls away')
      // Back again: at every frame the words are clear of whatever can be seen of the controls.
      const met = page.evaluate(() => new Promise((done) => {
        const t = performance.now(), hits = []
        const look = () => {
          const body = document.querySelector('.pl-body'), top = body.getBoundingClientRect().top, seen = Number(getComputedStyle(body).opacity)
          const low = Math.max(...[...document.querySelectorAll('.pl-ayah .cur .pl-ayah-text, .pl-said')].map((e) => e.getBoundingClientRect().bottom))
          if (seen > 0.15 && low > top + 6) hits.push(`${Math.round(performance.now() - t)}ms ${Math.round(low - top)}px at ${seen.toFixed(2)}`)
          performance.now() - t < 1400 ? requestAnimationFrame(look) : done(hits)
        }
        document.querySelector('.pl-face').click()
        look()
      }))
      const hits = await met
      // One late frame of a busy machine is no overlap anyone sees.
      say(hits.length < 2, name, 'the words are clear of the controls as they come back', hits.slice(0, 4).join(', '))
      await ctx.close()
    }
  },
  // Madinah: open while it plays, folded when it is stopped.
  async () => {
    for (const theme of ['light', 'dark']) {
      const { ctx, page, shot } = await open(`madinah-${theme}`, theme, PHONE, 'nabawi-1447', 50)
      await page.waitForSelector('.pl-play[aria-label=Pause]', { timeout: 20000 }).catch(() => {})
      const on = await page.locator('.pl-play').getAttribute('aria-label')
      say(on === 'Pause', theme, 'Madinah plays')
      await wait(5000)
      await shot('playing')
      await page.locator('.pl-play').click()
      for (const ms of [700, 5000]) await wait(ms).then(() => shot(`stopped-${ms}`))
      await ctx.close()
    }
  },
  async () => {
    for (const [name, theme, size, from, n, more] of [
      ['baqarah-light', 'light', PHONE, 'dosari', 2],
      ['makkah-light', 'light', PHONE, 'haram-1447', 67],
      ['makkah-dark', 'dark', PHONE, 'haram-1447', 67],
      ['short-dark', 'dark', [375, 620], 'dosari', 108],
    ]) await still(name, theme, size, from, n, more)
  },
  // The name in the flower in every language, the longest ones too.
  async () => {
    for (const [name, theme, size, from, n, more] of [
      ['baqarah-dark', 'dark', PHONE, 'dosari', 2],
      ['baqarah-urdu', 'dark', PHONE, 'dosari', 2, { lang: 'ur' }],
      ['baqarah-arabic', 'dark', PHONE, 'dosari', 2, { lang: 'ar' }],
      ['munafiqun-dark', 'dark', PHONE, 'dosari', 63],
      ['mumtahana-urdu', 'light', PHONE, 'dosari', 60, { lang: 'ur' }],
    ]) await still(name, theme, size, from, n, more)
  },
  async () => {
    for (const [name, theme, size, from, n, more] of [
      ['small-light', 'light', [320, 568], 'dosari', 18],
      ['wide-light', 'light', [1366, 768], 'dosari', 36],
      ['wide-dark', 'dark', [1366, 768], 'nabawi-1447', 36],
      ['still-light', 'light', PHONE, 'dosari', 1, { reducedMotion: 'reduce' }],
    ]) await still(name, theme, size, from, n, more)
  },
]
await Promise.all(run.map((f) => f().catch((e) => say(false, String(e).slice(0, 300)))))
// Alone: it is timed.
// An ayah over again with the reader's turn after it, in silence; it goes on when the player is left for the Mushaf.
const again = async () => {
  const { ctx, page, shot } = await open('again-dark', 'dark', PHONE, 'dosari', 112)
  const name = 'again'
  await page.waitForSelector('.pl.timed .pl-ayah .cur', { timeout: 30000 })
  await page.getByRole('button', { name: /^Playback speed/ }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'This ayah' }).click()
  await sheet.getByRole('button', { name: '5×', exact: true }).click()
  await sheet.getByRole('switch', { name: 'Your turn after each' }).click()
  await wait(600)
  await shot('sheet')
  say(await sheet.evaluate((x) => x.scrollWidth <= x.clientWidth), name, 'the sheet has no sideways scroll')
  await page.keyboard.press('Escape')
  const watch = (ms) => page.evaluate((ms) => new Promise((done) => {
    const out = [], t = performance.now()
    let [lit, dark] = [false, 0]
    const id = setInterval(() => {
      const a = window.__au
      if (document.querySelector('.pg-page')?.dataset.said) lit = true
      else if (lit) dark++
      const last = out.at(-1)
      if (!last || last.muted !== a.muted || a.currentTime < last.to - 0.3) out.push({ muted: a.muted, from: +a.currentTime.toFixed(2), to: a.currentTime })
      else last.to = a.currentTime
      if (performance.now() - t > ms) (clearInterval(id), done({ out, unlit: lit ? dark : -1, paused: a.paused, label: document.querySelector('.pl-where small')?.textContent }))
    }, 40)
  }), ms)
  const mine = page.waitForFunction(() => window.__au?.muted, null, { timeout: 30000 }).then(() => wait(700)).then(() => shot('turn')).then(() => page.locator('.pl-where small').textContent())
  say((await mine.catch((e) => String(e))) === 'Your turn', name, 'the reader is told it is their turn')
  await page.evaluate(() => (location.hash = '#/2/mushaf/604'))
  say(await page.waitForFunction(() => window.__au.muted && /Your turn/.test(document.body.innerText), null, { timeout: 20000 }).then(() => true, () => false), name, 'the Mushaf says whose turn it is')
  await shot('mushaf-turn')
  const { out, paused, unlit } = await watch(26000)
  // On the way back to the ayah none was, and the whole page flashed.
  say(unlit === 0, name, 'a word is lit at every moment; looks without one:', unlit)
  const whole = out.slice(1, -1)
  say(!paused && whole.length >= 2 && whole.some((x) => x.muted) && whole.some((x) => !x.muted), name, 'over the Mushaf it goes on, he and then the reader:', JSON.stringify(out.map((x) => [x.muted ? 'turn' : 'he', x.from, +x.to.toFixed(2)])))
  say(whole.every((x) => Math.abs(x.from - whole[0].from) < 0.5 && Math.abs(x.to - whole[0].to) < 0.5), name, 'the same ayah each time, whole')
  await shot('mushaf')
  await ctx.close()
}
await again().catch((e) => say(false, String(e).slice(0, 300)))
// Frames a second, one page at a time, on a machine without a graphics card.
// The drawings beside the surahs on a reciter's page.
for (const [theme, width] of [['light', 402], ['dark', 402], ['dark', 360]]) {
  const ctx = await browser.newContext({ storageState: settled, serviceWorkers: 'block', viewport: { width, height: 874 }, deviceScaleFactor: 2, colorScheme: theme })
  await ctx.addInitScript((t) => localStorage.setItem('mushaf-preview:v2-theme', t), theme)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, 'the list', 'error:', e.message))
  await page.goto('http://localhost:4173' + BASE + '#/2/reciter/dosari')
  await page.waitForSelector('.sh-mark')
  for (const [n, y] of [[1, 500], [67, 0]]) {
    if (n === 1) await page.evaluate((y) => scrollTo(0, y), y)
    else await page.locator('.sv-row').nth(66).scrollIntoViewIfNeeded()
    const drawn = await page.waitForFunction((n) => {
      const c = document.querySelectorAll('.sv-row')[n - 1].querySelector('canvas')
      return c.width === c.height && c.width > 60 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)
    }, n, { timeout: 15000 }).then(() => true, () => false)
    say(drawn, 'list', theme, width, 'surah', n, 'is drawn')
    await wait(500)
    await page.screenshot({ path: `above/${which}-list-${theme}-${width}-${n}.png` })
  }
  say(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'list', theme, width, 'no sideways scroll')
  await ctx.close()
}
for (const [from, n] of [['dosari', 67], ['dosari', 2], ['nabawi-1447', 50]]) {
  const { ctx, page } = await open(`rate-${from}-${n}`, 'dark', PHONE, from, n)
  console.log('RATE', which, from, n, await page.evaluate(() => new Promise((done) => {
    let [n, t0] = [0, performance.now()]
    const tick = () => (n++, performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : done(Math.round(n / 2)))
    requestAnimationFrame(tick)
  })))
  await ctx.close()
}
await browser.close()
server.close()
process.exit(bad ? 1 : 0)
