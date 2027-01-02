// The bare screens of what is new (khutbahs, Witr duas, Fath, whose voice, translation, Home) for the connected store
// pictures: node scripts/new-shots.mjs en|ar|ur phone|fold|tablet|desk. Every screen is the app at work: the recordings play,
// Fath hears a real reciter stop (fath.wav), and the voice is named by the app itself from who.mp3.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const [lang = 'en', kind = 'phone', wanted = ''] = process.argv.slice(2)
const [W, H, S] = { phone: [440, 956, 3], fold: [672, 774, 4], tablet: [1280, 800, 3], desk: [1440, 900, 2.5] }[kind]
const NAME = kind === 'phone' ? 'raw' : kind
const URL0 = 'http://localhost:5177/mushaf-preview/'
const server = spawn('npx', ['vite', 'preview', '--port', '5177', '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(4000)
const args = (wav) => ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve(wav)}`]
// Google's own Chrome: the khutbahs' sound and film need its codecs.
const launch = (wav) => chromium.launch({ channel: 'chrome', args: args(wav) }).catch((e) => (console.log('no chrome', String(e).slice(0, 120)), chromium.launch({ args: args(wav) })))
const main = await launch('voice.wav')
const stuck = await launch('fath.wav%noloop')
// Urdu: the meanings in Urdu, the menus in English, as the app has them.
const SAYS = lang === 'ur' ? { glossLang: 'ur', meaning: 'ur-jalandhry' } : { glossLang: 'en' }
const key = (k) => `mushaf-preview:${k}`
const now = Date.now(), DAY = 864e5
const KEPT = {
  '2:255': { page: 42, slips: [{ at: now - 3 * DAY, w: [6], v: [] }, { at: now - 4e6, w: [12], v: [] }], right: [now - 3e6], fixed: [] },
  '2:256': { page: 42, slips: [{ at: now - 2 * DAY, w: [4], v: [] }], right: [], fixed: [] },
}
const go = (p, hash, ms) => p.evaluate((h) => (location.hash = h), hash).then(() => wait(ms))
/** A khutbah or a dua, playing from the word asked for. */
const speech = (id, word, mode) => async (p) => {
  await p.evaluate(([k, m]) => localStorage.setItem(k, m), [key('khutbah-mode'), mode])
  await go(p, `#/2/khutbah/${id}`, 1500)
  await p.locator(`[data-i="${word}"]`).waitFor({ state: 'attached', timeout: 40000 })
  await p.evaluate((w) => document.querySelector(`[data-i="${w}"]`).click(), word)
  await p.waitForFunction((w) => Number(document.querySelector('.kh-words .at')?.dataset.i) > w, word, { timeout: 40000 })
  await wait(2200)
  console.log('       at word', await p.evaluate(() => document.querySelector('.kh-words .at')?.textContent), '; film', await p.evaluate(() => { const v = document.querySelector('.kh-face video'); return `${v?.videoWidth}x${v?.videoHeight} ${v?.error?.code ?? ''}` }))
}
const place = (n) => async (p) => {
  await go(p, '#/2', 5000)
  await p.evaluate((n) => document.querySelectorAll('.ab-sw button')[n].click(), n)
  await wait(18000)
}
const reader = (view, page) => async (p) => {
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [key('v2-reader'), JSON.stringify({ view, v: 2, ...SAYS })])
  await p.reload()
  await go(p, `#/2/mushaf/${page}`, 7000)
}
const fath = (until) => async (p) => {
  await go(p, '#/2/fath/67', 4000)
  await p.locator('.fa .rd-main').click()
  await p.waitForFunction(() => { const b = document.querySelector('.fa .rd-main'); return b && !b.disabled && !/\d/.test(b.textContent) }, null, { timeout: 150000 })
  await p.locator('.fa .rd-main').click()
  await p.locator('.fa-stage').waitFor({ timeout: 20000 })
  if (until === 'listen') return wait(5000)
  await p.locator('.fa-light.say').waitFor({ timeout: 90000 })
  if (until === 'say') return wait(250)
  await wait(3500)
  await p.locator('.fa-stage').focus()
  await p.keyboard.press('Enter')
  await p.locator('.fa-end li').first().waitFor({ timeout: 10000 })
  await wait(900)
}
const SHOTS = {
  home: ['dark', place(0)],
  'home-light': ['light', place(0)],
  madinah: ['dark', place(1)],
  // What is read today, each surah its own flower (Home, 1 January 2027).
  day: ['dark', async (p) => { await place(0)(p); await p.evaluate(() => { const h = document.querySelector('.nh-day h2'); for (let e = h.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) || e === document.scrollingElement) { e.scrollTop += h.getBoundingClientRect().top - innerHeight * 0.085; break } }); await wait(5000) }],
  khutbah: ['dark', speech('23166', 107, 'words')],
  'khutbah-said': ['dark', speech('23166', 107, 'sentences')],
  'khutbah-arabic': ['dark', speech('23166', 107, 'arabic')],
  'dua-arabic': ['dark', speech('132339', 65, 'arabic')],
  'khutbah-light': ['light', speech('23166', 107, 'sentences')],
  'khutbah-film': ['dark', speech('136435', 82, 'sentences')],
  khutbahs: ['dark', (p) => go(p, '#/2/khutbah', 7000)],
  dua: ['dark', speech('132339', 65, 'words')],
  'dua-said': ['dark', speech('132339', 65, 'sentences')],
  duas: ['dark', (p) => go(p, '#/2/duas', 7000)],
  fath: ['dark', (p) => go(p, '#/2/fath/67', 5000)],
  'fath-listen': ['dark', fath('listen')],
  'fath-say': ['dark', fath('say')],
  'fath-end': ['dark', fath('end')],
  who: ['dark', async (p) => {
    await go(p, '#/2/who', 3000)
    await p.locator('.wh-file input').setInputFiles('who.mp3')
    await p.locator('.wh-one').waitFor({ timeout: 120000 })
    await wait(2500)
    console.log('       heard:', (await p.locator('.wh-one').innerText()).replace(/\s+/g, ' '))
  }],
  'who-listen': ['dark', async (p) => { await go(p, '#/2/who', 3000); await p.locator('.ex-body .rd-main').click(); await p.locator('.fa-light').waitFor({ timeout: 20000 }); await wait(4500) }],
  translation: ['light', reader('translation', 562)],
  'translation-dark': ['dark', reader('translation', 562)],
  words: ['dark', reader('words', 562)],
  page: ['light', (p) => go(p, '#/2/mushaf/106', 7000)],
  'page-dark': ['dark', (p) => go(p, '#/2/mushaf/293', 7000)],
  player: ['dark', async (p) => {
    await go(p, '#/2/reciter/dosari', 3000)
    await p.waitForFunction(() => document.querySelectorAll('.sh-surah').length > 66, null, { timeout: 20000 })
    await p.evaluate(() => document.querySelectorAll('.sh-surah')[66].click())
    await go(p, '#/2/player', 1000)
    await p.waitForFunction(() => document.querySelector('.pl-ayah .cur .on, .pl-ayah .cur [data-w]'), null, { timeout: 40000 })
    await wait(20000)
  }],
  recite: ['light', async (p) => {
    await go(p, '#/2/recite/50', 5000)
    const pill = p.locator('.rd-bar .listen-pill')
    await pill.click(); await wait(1500); await pill.click()
    await p.waitForFunction(() => document.querySelector('.listen-pill:not([aria-busy])') && !/%|ready…/.test(document.querySelector('.rd-toast')?.textContent ?? ''), null, { timeout: 180000 })
    if ((await pill.getAttribute('aria-pressed')) !== 'true') await pill.click()
    await p.locator('.pg-page .bubble:not(.gone)').first().waitFor({ state: 'attached', timeout: 60000 })
    await wait(14000)
  }],
  ruler: ['dark', async (p) => {
    await go(p, '#/2/mushaf/293', 6000)
    await p.locator('.rd-where').click(); await wait(2500)
    const b = await p.locator('.rd-ruler').boundingBox()
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await wait(700)
    await p.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 8 }); await wait(2500)
  }],
  mistakes: ['light', (p) => go(p, '#/2/mistakes', 3500)],
  archive: ['dark', (p) => go(p, '#/2/library/makkah', 7000)],
  reciters: ['dark', (p) => go(p, '#/2/library/studio', 7000)],
  ayah: ['dark', async (p) => { await go(p, '#/2/ayah/112/1', 1000); await p.locator('.oa-now b').waitFor({ timeout: 40000 }); await wait(3500) }],
  exam: ['dark', (p) => go(p, '#/2/challenge', 5000)],
  me: ['dark', (p) => go(p, '#/2/me', 4000)],
}
mkdirSync(`store-shots/${lang}`, { recursive: true })
const queue = Object.entries(SHOTS).filter(([n]) => !wanted || wanted.split(',').includes(n))
let bad = 0
async function take([name, [scheme, steps]], again = true) {
  const ctx = await (name.startsWith('fath') ? stuck : main).newContext({ viewport: { width: W, height: H }, deviceScaleFactor: S, colorScheme: scheme, isMobile: kind !== 'desk', hasTouch: kind !== 'desk', permissions: ['microphone'], serviceWorkers: 'block' })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('FAIL ', name, 'in the page:', String(e.stack ?? e).slice(0, 300)))
  let ok = true
  try {
    if (kind === 'phone') await (await ctx.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34 } })
    await p.goto(URL0)
    await p.evaluate((all) => all.forEach(([k, v]) => localStorage.setItem(k, v)), [[key('v2-welcome'), '1'], [key('v2-lang'), lang === 'ur' ? 'en' : lang], [key('v2-reader'), JSON.stringify({ v: 2, ...SAYS })], [key('v2-hifz-beta-seen'), '1'], [key('v2-player-meaning'), '1'], ...(name === 'mistakes' ? [[key('v2-mistakes'), JSON.stringify(KEPT)]] : [])])
    await p.reload()
    await wait(2500)
    await steps(p)
  } catch (e) {
    ok = false
    console.log(again ? 'again' : 'FAIL ', name, String(e).slice(0, 220))
  }
  await p.screenshot({ path: `store-shots/${lang}/${ok ? '' : 'bad-'}${NAME}-${name}.png`, timeout: 120000 }).catch((e) => console.log('no picture', name, String(e).slice(0, 100)))
  await ctx.close()
  if (ok) console.log('ok   ', lang, name)
  else if (again) await take([name, [scheme, steps]], false)
  else bad++
}
for (const x of queue) await take(x)
await Promise.all([main.close(), stuck.close()])
process.kill(-server.pid)
console.log(queue.length, 'screens,', bad, 'missing')
process.exit(0)
