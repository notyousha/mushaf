// The Play app itself on an emulator, opening this branch's own build (.github/workflows/android-app.yml).
// Chrome is told that notyousha.github.io is this machine, so the app, its address and its full screen are the real ones.
// PART: back | screens | sound | upgrade.
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:https'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const PART = process.env.PART || 'back'
const PKG = 'com.almauiza.quran'
const HOST = 'https://notyousha.github.io'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' }
mkdirSync('phone', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28 }).toString()
const sh = (c) => adb('shell', c)
const shot = (name) => writeFileSync(`phone/${PART}-${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }))
let bad = 0
const ok = (what, yes, more = '') => {
  console.log(yes ? 'APP ok  ' : 'APP FAIL', what, more)
  if (!yes) bad = 1
}

let root = PART === 'upgrade' ? 'dist-old' : 'dist'
execSync('openssl req -x509 -newkey rsa:2048 -nodes -days 3 -keyout key.pem -out cert.pem -subj /CN=notyousha.github.io 2>/dev/null')
const server = createServer({ key: readFileSync('key.pem'), cert: readFileSync('cert.pem') }, (req, res) => {
  const path = decodeURIComponent(new URL(req.url, HOST).pathname)
  const p = path.startsWith('/mushaf/') ? join(root, path.slice(8) || 'index.html') : ''
  if (!p || !existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4443, r))

adb('root')
await wait(2000)
adb('wait-for-device')
adb('reverse', 'tcp:4443', 'tcp:4443')
sh(`echo '_ --disable-fre --no-first-run --no-default-browser-check --ignore-certificate-errors --autoplay-policy=no-user-gesture-required --host-resolver-rules="MAP notyousha.github.io:443 127.0.0.1:4443" --disable-digital-asset-link-verification-for-url="${HOST}"' > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line`)
sh('am set-debug-app --persistent com.android.chrome')
adb('install', '-r', execSync("find out -name '*debug*.apk' | head -1").toString().trim())
sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS || true`)
console.log('CHROME', sh('dumpsys package com.android.chrome | grep -m1 versionName').trim())

let browser, page
const errs = []
/** Opens the app as a tap on its icon does, and takes hold of its page. */
async function open(hash = '') {
  await browser?.close().catch(() => {})
  sh(`am force-stop com.android.chrome; am force-stop ${PKG}`)
  await wait(800)
  sh(hash ? `am start -n ${PKG}/.LauncherActivity -a android.intent.action.VIEW -d '${HOST}/mushaf/?android=2${hash}'` : `am start -n ${PKG}/.LauncherActivity`)
  await take()
}
async function take() {
  for (let i = 0; ; i++) {
    await wait(1000)
    try {
      adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote')
      browser = await chromium.connectOverCDP('http://127.0.0.1:9222')
      page = browser.contexts()[0].pages().find((p) => p.url().startsWith(HOST))
      if (page) break
      await browser.close()
    } catch (e) {
      if (i > 40) throw e
    }
    if (i > 40) throw new Error('the app never opened its page')
  }
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errs.push(`${page.url().split('#')[1]}: ${String(e).split('\n')[0].slice(0, 200)}`))
  await page.waitForLoadState('domcontentloaded')
}
const go = async (hash, ms = 2500) => {
  await page.evaluate((h) => void (location.hash = h), hash)
  await wait(ms)
}
const back = async () => {
  sh('input keyevent 4')
  await wait(1200)
}
const inFront = () => new RegExp(`(topResumedActivity|mResumedActivity|ResumedActivity).*(${PKG}|CustomTab|TrustedWeb|chrome)`).test(sh('dumpsys activity activities'))
const hash = () => page.evaluate(() => location.hash)
const settle = async () => {
  await page.evaluate(() => ['v2-welcome', 'v2-hifz-beta-seen'].forEach((k) => localStorage.setItem('mushaf:' + k, '1')))
  await page.reload()
  await wait(4000)
}

const parts = {
  async back() {
    await open()
    await wait(6000)
    shot('first')
    console.log('APP opens at', page.url())
    ok('full screen, no address bar', await page.evaluate(() => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches))
    await settle()
    const panels = [
      ['#/2/mushaf/50', 'Reading settings', '.rd-card2'],
      ['#/2/mushaf/50', 'Surahs', '.sh-sheet'],
      ['#/2/player', 'Surahs and what plays next', '.sh-sheet'],
      ['#/2/player', 'Hear this surah from another imam', '.sh-sheet'],
    ]
    for (const [at, label, box] of panels) {
      if ((await hash()) !== '#/2') await go('#/2')
      await go(at)
      const name = `${at.slice(4).replace('/', '-')}-${label.split(' ')[0]}`
      try {
        await page.locator(`button[aria-label="${label}"]:visible`).first().tap()
        await page.locator(box).first().waitFor()
      } catch (e) {
        shot(name)
        ok(`${label} opens`, false, String(e).split('\n')[0])
        continue
      }
      await wait(900)
      shot(`${name}-open`)
      await back()
      const now = inFront() ? await hash() : 'left the app'
      const left = inFront() ? await page.locator(box).count() : -1
      shot(`${name}-back`)
      ok(`Back closes "${label}" and stays on ${at}`, now === at && left === 0, `${now}, panels left ${left}`)
      if (now === 'left the app') await open(at), await wait(3000)
    }
    // Several pages turned, then Back: the way the arrow on the page goes, not page by page.
    await go('#/2')
    await go('#/2/mushaf/50')
    const w = page.viewportSize() ?? (await page.evaluate(() => ({ width: innerWidth, height: innerHeight })))
    const px = Number(/(\d+)x\d+/.exec(sh('wm size'))[1])
    console.log('APP viewport', JSON.stringify(w), 'screen', px)
    for (let i = 0; i < 2; i++) {
      sh(`input swipe ${Math.round(px * 0.25)} 1100 ${Math.round(px * 0.8)} 1100 180`)
      await wait(1500)
    }
    const turned = await hash()
    shot('turned')
    ok('two swipes turn two pages', /\/(52|48)$/.test(turned), turned)
    await back()
    console.log('APP after turning, Back goes to', inFront() ? await hash() : 'out of the app')
    shot('turned-back')
  },
  async screens() {
    await open()
    await wait(5000)
    await settle()
    const list = ['#/2', '#/2/library/makkah', '#/2/haramain/makkah', '#/2/mushaf/2', '#/2/mushaf/50', '#/2/recite/50', '#/2/hifz/50', '#/2/player', '#/2/me', '#/2/settings', '#/2/search', '#/2/salah', '#/2/surah/67']
    for (const how of ['light', 'dark', 'large', 'arabic']) {
      sh(`cmd uimode night ${how === 'dark' ? 'yes' : 'no'}; settings put system font_scale ${how === 'large' ? 1.3 : 1}`)
      if (how === 'arabic') await page.evaluate(() => localStorage.setItem('mushaf:v2-lang', 'ar')).then(() => page.reload())
      await wait(2500)
      for (const h of list) {
        await go(h, 2200)
        shot(`${how}-${h.slice(4).replace(/\W+/g, '-') || 'home'}`)
        const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText.length }))
        ok(`${how} ${h}`, r.over <= 1 && r.text > 20, JSON.stringify(r))
      }
    }
  },
  async sound() {
    await open()
    await wait(5000)
    await settle()
    await go('#/2/surah/67', 3000)
    shot('surah')
    await go('#/2/player')
    const playing = () => /state=PlaybackState \{state=(3|PLAYING)/.test(sh('dumpsys media_session'))
    await page.locator('button[aria-label="Play"]:visible').first().tap()
    await wait(8000)
    shot('playing')
    ok('a recitation plays', playing())
    sh('input keyevent 3')
    await wait(12_000)
    ok('it goes on behind the home screen', playing())
    sh('cmd statusbar expand-notifications')
    await wait(1500)
    shot('controls')
    sh('cmd statusbar collapse')
    sh('input keyevent 85')
    await wait(2000)
    ok('the pause key pauses it', !playing())
    sh(`am start -n ${PKG}/.LauncherActivity`)
    await wait(3000)
    shot('returned')
    ok('the app comes back', inFront())
    // The reminder, from its own setting.
    await go('#/2/settings', 3000)
    const set = page.getByRole('button', { name: 'Set the reminder' })
    await set.scrollIntoViewIfNeeded().catch(() => {})
    shot('reminder')
    await set.tap().catch((e) => ok('the reminder can be set', false, String(e).split('\n')[0]))
    await wait(3000)
    shot('reminder-set')
    ok('the reminder reaches the phone', /\.Reminder|remind/.test(sh(`dumpsys alarm | grep -A3 ${PKG} || true`)))
    // The app again with no server behind it.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1))
    await wait(20_000)
    server.closeAllConnections()
    adb('reverse', '--remove', 'tcp:4443')
    await open()
    await wait(6000)
    shot('offline')
    ok('opens with no connection', (await page.evaluate(() => document.body.innerText.length)) > 20)
  },
  async upgrade() {
    // The release of 6 November first, used; then this build in its place, as Play users will meet it.
    await open()
    await wait(12_000)
    shot('old')
    const kept = { 'mushaf:theme': 'sepia', 'mushaf:bookmarks': '[50,255]' }
    await page.evaluate((k) => Object.entries(k).forEach(([a, b]) => localStorage.setItem(a, b)), kept)
    const stores = () =>
      page.evaluate(async () => {
        const out = {}
        for (const { name } of await indexedDB.databases()) {
          const db = await new Promise((r, j) => Object.assign(indexedDB.open(name), { onsuccess: (e) => r(e.target.result), onerror: j }))
          for (const s of db.objectStoreNames) out[`${name}/${s}`] = await new Promise((r) => (db.transaction(s).objectStore(s).count().onsuccess = (e) => r(e.target.result)))
          db.close()
        }
        return { ls: { ...localStorage }, out }
      })
    const before = await stores()
    writeFileSync('phone/upgrade-before.json', JSON.stringify(before, null, 1))
    root = 'dist'
    for (let i = 1; i <= 3; i++) {
      await open()
      await wait(9000)
      shot(`new-${i}`)
      console.log('APP opening', i, page.url(), await page.evaluate(() => document.querySelector('.v2') !== null))
    }
    const after = await stores()
    writeFileSync('phone/upgrade-after.json', JSON.stringify(after, null, 1))
    for (const [k, v] of Object.entries(before.ls)) ok(`kept ${k}`, after.ls[k] === v || /build|seen|last/.test(k), after.ls[k] === v ? '' : `${String(v).slice(0, 60)} -> ${String(after.ls[k]).slice(0, 60)}`)
    for (const [k, n] of Object.entries(before.out)) ok(`kept ${k}`, (after.out[k] ?? -1) >= n, `${n} -> ${after.out[k]}`)
    ok('the new design opens', await page.evaluate(() => document.querySelector('.v2') !== null))
  },
}

try {
  await parts[PART]()
} catch (e) {
  shot('stopped')
  ok(`${PART} ran to its end`, false, String(e).slice(0, 400))
}
for (const e of errs) ok('no error on the page', false, e)
const crash = sh('logcat -d -b crash || true').split('\n').slice(0, 30).join('\n')
ok('nothing crashed', !new RegExp(`${PKG}|com.android.chrome`).test(crash), crash)
process.exit(bad)
