// The Play app itself on an emulator, opening this branch's own build (.github/workflows/android-app.yml).
// Chrome is told that notyousha.github.io is this machine, so the app, its address and its full screen are the real ones.
// PART: back | hold | saves | fonts | screens | theme | buzz | widget | cut | sizes | press | sound | upgrade.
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
/** Android 16's emulator dies when its screen is copied, so there Chrome draws the page; the phone's own bars are not on those. */
const shot = async (name) => {
  if (process.env.API !== '36') return writeFileSync(`phone/${PART}-${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }))
  try {
    const cdp = await page.context().newCDPSession(page)
    const { data } = await Promise.race([cdp.send('Page.captureScreenshot', { format: 'png' }), wait(8000).then(() => ({}))])
    if (data) writeFileSync(`phone/${PART}-${name}.png`, Buffer.from(data, 'base64'))
    await cdp.detach()
  } catch (e) {
    console.log('APP no picture of', name, String(e).split('\n')[0])
  }
}
let bad = 0
const ok = (what, yes, more = '') => {
  console.log(yes ? 'APP ok  ' : 'APP FAIL', what, more)
  if (!yes) bad = 1
}

let root = PART === 'upgrade' ? 'dist-old' : 'dist'
execSync('openssl req -x509 -newkey rsa:2048 -nodes -days 3 -keyout key.pem -out cert.pem -subj /CN=notyousha.github.io 2>/dev/null')
const spki = execSync('openssl x509 -in cert.pem -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64').toString().trim()
const server = createServer({ key: readFileSync('key.pem'), cert: readFileSync('cert.pem') }, (req, res) => {
  const path = decodeURIComponent(new URL(req.url, HOST).pathname)
  const p = path.startsWith('/mushaf/') ? join(root, path.slice(8) || 'index.html') : ''
  if (!p || !existsSync(p)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(readFileSync(p))
})
await new Promise((r) => server.listen(4443, r))

// The phone's side restarts here, and the answer is sometimes cut off with it.
for (let i = 0; i < 5; i++) {
  try {
    adb('root')
  } catch {
    // Asked again.
  }
  await wait(3000)
  adb('wait-for-device')
  if (sh('id -u').trim() === '0') break
}
adb('reverse', 'tcp:4443', 'tcp:4443')
sh(`echo '_ --disable-fre --no-first-run --no-default-browser-check --user-data-dir=/x --ignore-certificate-errors-spki-list=${spki} --disable-features=Vulkan --autoplay-policy=no-user-gesture-required --host-resolver-rules="MAP notyousha.github.io:443 127.0.0.1:4443" --disable-digital-asset-link-verification-for-url="${HOST}"' > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line`)
sh('am set-debug-app --persistent com.android.chrome')
adb('install', '-r', execSync("find out -name '*debug*.apk' | head -1").toString().trim())
sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS || true`)
console.log('CHROME', sh('dumpsys package com.android.chrome | grep -m1 versionName').trim())

// When the emulator's own program dies, said at once: everything after it would only look like the app's fault.
const born = Date.now()
const alive = setInterval(() => {
  try {
    execSync('pgrep -f qemu-system')
  } catch {
    clearInterval(alive)
    console.log('APP EMULATOR DIED', Math.round((Date.now() - born) / 1000), 's after the start, at', page?.url() ?? 'no page yet')
    process.exit(1)
  }
}, 1000)
let browser, page
const errs = []
/** Opens the app as a tap on its icon does, and takes hold of its page. */
async function open(hash = '') {
  lie = null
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
  page.setDefaultTimeout(40_000)
  // Playwright tells every page it is light; the phone's own setting is what is tested.
  await page.emulateMedia({ colorScheme: null })
  // The browser's own pop-up, which is headed by the site's address.
  page.on('dialog', (d) => (ok('no browser pop-up', false, d.message()), void d.dismiss()))
  page.on('pageerror', (e) => errs.push(`${page.url().split('#')[1]}: ${String(e).split('\n')[0].slice(0, 200)}`))
  await page.waitForLoadState('domcontentloaded')
}
/** Where the page lies on the glass, in the phone's own pixels: one touch, kept from the page, says where it landed. */
let lie = null
const lies = async () => {
  if (lie) return lie
  // This phone has no graphics chip: a touch can take seconds to arrive, so it is waited for and the page set free after it.
  await page.evaluate(() => {
    const kinds = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']
    window.__at = null
    const eat = (e) => {
      e.stopImmediatePropagation()
      if (e.cancelable) e.preventDefault()
      if (e.type === 'pointerdown') window.__at = { x: e.clientX, y: e.clientY, dpr: devicePixelRatio }
    }
    kinds.forEach((k) => addEventListener(k, eat, { capture: true, passive: false }))
    window.__free = () => kinds.forEach((k) => removeEventListener(k, eat, true))
  })
  // Asked until two touches agree: while the app is still opening, its page stands somewhere else.
  let at = null
  for (let i = 0, was = null; i < 8 && !at; i++) {
    await page.evaluate(() => void (window.__at = null))
    sh('input tap 540 1300')
    // A touch can be lost altogether on this phone: the next round sends another, eight in all.
    if (!(await page.waitForFunction(() => window.__at, null, { timeout: 15_000 }).catch(() => null))) {
      console.log('APP a touch never reached the page')
      continue
    }
    await wait(1500)
    const now = await page.evaluate(() => window.__at)
    if (was && Math.abs(was.y - now.y) < 1 && Math.abs(was.x - now.x) < 1) at = now
    was = now
  }
  await page.evaluate(() => window.__free())
  if (!at) throw new Error('the page would not stand still')
  return (lie = { x0: Math.round(540 - at.x * at.dpr), y0: Math.round(1300 - at.y * at.dpr), dpr: at.dpr })
}
/** Every window on the phone: a menu or a pop-up of the browser's is one more. */
const windows = () => sh('dumpsys window windows').split('\n').filter((l) => /^\s*Window #\d+/.test(l)).map((l) => l.replace(/^.*Window\{\w+ \w+ |\}.*$/g, ''))
/** A finger on the glass, not an event sent to the page. */
async function tap(at) {
  await at.waitFor()
  const { x0, y0, dpr } = await lies()
  await at.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await wait(700)
  const b = await at.boundingBox()
  const over = await at.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return el.contains(top) || top?.contains(el) ? '' : `${top?.tagName}.${String(top?.className).slice(0, 40)}`
  })
  if (over) ok('nothing lies over what is tapped', false, `${over} over ${await at.evaluate((el) => el.getAttribute('aria-label') ?? el.textContent.slice(0, 40))}`)
  sh(`input tap ${Math.round(x0 + (b.x + b.width / 2) * dpr)} ${Math.round(y0 + (b.y + b.height / 2) * dpr)}`)
}
/** The surahs of one studio recording: its address, found as a reader finds it. */
const list = async () => {
  await go('#/2/person/sudais', 4000)
  const to = await page.locator('a[href^="#/2/reciter/"]', { hasText: 'All 114' }).first().getAttribute('href')
  await go(to, 4000)
  return to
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
  await page.reload({ waitUntil: 'commit', timeout: 60_000 })
  await wait(4000)
}

const parts = {
  async back() {
    await open()
    await wait(6000)
    await shot('first')
    console.log('APP opens at', page.url())
    const { y0 } = await lies()
    // The clock's row is about 130 of these; an address bar adds about 150.
    ok('full screen, no address bar', y0 < 170, `the page begins at ${y0}`)
    await settle()
    const panels = [
      ['#/2/mushaf/50', 'Reading settings', '.rd-card2'],
      ['#/2/mushaf/50', 'Surahs', '.sh-sheet'],
      ['#/2/player', 'Surahs and what plays next', '.sh-sheet'],
      ['#/2/player', 'Hear this surah from another imam', '.sh-sheet'],
    ]
    let heard = false
    for (const [at, label, box] of panels) {
      // The player has nothing to show until something plays.
      if (at === '#/2/player' && !heard) {
        await list()
        await tap(page.locator('.sh-list li button:not(.sv-one)').last())
        await wait(4000)
        heard = true
      }
      if ((await hash()) !== '#/2') await go('#/2')
      await go(at)
      const name = `${at.slice(4).replace('/', '-')}-${label.split(' ')[0]}`
      try {
        await tap(page.locator(`button[aria-label="${label}"]:visible`).first())
        await page.locator(box).first().waitFor()
      } catch (e) {
        await shot(name)
        ok(`${label} opens`, false, String(e).split('\n')[0])
        continue
      }
      await wait(900)
      await shot(`${name}-open`)
      await back()
      // Without a graphics chip the panel takes its time to slide away.
      for (let i = 0; i < 16 && inFront() && (await page.locator(box).count()); i++) await wait(500)
      const now = inFront() ? await hash() : 'left the app'
      const left = inFront() ? await page.locator(box).count() : -1
      await shot(`${name}-back`)
      ok(`Back closes "${label}" and stays on ${at}`, now === at && left === 0, `${now}, panels left ${left}`)
      if (now === 'left the app') await open(at), await wait(3000)
    }
    // What plays is stopped first: the Mushaf goes with a recitation, and An-Naas would open its last page.
    await go('#/2/player')
    const pause = page.locator('[aria-label="Pause"]:visible').first()
    if (await pause.count()) await tap(pause)
    // Several pages turned, then Back: the way the arrow on the page goes, not page by page.
    await go('#/2')
    await go('#/2/mushaf/50')
    const w = page.viewportSize() ?? (await page.evaluate(() => ({ width: innerWidth, height: innerHeight })))
    const px = Number(/(\d+)x\d+/.exec(sh('wm size'))[1])
    console.log('APP viewport', JSON.stringify(w), 'screen', px)
    for (let i = 0; i < 2; i++) {
      sh(`input swipe ${Math.round(px * 0.25)} 1100 ${Math.round(px * 0.8)} 1100 180`)
      await wait(3500)
    }
    const turned = await hash()
    await shot('turned')
    ok('two swipes turn two pages', /\/(52|48)$/.test(turned), turned)
    await back()
    const out = inFront() ? await hash() : 'out of the app'
    ok('Back leaves the Mushaf after pages were turned', out === '#/2', out)
    await shot('turned-back')
  },
  async hold() {
    await open()
    await wait(5000)
    await settle()
    const { x0, y0, dpr } = await lies()
    console.log('APP page at', x0, y0, 'ratio', dpr)
    const before = windows().length
    const hold = async (x, y) => {
      sh(`input swipe ${x} ${y} ${x} ${y} 1100`)
      await wait(600)
      const more = windows()
      return more.length > before ? more.join(' | ') : ''
    }
    // A plain link the app does not guard has to open the menu, or this looks for nothing.
    await page.evaluate(() => {
      const a = Object.assign(document.createElement('a'), { id: 'control', href: '#/2/me', textContent: 'control' })
      a.style.cssText = 'position:fixed;left:60px;top:300px;width:200px;height:90px;z-index:99999;background:#fff'
      document.body.append(a)
      addEventListener('contextmenu', (e) => e.target === a && e.stopImmediatePropagation(), true)
    })
    const menu0 = await hold(Math.round(x0 + 160 * dpr), Math.round(y0 + 345 * dpr))
    ok('a link left alone does open the menu', !!menu0, menu0)
    sh('input keyevent 4')
    await wait(1000)
    await page.evaluate(() => document.querySelector('#control').remove())
    let held = 0
    for (const at of ['#/2', '#/2/library/makkah', '#/2/haramain/makkah', '#/2/person/sudais', '#/2/me', '#/2/settings', '#/2/search', '#/2/player', '#/2/mushaf/50']) {
      await go('#/2', 1200)
      await go(at, 2500)
      const spots = await page.evaluate(() => {
        window.__spots = []
        const kinds = new Set()
        return [...document.querySelectorAll('a[href], img, button')].flatMap((el) => {
          const r = el.getBoundingClientRect()
          const [x, y] = [r.x + r.width / 2, r.y + r.height / 2]
          const kind = el.tagName + String(el.className).split(' ')[0]
          if (kinds.has(kind) || r.width < 8 || x < 4 || y < 40 || x > innerWidth - 4 || y > innerHeight - 30 || !el.contains(document.elementFromPoint(x, y))) return []
          kinds.add(kind)
          window.__spots.push(el)
          return [{ x, y, kind, link: el.tagName === 'A', n: window.__spots.length - 1 }]
        }).sort((a, b) => b.link - a.link).slice(0, 5)
      })
      for (const s of spots) {
        const [x, y] = [Math.round(x0 + s.x * dpr), Math.round(y0 + s.y * dpr)]
        await page.evaluate(() => addEventListener('pointerdown', (e) => void (window.__hit = e.target), { capture: true, once: true }))
        const menu = await hold(x, y)
        const hit = await page.evaluate((n) => !!window.__spots?.[n]?.contains(window.__hit), s.n).catch(() => false)
        if (hit) held++
        if (menu) {
          await shot(`menu-${held}`)
          sh('input keyevent 4')
          await wait(700)
        }
        ok(`held ${at} ${s.kind}${hit ? '' : ' (missed)'}`, !menu, menu)
        if (!inFront()) await open(at), await wait(3000)
        if ((await hash()) !== at) await go(at, 1500)
      }
    }
    ok('enough was held', held > 20, String(held))
  },
  async saves() {
    await open()
    await wait(5000)
    await settle()
    const kept = () =>
      page.evaluate(async () => {
        const db = await new Promise((r, j) => Object.assign(indexedDB.open('mushaf'), { onsuccess: (e) => r(e.target.result), onerror: j }))
        // A saved surah is its pieces; `audio` holds those of older releases.
        const of = (s) => new Promise((r) => (db.transaction(s).objectStore(s).count().onsuccess = (e) => r(e.target.result)))
        const n = (await of('chunks')) + (await of('audio'))
        db.close()
        return n
      })
    const by = (start) => page.locator(`button.sv-one[aria-label^="${start}"]`)
    const till = async (f, ms) => {
      for (const t = Date.now(); Date.now() - t < ms; await wait(500)) if (await f()) return true
      return false
    }
    const AT = await list()
    console.log('APP list at', AT)
    await shot('list')
    const n0 = await kept()
    const last = by('Download ').last()
    const name = (await last.getAttribute('aria-label')).slice(9)
    await last.scrollIntoViewIfNeeded()
    await tap(last)
    const gone = () => page.locator(`button.sv-one[aria-label="Remove ${name} from this device"]`)
    ok(`${name} downloads`, await till(() => gone().count(), 90_000))
    ok('it is kept on the phone', (await kept()) > n0, `${n0} -> ${await kept()}`)
    await shot('saved')
    await open(AT)
    await wait(6000)
    ok('it is still there when the app opens again', await till(() => gone().count(), 10_000))
    sh('svc wifi disable; svc data disable')
    await wait(3000)
    const row = page.locator('li', { has: gone() }).last()
    await row.scrollIntoViewIfNeeded()
    await tap(row.locator('a, button:not(.sv-one)').first())
    await wait(5000)
    if (!/state=(3|PLAYING)/.test(sh('dumpsys media_session'))) await tap(page.locator('button[aria-label="Play"]:visible').first()).catch(() => {})
    ok('it plays with no connection', await till(() => /PlaybackState \{state=(3|PLAYING)/.test(sh('dumpsys media_session')), 8000), await hash())
    await shot('offline-play')
    sh('svc wifi enable; svc data enable')
    await wait(8000)
    await go(AT, 4000)
    await gone().scrollIntoViewIfNeeded()
    await tap(gone())
    await wait(1200)
    await shot('ask')
    await tap(page.getByRole('dialog').getByRole('button', { name: 'Cancel' }))
    await wait(1200)
    ok('Cancel keeps it', (await gone().count()) === 1)
    await tap(gone())
    await wait(1200)
    await back()
    const from = Date.now()
    const shut = await till(async () => !(await page.getByRole('dialog').count()), 8000)
    ok('Back keeps it', shut && (await gone().count()) === 1, `panel gone ${shut} after ${Date.now() - from} ms more, saved ${await gone().count()}`)
    await tap(gone())
    await wait(1200)
    await tap(page.getByRole('dialog').getByRole('button', { name: 'Remove' }))
    ok('Remove removes it', await till(async () => !(await gone().count()) && (await kept()) === n0, 10_000), `${await kept()} kept`)
    await shot('removed')
    // A long one stopped half way leaves nothing behind.
    const first = by('Download ').nth(1)
    await first.scrollIntoViewIfNeeded()
    await tap(first)
    const stop = by('Stop downloading ')
    ok('a long one starts', await till(() => stop.count(), 8000))
    await wait(1500)
    if (await stop.count()) await tap(stop.first())
    ok('it stops', await till(async () => !(await stop.count()), 8000))
    await wait(1500)
    // Its pieces stay, so that it can go on later; Settings has them under Unfinished downloads, and they are removed there below.
    const held = await kept()
    await wait(4000)
    ok('and nothing more comes down', (await kept()) === held, `${held}, ${await kept()}`)
    // All of them: started, paused, gone on with, stopped; then all removed from Settings.
    const all = page.locator('section.sv button.sv-btn').first()
    await all.scrollIntoViewIfNeeded()
    await tap(all)
    await wait(6000)
    await shot('all')
    const n1 = await kept()
    await tap(page.locator('section.sv button.sv-btn').first())
    await wait(6000)
    const n2 = await kept()
    await wait(6000)
    ok('Pause holds it', (await kept()) === n2, `${n1}, ${n2}, ${await kept()}`)
    await tap(page.locator('section.sv button.sv-btn').first())
    ok('it goes on', await till(async () => (await kept()) > n2, 40_000), `${await kept()}`)
    await tap(page.locator('section.sv button.sv-quiet').first())
    await wait(3000)
    await go('#/2/settings/offline', 3000)
    const wipe = () => page.locator('button.st-remove:not(.st-do)')
    await tap(wipe().first())
    await wait(1200)
    await shot('settings-ask')
    await tap(page.getByRole('dialog').getByRole('button', { name: 'Remove' }))
    await wait(3000)
    // What was half down has a row of its own, and asks nothing.
    if (await wipe().count()) await tap(wipe().first())
    ok('Settings removes them all', await till(async () => (await kept()) === n0, 15_000), `${await kept()} kept`)
  },
  async fonts() {
    await open()
    await wait(5000)
    await settle()
    const cut = () => {
      sh('svc wifi disable; svc data disable')
      adb('reverse', '--remove', 'tcp:4443')
      server.closeAllConnections()
    }
    const mend = async () => {
      sh('svc wifi enable; svc data enable')
      adb('reverse', 'tcp:4443', 'tcp:4443')
      await wait(8000)
    }
    /** What the page is drawn with: every word's own font has to be loaded, or the phone's letters stand in for it. */
    const drawn = () =>
      page.evaluate(async () => {
        await document.fonts.ready
        const now = document.querySelector('.rd-page .qf:not(.pg-side, .pg-held)')
        const at = now ?? document.querySelector('.rd-page') ?? document.body
        const names = new Set()
        for (const el of [at, ...at.querySelectorAll('*')]) if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) names.add(getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim())
        const known = [...document.fonts]
        const of = (n) => known.filter((f) => f.family.replace(/["']/g, '') === n)
        return {
          print: !!now && !now.classList.contains('qf-loading'),
          words: at.innerText.trim().length,
          fonts: [...names],
          missing: [...names].filter((n) => of(n).length && !of(n).some((f) => f.status === 'loaded')),
          unknown: [...names].filter((n) => !of(n).length),
        }
      })
    const look = async (when, pages) => {
      for (const at of pages) {
        await go(at, 5000)
        let d = await drawn()
        for (let i = 0; i < 20 && d.words <= 20; i++) await wait(500), (d = await drawn())
        await shot(`${when}-${at.slice(4).replace(/\W+/g, '-') || 'home'}`)
        ok(`${when} ${at}`, d.words > 20 && !d.missing.length, JSON.stringify(d))
      }
    }
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1))
    await wait(15_000)
    cut()
    await open()
    await wait(5000)
    ok('the internet is really gone', await page.evaluate(() => fetch('https://verses.quran.foundation/fonts/quran/x?' + Date.now(), { mode: 'no-cors' }).then(() => false, () => true)))
    await look('early', ['#/2', '#/2/mushaf/1', '#/2/mushaf/300', '#/2/surah/67'])
    await mend()
    await open()
    let n = 0
    for (const t = Date.now(); Date.now() - t < 540_000; await wait(10_000)) {
      const s = await page.evaluate(async () => [(await (await caches.open('qf-fonts')).keys()).length, !!localStorage.getItem('mushaf:v2-print-words')])
      if (s[0] >= 605 && s[1]) {
        n = s[0]
        console.log('APP every page font kept after', Math.round((Date.now() - t) / 1000), 's')
        break
      }
      n = s[0]
    }
    ok('all 604 page fonts are kept by themselves', n >= 605, String(n))
    sh('input keyevent 3')
    await wait(6000)
    cut()
    await open()
    await wait(5000)
    await look('full', ['#/2', '#/2/mushaf/2', '#/2/mushaf/300', '#/2/mushaf/604'])
    ok('offline, the printed page itself is shown', (await drawn()).print)
  },
  /** The phone turns dark and light again with the app open, as it does by itself at sunset. */
  async theme() {
    await open()
    await wait(5000)
    await settle()
    const now = () => page.evaluate(() => [matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', document.documentElement.dataset.v2Theme])
    for (const h of ['#/2', '#/2/mushaf/50', '#/2/settings'])
      for (const want of ['dark', 'light']) {
        if ((await page.evaluate(() => location.hash)) !== h) await go(h, 3000)
        sh(`cmd uimode night ${want === 'dark' ? 'yes' : 'no'}`)
        const from = Date.now()
        let told = 0
        let done = 0
        while (!done && Date.now() - from < 30_000) {
          await wait(250)
          const [phone, app] = await now()
          if (phone === want) told ||= Date.now()
          if (told && app === want) done = Date.now()
        }
        ok(`${h} turns ${want} while it is open`, !!done, `told after ${told - from} ms, turned ${done - told} ms later`)
        await shot(`${want}-${h.slice(4).replace(/\W+/g, '-') || 'home'}`)
      }
  },
  /** A pressed button is felt: the app asks for it, and Android's own list of vibrations has it from Chrome. */
  async buzz() {
    await open()
    await wait(5000)
    await settle()
    await page.evaluate(() => {
      window.__buzz = []
      const was = navigator.vibrate.bind(navigator)
      navigator.vibrate = (p) => (window.__buzz.push([JSON.stringify(p), was(p)]), window.__buzz.at(-1)[1])
    })
    const list = () => sh('dumpsys vibrator_manager 2>/dev/null; dumpsys vibrator 2>/dev/null')
    const chrome = (t) => (t.match(/.*com\.android\.chrome.*/g) ?? []).length
    const before = chrome(list())
    const tabs = page.locator('[role=tablist][aria-label="Sections"] a')
    // Not the Mushaf's: it opens a page, and the bar goes away.
    for (const i of [2, 4, 0]) await tap(tabs.nth(i)), await wait(2500)
    const asked = await page.evaluate(() => window.__buzz)
    ok('the app asks for a tick at each press', asked.length >= 3, JSON.stringify(asked))
    ok('Chrome takes it', asked.length > 0 && asked.every((x) => x[1]), '')
    const after = list()
    console.log('APP this phone has a vibrator:', (after.match(/.*(mVibratorIds|VibratorIds|hasVibrator|mCapabilities|capabilities).*/gi) ?? []).slice(0, 4).join(' | ').slice(0, 300))
    ok('Android has it from Chrome', chrome(after) > before, `${before} -> ${chrome(after)}: ${(after.match(/.*com\.android\.chrome.*/g) ?? []).at(-1)?.trim().slice(0, 260) ?? 'none'}`)
  },
  /** The home screen player and the Quick Settings button, pressed with the app behind; the pictures are the widgets' own. */
  async widget() {
    const peek = async (name) => {
      const at = `/data/data/${PKG}/files/peek.png`
      const said = sh(`rm -f ${at}; am start -S -W -n ${PKG}/.WidgetPeek 2>&1`)
      for (let i = 0; i < 40 && !sh(`ls ${at} 2>/dev/null || true`).trim(); i++) await wait(1000)
      await wait(1500)
      if (!sh(`ls ${at} 2>/dev/null || true`).trim()) throw new Error(`${name}: no picture; ${said} ${sh(`logcat -d -t 400 | grep -iE 'WidgetPeek|AndroidRuntime|InflateException|${PKG}' | tail -25 || true`)}`)
      adb('pull', at, `phone/widget-${name}.png`)
    }
    for (const [name, night, lang] of [['light', 'no', 'en'], ['dark', 'yes', 'en'], ['arabic', 'no', 'ar']]) {
      sh(`cmd uimode night ${night}; cmd locale set-app-locales ${PKG} --locales ${lang}`)
      await wait(2000)
      await peek(name)
    }
    sh(`cmd locale set-app-locales ${PKG} --locales en`)
    await open()
    await wait(5000)
    await settle()
    await list()
    const session = () => sh('dumpsys media_session')
    const playing = () => /state=PlaybackState \{state=(3|PLAYING)/.test(session())
    const what = () => session().match(/metadata: .*description=([^\n]*)/)?.[1] ?? ''
    const until = async (yes, s = 25) => {
      for (let i = 0; i < s && !yes(); i++) await wait(1000)
      return yes()
    }
    const front = () => sh('dumpsys activity activities').match(/topResumedActivity=.*?(\S+\/\S+)/)?.[1] ?? ''
    await tap(page.locator('.sh-list li button:not(.sv-one)').nth(3))
    ok('a recitation plays', await until(playing))
    // Not -S here: stopping the package first is for the pictures only.
    sh(`am start -n ${PKG}/.WidgetPeek`)
    await wait(4000)
    const press = async (label, times = 1) => {
      sh('uiautomator dump /data/local/tmp/ui.xml')
      const b = sh('cat /data/local/tmp/ui.xml').match(new RegExp(`content-desc="${label}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`))
      if (!b) throw new Error(`no ${label} on the widget`)
      sh(Array(times).fill(`input tap ${(+b[1] + +b[3]) / 2} ${(+b[2] + +b[4]) / 2}`).join('; sleep 0.7; '))
      await wait(1500)
    }
    await press('Play or pause')
    ok('the widget pauses it', await until(() => !playing(), 8))
    await wait(4000)
    ok('the home screen stays in front', front().includes('WidgetPeek'), front())
    await press('Play or pause')
    ok('the widget plays it again', await until(playing))
    await wait(4000)
    ok('and the home screen still stays', front().includes('WidgetPeek'), front())
    const first = what()
    await press('Next surah')
    ok('the widget goes to the next surah', await until(() => what() !== first && playing()), `${first} -> ${what()}`)
    const second = what()
    await wait(3000)
    // Once goes back to the surah's beginning, as in the app itself; twice to the surah before.
    // The second counts only within 3 s of the first, and this phone can take longer than that between two touches: three tries, each told.
    const place = () => session().match(/state=PlaybackState \{[^}]*?position=\d+/)?.[0] ?? 'no session'
    let tries = 0
    do {
      console.log('APP before Previous', place())
      await press('Previous surah', 2)
      tries++
      await until(() => what() !== second && playing(), 12)
      console.log('APP after Previous', place())
    } while (what() === second && tries < 3)
    ok('and, pressed twice, to the one before', what() !== second && (await until(playing)), `${second} -> ${what()}, tries ${tries}`)
    sh(`cmd statusbar add-tile ${PKG}/.PlayTile`)
    await wait(4000)
    sh(`cmd statusbar click-tile ${PKG}/.PlayTile`)
    ok('the Quick Settings button pauses it', await until(() => !playing(), 10))
    sh('am force-stop com.android.chrome')
    await wait(2000)
    sh(`am start -n ${PKG}/.WidgetPeek`)
    await wait(3000)
    await press('Play or pause')
    ok('with nothing to play, it opens the app', await until(() => !/WidgetPeek|PlayerActivity/.test(front()), 15), front())
  },
  /** The network goes in the middle of a long surah and comes back: the same surah goes on from there, not the next. */
  async cut() {
    await open()
    await page.addInitScript(() => {
      const Was = window.Audio
      window.__els = []
      window.Audio = class extends Was {
        constructor(...a) {
          super(...a)
          window.__els.push(this)
          this.__said = []
          for (const k of ['ended', 'error', 'stalled', 'waiting', 'playing', 'loadstart']) this.addEventListener(k, () => this.__said.push(`${k}@${Math.round(this.currentTime)}`))
        }
      }
    })
    await wait(5000)
    await settle()
    await list()
    const now = () =>
      page.evaluate(() => {
        const e = window.__els.find((x) => !x.paused) ?? window.__els.find((x) => x.currentTime > 0) ?? window.__els[0]
        const b = e?.buffered
        return { surah: navigator.mediaSession.metadata?.title ?? '', at: Math.round(e?.currentTime ?? 0), of: Math.round(e?.duration || 0), held: b?.length ? Math.round(b.end(b.length - 1)) : 0, paused: e?.paused, said: e?.__said.slice(-14).join(' ') }
      })
    await tap(page.locator('.sh-list li button:not(.sv-one)').nth(1))
    let a = await now()
    for (let i = 0; i < 40 && a.at < 5; i++) await wait(1000), (a = await now())
    ok('a long surah plays from the network', a.at >= 5 && a.of > 3600, JSON.stringify(a))
    sh('svc wifi disable; svc data disable')
    await wait(3000)
    // What was already fetched lasts for minutes, and a little more still arrives: to the end of it, until the sound truly runs dry.
    let from = await now()
    for (let i = 0, still = 0; i < 150 && still < 5; i++) {
      await page.evaluate(() => {
        const e = window.__els.find((x) => x.currentTime > 0)
        const end = e.buffered.length ? e.buffered.end(e.buffered.length - 1) : 0
        if (end - e.currentTime > 12) e.currentTime = end - 6
      })
      await wait(1000)
      const n = await now()
      still = n.at === from.at || n.surah !== a.surah ? still + 1 : 0
      from = n
    }
    ok('the sound runs dry', from.at >= from.held - 3 || /ended|error/.test(from.said), JSON.stringify(from))
    await wait(40_000)
    const off = await now()
    console.log('APP the network is away:', JSON.stringify(off), await page.evaluate(() => document.body.innerText.match(/.*(network|connection|offline|audio).*/i)?.[0] ?? 'nothing said'))
    ok('with no network it does not go to another surah', off.surah === a.surah, `${a.surah} -> ${off.surah}`)
    await shot('away')
    sh('svc wifi enable; svc data enable')
    await wait(8000)
    let on = await now()
    // Chrome gives the stream up after some seconds, and the app says to tap play once connected.
    if (on.paused) {
      ok('it said what to do', /tap play/.test(await page.evaluate(() => document.body.innerText)))
      await tap(page.locator('.sh-mini-btn[aria-label="Play"]'))
    }
    for (let i = 0; i < 90 && !(on.at > from.at + 5 && !on.paused); i++) await wait(1000), (on = await now())
    await shot('back')
    ok('the network back, the same surah goes on from there', on.surah === a.surah && !on.paused && on.at > from.at + 5 && on.at < from.at + 60, JSON.stringify(on))
    ok('and the message is gone', !/You are offline/.test(await page.evaluate(() => document.body.innerText)))
  },
  /** Out of the reader with a recitation on: the mini player stands there as it was left, and does not come in a second time. */
  async pill() {
    await open()
    await wait(5000)
    await settle()
    await list()
    await tap(page.locator('.sh-list li button:not(.sv-one)').nth(3))
    await page.locator('.sh-mini-btn[aria-label="Pause"]').waitFor()
    await wait(3000)
    for (const [name, at] of [['mushaf', '#/2/mushaf/50'], ['recite', '#/2/recite/50']]) {
      await go('#/2')
      await go(at, 4000)
      // Every frame from the moment the page is left: how solid the mini player is, where it stands, what in it still moves.
      await page.evaluate(() => {
        window.__pill = []
        addEventListener('hashchange', () => {
          const t0 = performance.now()
          const look = () => {
            const m = document.querySelector('.sh-mini')
            const moving = m ? m.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').map((a) => a.animationName ?? a.transitionProperty) : []
            window.__pill.push({ t: Math.round(performance.now() - t0), there: !!m, solid: m ? +getComputedStyle(m).opacity : 0, top: m ? Math.round(m.getBoundingClientRect().top) : 0, moving: moving.join() })
            if (performance.now() - t0 < 2500) requestAnimationFrame(look)
          }
          requestAnimationFrame(look)
        }, { once: true })
      })
      await tap(page.locator('.rd-bar a[aria-label="Home"], .rd a[aria-label="Home"]').first())
      await wait(5000)
      const seen = await page.evaluate(() => window.__pill)
      console.log('APP pill', name, JSON.stringify(seen.slice(0, 14)))
      ok(`${name}: Home came back`, (await hash()) === '#/2' && seen.length > 3, `${seen.length} frames`)
      ok(`${name}: the mini player is solid and still from the first frame`, seen.length > 0 && seen.every((f) => f.there && f.solid === 1 && f.top === seen.at(-1).top && !/mini-|icon-in/.test(f.moving)), `${seen.filter((f) => f.solid < 1 || f.moving).length} frames were not`)
      await shot(`${name}-home`)
      // The last moment of its arrival beside its rest: what jumps between the two pictures is the flicker.
      const again = await page.evaluate(() => {
        const a = document.querySelector('.sh-mini').getAnimations().find((x) => x.animationName === 'mini-in')
        if (!a) return false
        a.currentTime = 500
        a.pause()
        return true
      })
      if (again) {
        await wait(800)
        await shot(`${name}-arriving`)
        await page.evaluate(() => document.querySelector('.sh-mini').getAnimations().forEach((x) => x.finish()))
      }
    }
    // Another surah still brings its name in, and a recitation started afresh still raises the bar.
    ok('the recitation went on', (await page.locator('.sh-mini-btn[aria-label="Pause"]').count()) === 1)
  },
  /** Pages turned with a finger: slow, flicked, too short, backwards, many at once, and taken away by the phone half way. */
  async swipe() {
    await open()
    await wait(5000)
    await settle()
    for (const at of ['mushaf', 'recite']) {
      await go('#/2')
      // Its own touches are kept from the page: never just before the first swipe.
      const { x0, y0, dpr } = await lies()
      await go(`#/2/${at}/50`, 9000)
      const w = await page.evaluate(() => innerWidth)
      const X = (part) => Math.round(x0 + w * part * dpr)
      const y = Math.round(y0 + 380 * dpr)
      const drag = (from, to, ms) => sh(`input swipe ${X(from)} ${y} ${X(to)} ${y} ${ms}`)
      const on = async () => Number((await hash()).split('/').pop())
      // At rest: no page part of the way across, nothing still turning, and one page in front.
      const still = () => page.evaluate(() => {
        const r = document.querySelector('.rd')
        const moved = [...r.querySelectorAll('.qf:not(.pg-held)')].filter((p) => p.style.translate && !/^0/.test(p.style.translate) || p.getAnimations().some((a) => a.playState === 'running'))
        const front = [...r.querySelectorAll('.qf:not(.pg-held):not([data-side])')].map((p) => Math.round(p.getBoundingClientRect().left + p.getBoundingClientRect().width / 2 - innerWidth / 2))
        return { moved: moved.length, turning: !!document.querySelector('[data-turning]'), front }
      })
      const check = async (what, want) => {
        let got, s
        for (let i = 0; i < 24; i++) {
          await wait(500)
          ;[got, s] = [await on(), await still()]
          if (got === want && !s.moved && !s.turning) break
        }
        const good = got === want && !s.moved && !s.turning && s.front.length === 1 && Math.abs(s.front[0]) < 12
        ok(`${at}: ${what}`, good, `page ${got}, wanted ${want}, ${JSON.stringify(s)}`)
        if (!good) await shot(`${at}-${what.split(' ')[0]}`)
      }
      let at0 = await on()
      drag(0.2, 0.85, 900)
      await check('slow swipe goes on one page', at0 + 1)
      for (const n of [2, 3]) {
        at0 = await on()
        drag(0.2, 0.85, 900)
        await check(`slow swipe ${n} goes on one page`, at0 + 1)
      }
      at0 = await on()
      drag(0.3, 0.8, 130)
      await check('flick goes on one page', at0 + 1)
      at0 = await on()
      drag(0.4, 0.5, 900)
      await check('short drag stays', at0)
      at0 = await on()
      drag(0.8, 0.25, 250)
      await check('back swipe returns one page', at0 - 1)
      at0 = await on()
      for (let i = 0; i < 4; i++) drag(0.3, 0.8, 120)
      await check('four quick swipes go on four pages', at0 + 4)
      // The phone takes the finger away in the middle, as a call or its own gesture does.
      at0 = await on()
      const touch = (k, part) => sh(`input motionevent ${k} ${X(part)} ${y}`)
      touch('DOWN', 0.3)
      for (const q of [0.34, 0.38, 0.42, 0.45]) touch('MOVE', q)
      touch('CANCEL', 0.45)
      await wait(3000)
      const now = await on()
      ok(`${at}: a swipe cut short lands on a whole page`, now === at0 || now === at0 + 1, `page ${now}, from ${at0}`)
      await check('cut-short swipe leaves nothing half way', now)
      drag(0.3, 0.8, 130)
      await check('next swipe still works after it', now + 1)
      await shot(`${at}-end`)
    }
  },
  /** Twenty slow swipes, with every touch written down: whose fault a missed one is. */
  async slow() {
    await open()
    await wait(5000)
    await settle()
    await go('#/2')
    const { x0, y0, dpr } = await lies()
    await go('#/2/mushaf/50', 9000)
    const w = await page.evaluate(() => {
      window.__t = []
      for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchend', 'touchcancel', 'contextmenu'])
        addEventListener(k, (e) => window.__t.push([k, Math.round(e.timeStamp), Math.round(e.clientX ?? e.changedTouches?.[0]?.clientX ?? 0)]), true)
      return innerWidth
    })
    const X = (part) => Math.round(x0 + w * part * dpr)
    const y = Math.round(y0 + 380 * dpr)
    let missed = 0
    for (let i = 0; i < 20; i++) {
      const was = Number((await hash()).split('/').pop())
      await page.evaluate(() => void (window.__t = []))
      sh(`input swipe ${X(0.2)} ${y} ${X(0.85)} ${y} 900`)
      let now = was
      for (let k = 0; k < 14 && now === was; k++) { await wait(500); now = Number((await hash()).split('/').pop()) }
      const seen = await page.evaluate(() => window.__t)
      const short = seen.filter(([k]) => k !== 'pointermove').concat(seen.filter(([k]) => k === 'pointermove').slice(-4))
      if (now !== was + 1) missed++
      console.log('APP slow', i + 1, was, 'to', now, 'moves', seen.filter(([k]) => k === 'pointermove').length, now === was + 1 ? '' : JSON.stringify(short))
      await wait(700)
    }
    ok('every slow swipe turns the page', !missed, `${missed} of 20 missed`)
  },
  /** Small, folding and tablet screens, upright and on their side: nothing runs off the edge, and a picture of each. */
  async sizes() {
    const screens = ['#/2', '#/2/library', '#/2/library/makkah', '#/2/mushaf/50', '#/2/recite/50', '#/2/hifz/50', '#/2/player', '#/2/me', '#/2/settings', '#/2/search', '#/2/salah', '#/2/surah/67']
    // Width, height, density, and whether it is also turned: phones are held upright by the app itself.
    const sizes = { small: [720, 1280, 320], cover: [904, 2316, 420], fold: [1812, 2176, 420], 'fold-side': [2176, 1812, 420], tablet: [1600, 2560, 320], 'tablet-side': [2560, 1600, 320] }
    for (const [name, [w, h, d]] of Object.entries(sizes).filter(([n]) => !process.env.ONLY || process.env.ONLY.split(' ').includes(n))) {
      sh(`wm size ${w}x${h}; wm density ${d}`)
      await wait(5000)
      await open()
      await wait(5000)
      await settle()
      console.log('APP', name, await page.evaluate(() => `${innerWidth} x ${innerHeight}`))
      for (const at of screens) {
        // Home's logo gathers slowly without a graphics chip.
        await go(at, at === '#/2' ? 20_000 : 2500)
        await shot(`${name}-${at.slice(4).replace(/\W+/g, '-') || 'home'}`)
        // Once every size passed on pictures of the welcome alone.
        if (await page.evaluate(() => !!document.querySelector('.hi-mark'))) throw new Error(`the welcome covers ${name} ${at}`)
        const r = await page.evaluate(() => {
          const off = [...document.querySelectorAll('.v2 button, .v2 a, .v2 input')].filter((e) => {
            const b = e.getBoundingClientRect()
            if (!b.width || !b.height || b.bottom < 0 || b.top > innerHeight || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
            // A strip that scrolls sideways may hold more than fits.
            for (let p = e.parentElement; p; p = p.parentElement) if (p.scrollWidth > p.clientWidth + 1 && /auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return false
            return b.left < -1 || b.right > innerWidth + 1
          })
          // A word that runs out of its own button, measured as drawn.
          const cut = [...document.querySelectorAll('.v2 button')].filter((e) => {
            const b = e.getBoundingClientRect()
            if (!b.width || !e.innerText.trim() || getComputedStyle(e).textOverflow === 'ellipsis' || e.querySelector('*')?.scrollWidth > b.width) return false
            const r = document.createRange()
            r.selectNodeContents(e)
            return [...e.childNodes].some((n) => n.nodeType === 3 && (r.selectNode(n), r.getBoundingClientRect().width > b.width - 2))
          })
          return { cut: cut.slice(0, 4).map((e) => e.innerText.slice(0, 30)), bar: ((q) => q && q.height > q.width ? 'side' : 'bottom')(document.querySelector('.v2 [role=tablist][aria-label="Sections"]')?.getBoundingClientRect()), over: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText.length, off: off.slice(0, 4).map((e) => e.getAttribute('aria-label') ?? e.textContent.slice(0, 30)) }
        })
        ok(`${name} ${at}`, r.over <= 1 && r.text > 20 && !r.off.length && !r.cut.length, JSON.stringify(r))
        if (name === 'small' && at === '#/2/settings') ok('a small phone keeps its bar at the bottom', r.bar === 'bottom', r.bar)
      }
      if (/side/.test(name)) ok(`${name}: the app fills the turned screen`, await page.evaluate(() => innerWidth > innerHeight), await page.evaluate(() => `${innerWidth} x ${innerHeight}`))
    }
    sh('wm size reset; wm density reset')
  },
  /** Every button and link on every page, pressed once from a fresh start: no error, no empty page, never out of the app. */
  async press() {
    await open()
    await wait(5000)
    await settle()
    const screens = ['#/2', '#/2/library', '#/2/library/makkah', '#/2/haramain/makkah', '#/2/person/sudais', '#/2/mushaf', '#/2/mushaf/50', '#/2/recite', '#/2/recite/50', '#/2/hifz', '#/2/hifz/50', '#/2/player', '#/2/me', '#/2/settings', '#/2/search', '#/2/salah', '#/2/surah/67', '#/2/mistakes', '#/2/ramadan']
    // Rows of one kind are one button many times over: the first two of each stand for them all.
    const find = () =>
      page.evaluate(() => {
        const kinds = {}
        return (window.__all = [...document.querySelectorAll('.v2 button, .v2 a[href], .v2 [role=switch], .v2 [role=tab], .v2 summary')].filter((e) => {
          if (e.disabled || !e.getClientRects().length) return false
          const k = `${e.tagName}.${e.className}|${e.closest('li, [role=list], nav, section')?.className}`
          return (kinds[k] = (kinds[k] ?? 0) + 1) <= 2
        })).map((e) => (e.getAttribute('aria-label') ?? e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40))
      })
    const half = process.env.HALF
    let n = 0
    for (const at of screens.filter((_, i) => !half || i % 2 === +half)) {
      await go('#/2/me', 900)
      await go(at, 2200)
      const names = await find()
      const quiet = []
      for (let i = 0; i < names.length; i++) {
        try {
          await go(at === '#/2/me' ? '#/2' : '#/2/me', 500)
          await go(at, 1100)
          const have = await find()
          const j = have[i] === names[i] ? i : have.indexOf(names[i])
          if (j < 0) continue
          const errors = errs.length
          const did = await page.evaluate(async (j) => {
            let seen = 0
            const eye = new MutationObserver((l) => (seen += l.length))
            eye.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true })
            const was = location.href
            window.__all[j].click()
            await new Promise((r) => setTimeout(r, 900))
            eye.disconnect()
            return { seen, moved: location.href !== was, text: document.body.innerText.length }
          }, j)
          n++
          if (!did.seen && !did.moved) quiet.push(names[i])
          if (did.text < 20 || errs.length > errors) ok(`${at}: ${names[i]}`, false, `${JSON.stringify(did)} ${errs.slice(errors).join(' ')}`)
          await page.keyboard.press('Escape')
        } catch (e) {
          // A link that leaves for another page of the site takes this one with it; anything else is a fault.
          await wait(1500)
          const url = page.url()
          const out = !url.startsWith(`${HOST}/mushaf/`)
          ok(`${at}: ${names[i]}`, !out && /context was destroyed|navigation/i.test(String(e)), `${url} ${String(e).split('\n')[0].slice(0, 160)}`)
          await open()
          await wait(4000)
        }
        if (!inFront()) {
          ok(`${at}: ${names[i]} stays in the app`, false, sh('dumpsys activity activities | grep -m1 ResumedActivity').trim())
          await open()
          await wait(4000)
        }
      }
      console.log('APP', at, names.length, 'pressed', quiet.length ? `; nothing seen to change: ${quiet.join(' / ')}` : '')
    }
    // A real tap: a script's click may not open a second page. The site opens over the app, which must be there on Back.
    await go('#/2/me', 900)
    await go('#/2/salah', 2500)
    await page.evaluate(() => document.querySelector('a[href="https://haramain.info/"]').scrollIntoView({ block: 'center' }))
    await page.locator('a[href="https://haramain.info/"]').click({ timeout: 15_000 })
    await wait(8000)
    // Asked of the browser, not the page: Playwright makes every page say it is visible.
    const site = () => page.context().pages().some((p) => p.url().startsWith('https://haramain.info'))
    ok('an outside link opens over the app', site() && page.url().endsWith('#/2/salah'), page.context().pages().map((p) => p.url()).join(' '))
    sh('input keyevent 4')
    await wait(4000)
    ok('Back returns to the same page', !site() && (await hash()) === '#/2/salah', page.context().pages().map((p) => p.url()).join(' '))
    ok('all were pressed', n > 60, String(n))
  },
  // Home's drawn places. The emulator has no graphics chip, so each gets a minute; the screens part looks after two seconds.
  async places() {
    await open()
    await wait(5000)
    await settle()
    for (const at of ['#/2', '#/2/haramain/makkah', '#/2/haramain/madinah', 'studio']) {
      // Studio has no address of its own: it is a press on Home.
      if (at === 'studio') await tap(page.locator('.hs-toggle [role=radio]').last())
      else await go(at, 0)
      const name = at === 'studio' ? at : at.slice(4).replace(/\W+/g, '-') || 'home'
      let gone = 0
      for (const s of [5, 20, 60]) {
        await wait((s - gone) * 1000)
        gone = s
        await shot(`${name}-${s}s`)
      }
      const c = await page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => `${c.className || c.parentElement.className} ${c.width}x${c.height}`).join('; '))
      ok(`${name}: there is a canvas to draw on`, !!c, c)
      const on = await page.evaluate(() => [...document.querySelectorAll('.hs-toggle [role=radio]')].findIndex((b) => b.getAttribute('aria-checked') === 'true'))
      ok(`${name}: its own tab is the chosen one`, on === ['home', 'haramain-makkah', 'haramain-madinah', 'studio'].indexOf(name), on)
    }
  },
  async screens() {
    await open()
    await wait(5000)
    await settle()
    const screens = ['#/2', '#/2/library/makkah', '#/2/haramain/makkah', '#/2/mushaf/2', '#/2/mushaf/50', '#/2/recite/50', '#/2/hifz/50', '#/2/player', '#/2/me', '#/2/settings', '#/2/search', '#/2/salah', '#/2/surah/67']
    for (const how of (process.env.HOW || 'light dark large arabic').split(' ')) {
      sh(`cmd uimode night ${how === 'dark' ? 'yes' : 'no'}; settings put system font_scale ${how === 'large' ? 1.3 : 1}`)
      // The phone draws the app anew for another text size, and the old page goes with it.
      await wait(4000)
      const dark = () => page.evaluate(() => [matchMedia('(prefers-color-scheme: dark)').matches, document.documentElement.dataset.v2Theme].join())
      if (how === 'dark') console.log('APP turned dark while open:', await dark().catch((e) => String(e).split('\n')[0]))
      await open()
      await wait(4000)
      ok(`${how}: the theme follows the phone`, (await dark()) === (how === 'dark' ? 'true,dark' : 'false,light'), await dark())
      if (how === 'arabic') await page.evaluate(() => localStorage.setItem('mushaf:v2-lang', 'ar')).then(() => page.reload({ waitUntil: 'commit', timeout: 60_000 }))
      await wait(2500)
      if (how === 'light') {
        // The keyboard over the page: nothing may take the phone for one on its side.
        await go('#/2/search', 3000)
        const bar = () => page.evaluate(() => { const b = document.querySelector('.v2 [role=tablist][aria-label="Sections"], .v2 nav, .sh-tabs')?.getBoundingClientRect(); return b ? { x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height), page: innerHeight } : null })
        const was = await bar()
        sh('settings put secure show_ime_with_hard_keyboard 1')
        await tap(page.locator('input[type=search], .v2 input').first())
        await wait(4000)
        const now = await bar()
        const up = /mInputShown=true/.test(sh('dumpsys input_method'))
        await shot('keyboard')
        ok('the keyboard is up', up)
        ok('the tab bar stays where it is', !!now && now.w > now.h, JSON.stringify([was, now]))
        await back()
      }
      for (const h of screens) {
        await go(h, 2200)
        await shot(`${how}-${h.slice(4).replace(/\W+/g, '-') || 'home'}`)
        const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText.length }))
        const bc = await page.evaluate(() => document.body.innerText.match(/.{0,20}1[45]\d\d BC/)?.[0] ?? '')
        if (bc) ok(`${how} ${h} writes the Hijri date`, false, bc)
        ok(`${how} ${h}`, r.over <= 1 && r.text > 20, JSON.stringify(r))
      }
    }
  },
  async sound() {
    await open()
    await wait(5000)
    await settle()
    await list()
    await shot('list')
    const playing = () => /state=PlaybackState \{state=(3|PLAYING)/.test(sh('dumpsys media_session'))
    await tap(page.locator('.sh-list li button:not(.sv-one)').nth(3))
    await wait(8000)
    await shot('playing')
    ok('a recitation plays', playing())
    sh('input keyevent 3')
    await wait(12_000)
    ok('it goes on behind the home screen', playing())
    sh('cmd statusbar expand-notifications')
    await wait(1500)
    await shot('controls')
    sh('cmd statusbar collapse')
    sh('input keyevent 85')
    await wait(2000)
    ok('the pause key pauses it', !playing())
    sh(`am start -n ${PKG}/.LauncherActivity`)
    await wait(3000)
    await shot('returned')
    ok('the app comes back', inFront())
    // The reminder, from its own setting.
    await go('#/2/settings/practice', 3000)
    const set = page.getByRole('button', { name: 'Set the reminder' })
    await set.scrollIntoViewIfNeeded().catch(() => {})
    await shot('reminder')
    await tap(set).catch((e) => ok('the reminder can be set', false, String(e).split('\n')[0]))
    await wait(3000)
    await shot('reminder-set')
    ok('the reminder reaches the phone', /\.Reminder|remind/.test(sh(`dumpsys alarm | grep -A3 ${PKG} || true`)))
    // The app again with no server behind it.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1))
    await wait(20_000)
    server.closeAllConnections()
    adb('reverse', '--remove', 'tcp:4443')
    await open()
    await wait(6000)
    await shot('offline')
    ok('opens with no connection', (await page.evaluate(() => document.body.innerText.length)) > 20)
  },
  async upgrade() {
    // The release of 6 November first, used; then this build in its place, as Play users will meet it.
    await open()
    await wait(12_000)
    await shot('old')
    // Two pages kept and Arabic chosen, stored as that release stores them.
    await page.evaluate(async () => {
      localStorage.setItem('mushaf:lang', 'ar')
      const db = await new Promise((r, j) => Object.assign(indexedDB.open('mushaf'), { onsuccess: (e) => r(e.target.result), onerror: j }))
      const tx = db.transaction('prefs', 'readwrite')
      tx.objectStore('prefs').put([50, 255], 'pageBookmarks')
      tx.objectStore('prefs').put('ar', 'lang')
      await new Promise((r) => (tx.oncomplete = r))
      db.close()
    })
    // Chrome writes these to the disk some seconds later; stopped before that, they were never kept at all.
    await wait(6000)
    sh('input keyevent 3')
    await wait(6000)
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
      await shot(`new-${i}`)
      console.log('APP opening', i, page.url(), await page.evaluate(() => document.querySelector('.v2') !== null))
    }
    const after = await stores()
    writeFileSync('phone/upgrade-after.json', JSON.stringify(after, null, 1))
    for (const [k, v] of Object.entries(before.ls)) ok(`kept ${k}`, after.ls[k] === v || /build|seen|last/.test(k), after.ls[k] === v ? '' : `${String(v).slice(0, 60)} -> ${String(after.ls[k]).slice(0, 60)}`)
    for (const [k, n] of Object.entries(before.out)) ok(`kept ${k}`, (after.out[k] ?? -1) >= n, `${n} -> ${after.out[k]}`)
    ok('it goes on in Arabic', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.dataset.v2Lang === 'ar'))
    await go('#/2/mushaf/50', 4000)
    await shot('bookmark')
    const marks = await page.evaluate(() => JSON.parse(localStorage.getItem('mushaf:v2-bookmarks') ?? '[]').map((b) => b.page))
    ok('the bookmarks came along', marks.join() === '50,255', marks.join())
    ok('the new design opens', await page.evaluate(() => document.querySelector('.v2') !== null))
  },
}

try {
  await parts[PART]()
} catch (e) {
  ok(`${PART} ran to its end`, false, String(e).slice(0, 4000))
  try {
    await shot('stopped')
  } catch {
    console.log('APP the emulator itself is gone')
    process.exit(1)
  }
}
for (const e of errs) ok('no error on the page', false, e)
const crash = sh('logcat -d -b crash || true').split('\n').slice(0, 30).join('\n')
ok('nothing crashed', !new RegExp(`${PKG}|com.android.chrome`).test(crash), crash)
process.exit(bad)
