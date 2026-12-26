// The Play update itself: the November app used, then this one put at the same address, as a push to master does.
// Nothing stored may be lost, the pages kept must be there, and the surah saved in November must play with no internet.
//   node scripts/update-proof.mjs     (the built apps in old/ and dist/, both for /mushaf/)
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

const HOME = 'http://localhost:4176/mushaf/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' }
let root = 'old'
createServer((req, res) => {
  const p = join(root, decodeURIComponent(new URL(req.url, HOME).pathname).slice('/mushaf/'.length) || 'index.html')
  if (!existsSync(p) || !statSync(p).isFile()) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(readFileSync(p))
}).listen(4176)
mkdirSync('update-shots', { recursive: true })

// The sound server gives leave only to the app's own address, and this is not it.
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'update-')), { args: ['--disable-web-security'], viewport: { width: 402, height: 874 }, locale: 'en-CA' })
ctx.setDefaultTimeout(25_000)
await ctx.addInitScript(() => {
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    window.__sound = this
    return play.call(this)
  }
})
let bad = 0
const tell = (ok, ...x) => (console.log('UPDATE', ok ? 'ok  ' : 'FAIL', ...x), ok || bad++)
const until = async (what, fn, ms = 60_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 400))) if (await fn().catch(() => 0)) return
  throw new Error(`${what}: not within ${ms / 1000} s`)
}
const RD = 'turki', SURAH = 112 // Dosari's source answered 500 on 26 December
// As the November code writes them (setPref in src/App.tsx, HifzBoard.tsx, MushafView.tsx; stumbles in src/db).
const KEPT = { onboarded: true, reciterId: RD, favourites: [`${RD}:36`, `${RD}:67`], pageBookmarks: [3, 293, 562], wirdPagesRead: [1, 2, 3], playerMin: true }

/** All that is stored, bytes as a checksum. */
const all = (page) =>
  page.evaluate(async () => {
    const sum = async (v) => {
      if (v instanceof Blob) v = await v.arrayBuffer()
      if (v instanceof ArrayBuffer) return `${v.byteLength}:${[...new Uint8Array(await crypto.subtle.digest('SHA-256', v))].slice(0, 8).join('.')}`
      if (Array.isArray(v)) return Promise.all(v.map(sum))
      if (v && typeof v === 'object') return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await sum(x)])))
      return v
    }
    const db = await new Promise((ok, no) => {
      const o = indexedDB.open('mushaf')
      o.onsuccess = () => ok(o.result)
      o.onerror = () => no(o.error)
    })
    const out = { version: db.version, local: { ...localStorage } }
    for (const s of db.objectStoreNames) {
      const st = db.transaction(s).objectStore(s)
      const [k, v] = await Promise.all([st.getAllKeys(), st.getAll()].map((r) => new Promise((ok) => (r.onsuccess = () => ok(r.result)))))
      out[s] = Object.fromEntries(await Promise.all(k.map(async (x, i) => [String(x), await sum(v[i])])))
    }
    db.close()
    return out
  })

let page = ctx.pages()[0] ?? (await ctx.newPage())
let step = 'open the November app'
try {
  await page.goto(HOME)
  await until('its database', async () => (await page.evaluate(() => indexedDB.databases())).some((d) => d.name === 'mushaf'))
  await page.waitForTimeout(3000)
  await page.evaluate(
    (kept) =>
      new Promise((ok, no) => {
        const o = indexedDB.open('mushaf')
        o.onsuccess = () => {
          const tx = o.result.transaction('prefs', 'readwrite')
          for (const [k, v] of Object.entries(kept)) tx.objectStore('prefs').put(v, k)
          tx.oncomplete = () => (o.result.close(), ok())
          tx.onerror = () => no(tx.error)
        }
      }),
    KEPT,
  )
  await page.evaluate(() => (localStorage.setItem('mushaf:mode', 'dark'), localStorage.setItem('mushaf:lang', 'en')))
  await page.reload()
  await page.waitForTimeout(5000)
  await page.screenshot({ path: 'update-shots/1-november.png' })
  step = 'save a surah with its own button'
  await page.getByText('See all').first().click()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'update-shots/2-november-list.png' })
  // The reciter's face opens the list of surahs.
  await page.getByRole('button', { name: /Badr/ }).first().click()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'update-shots/2-november-surahs.png' })
  const row = page.locator('li', { has: page.locator('button.mini') }).filter({ hasText: /Ikhl/i }).first()
  await row.scrollIntoViewIfNeeded()
  // The sound server failed once with 502: pressed again, as a reader would.
  const has = async () => Object.values((await all(page)).downloads).some((m) => m.surah === SURAH && m.state === 'complete')
  for (let i = 0; i < 4 && !(await has()); i++) {
    await row.locator('button.mini').click().catch(() => {})
    await until('the surah saved', has, 20_000).catch(() => {})
  }
  await until('the surah saved', has, 5000)
  await until('its worker', () => page.evaluate(() => !!navigator.serviceWorker.controller))
  await page.waitForTimeout(4000)
  const before = await all(page)
  tell(true, 'November holds', Object.entries(before).filter(([k]) => k !== 'version').map(([k, v]) => `${k} ${Object.keys(v).length}`).join(', '))

  step = 'the update'
  root = 'dist'
  let opens = 0
  for (; opens < 4; ) {
    await page.close().catch(() => {})
    page = await ctx.newPage()
    await page.goto(HOME)
    opens++
    await page.waitForTimeout(12_000)
    if (await page.locator('.sh-main').count()) break
  }
  await page.screenshot({ path: 'update-shots/3-new.png' })
  tell(!!(await page.locator('.sh-main').count()), `2.0 is there at opening number ${opens}, at`, await page.evaluate(() => location.pathname + location.hash))
  const skip = page.getByRole('button', { name: 'Skip', exact: true })
  if (await skip.count()) (await skip.first().click(), await page.waitForTimeout(2500))
  await page.screenshot({ path: 'update-shots/4-new-home.png' })

  step = 'compare what is stored'
  const after = await all(page)
  tell(after.version === before.version, 'database version', before.version, '->', after.version)
  for (const s of Object.keys(before).filter((k) => k !== 'version')) {
    const lost = Object.keys(before[s]).filter((k) => !(k in after[s]))
    const other = Object.keys(before[s]).filter((k) => k in after[s] && JSON.stringify(before[s][k]) !== JSON.stringify(after[s][k]))
    tell(!lost.length && !other.length, s, `${Object.keys(before[s]).length} kept`, lost.length ? `LOST ${lost}` : '', other.map((k) => `CHANGED ${k}: ${JSON.stringify(before[s][k]).slice(0, 90)} -> ${JSON.stringify(after[s][k]).slice(0, 90)}`).join('; '))
  }
  const marks = JSON.parse(after.local['mushaf:v2-bookmarks'] ?? '[]').map((b) => b.page)
  tell(KEPT.pageBookmarks.every((p) => marks.includes(p)), 'pages kept in November are in the new list:', marks.join(', '))
  tell(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches || /dark/.test(document.documentElement.outerHTML.slice(0, 400))), 'the dark theme chosen in November holds')

  step = 'play the saved surah with no internet'
  const saved = Object.values(before.downloads).find((m) => m.surah === SURAH)
  await ctx.setOffline(true)
  await page.evaluate((id) => (location.hash = `#/2/reciter/${id}`), saved.reciterId)
  const it = page.locator('li', { has: page.locator('.sh-num', { hasText: new RegExp(`^${SURAH}$`) }) }).first()
  await it.scrollIntoViewIfNeeded()
  tell(!!(await it.locator('.sv-one.on').count()), 'the saved surah has its tick')
  await it.locator('.sh-item').click()
  await until('sound moving', () => page.evaluate(() => (window.__sound?.currentTime ?? 0) > 1), 25_000)
  const src = await page.evaluate(() => window.__sound.currentSrc.slice(0, 5))
  tell(src === 'blob:', 'it plays offline, from', src)
  await page.screenshot({ path: 'update-shots/5-offline.png' })

  step = 'open with no internet'
  await page.close()
  page = await ctx.newPage()
  await page.goto(HOME)
  await page.locator('.sh-main').waitFor()
  tell(true, '2.0 opens with no internet')
} catch (e) {
  tell(false, `${step}: ${String(e.message).split('\n')[0]}`)
  await page.screenshot({ path: 'update-shots/fail.png' }).catch(() => {})
}
console.log(bad ? `UPDATE ${bad} FAILED` : 'UPDATE all ok')
await ctx.close()
process.exit(bad ? 1 : 0)
