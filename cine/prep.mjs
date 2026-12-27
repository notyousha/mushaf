// The app's own screens for the cine reel: both players, with the live scene lifted out of the card, and a live recitation.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('shots', { recursive: true })
const which = process.argv[2], NS = 'mushaf-preview:', wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(which === 'recite' ? [`--use-file-for-fake-audio-capture=${process.cwd()}/voice.wav`] : [])] })
const c = await b.newContext({ viewport: which === 'duo' ? { width: 951, height: 669 } : { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'dark', serviceWorkers: 'block', permissions: ['microphone'] })
const p = await c.newPage(), shot = (n, o = {}) => p.screenshot({ path: `shots/${n}.png`, timeout: 90000, ...o }).then(() => console.log('ok', n)).catch((e) => console.log(n, String(e).slice(0, 200)))
await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: which === 'duo' ? { top: 20, topMax: 20, bottom: 20, bottomMax: 20 } : { top: 62, topMax: 62, bottom: 34, bottomMax: 34 } }).catch(() => console.log('no insets'))
const go = async (h, ms) => { await p.evaluate((x) => (location.hash = x), h); await wait(ms) }
await p.goto('https://notyousha.github.io/mushaf-preview/')
await p.evaluate((NS) => { for (const [k, v] of [['v2-lang', 'en'], ['v2-welcome', '1'], ['v2-hifz-beta-seen', '1'], ['v2-paper', 'black'], ['v2-glass-hue', 'blue'], ['v2-reader', JSON.stringify({ match: true })]]) localStorage.setItem(NS + k, v) }, NS)
await p.reload(); await wait(2500)
if (which === 'player') {
  for (const [city, year, surah] of [['makkah', 1414, 3], ['madinah', 1416, 33]]) {
    await go(`#/2/ramadan/${city}/${year}`, 5000); await p.locator('.sh-item.sh-surah').nth(surah - 1).click(); await wait(5000); await go('#/2/player', 4000); await shot(city + '-asis')
    // The recording heard in the reel is the sheikh's own from the app's Studio shelf: the player names him, on the mosque's artwork.
    await p.evaluate((city) => { document.querySelector('.pl-ayah')?.remove(); document.querySelector('.pl-body p').textContent = city === 'makkah' ? 'Sheikh Ali Jaber' : 'Sheikh Ali Al-Hudhaify'; const c = document.querySelector('.pl-art-cap'); c.lastElementChild.textContent = city === 'makkah' ? 'Masjid Al Haram' : 'Masjid An Nabawi' }, city); await wait(900)
    const rect = await p.evaluate(() => Object.fromEntries(['.pl-art', '.pl-art-ar', '.pl-art-cap', '.pl-body h1', '.pl-body p', '.pl-scrub', '.pl-times', '.pl-play', '.pl-where', '.pl-bar'].map((q) => { const e = document.querySelector(q); if (!e) return [q, null]; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return [q, [r.x, r.y, r.width, r.height, s.fontSize, s.fontWeight, s.color, s.borderRadius, s.background.slice(0, 300)]] })))
    writeFileSync(`shots/${city}.json`, JSON.stringify(rect, null, 1))
    const css = async (t) => { const h = await p.addStyleTag({ content: t }); await wait(500); return () => h.evaluate((e) => e.remove()) }
    let off = await css('.pl-art-scene{visibility:hidden!important}'); await shot(city + '-noscene'); await off(); off = await css('.pl-art-scene,.pl-art-ar,.pl-art-cap{visibility:hidden!important}'); await shot(city + '-bare'); await off()
    // The card's lettering alone, on nothing.
    off = await css('html,body,#root,#root *{background:transparent!important;box-shadow:none!important;border-color:transparent!important} .pl *{visibility:hidden} .pl-art-ar,.pl-art-ar *,.pl-art-cap,.pl-art-cap *{visibility:visible!important} .pl-art::before,.pl-art::after{display:none!important}')
    await shot(city + '-letters', { omitBackground: true }); await off()
  }
}
if (which === 'recite') {
  await go('#/2/recite/50', 5000)
  await p.locator('.rd-recite').click(); await wait(1500); await p.locator('.rd-recite').click()
  await p.waitForFunction(() => document.querySelector('.rd-recite:not([disabled]):not(.busy)'), null, { timeout: 240000 })
  await shot('r-before'); await p.locator('.rd-recite').click(); const t0 = Date.now()
  await p.locator('.pg-page .bubble:not(.gone)').first().waitFor({ state: 'attached', timeout: 90000 }).catch((e) => console.log(String(e).slice(0, 200)))
  for (let i = 0; i < 40; i++) { await shot('r' + String(i).padStart(2, '0')); console.log(Date.now() - t0); await wait(150) }
}
// The iPhone Duo, open on its side: two pages; then closed, one page on the outer display.
if (which === 'duo') {
  for (const n of [2, 50, 604]) { await go(`#/2/mushaf/${n}`, 9000); await shot('duo-open-' + n) }
  await p.setViewportSize({ width: 466, height: 678 }); await wait(1500); await go('#/2/mushaf/50', 6000); await shot('duo-shut-50'); await go('#/2', 6000); await shot('duo-shut-home')
}
// A mistake's card with both sounds: the reader's own, kept on the device (here a stand-in tone), and a reciter's.
if (which === 'mistake') {
  const now = Date.now()
  await p.evaluate(async ([NS, k, now]) => {
    localStorage.setItem(NS + 'v2-mistakes', k)
    const n = 16000 * 6, b = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)))
    w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true)
    for (const c of ['mushaf-preview', 'mushaf-preview:', NS]) for (const s of ['-my-voice']) await (await caches.open(c + s)).put('https://my-voice.invalid/113:3:5', new Response(new Blob([b.buffer], { type: 'audio/wav' })))
  }, [NS, JSON.stringify({ '113:3': { page: 604, slips: [{ at: now - 1728e5, w: [5], v: [] }], right: [now - 864e5], fixed: [] } }), now])
  await p.reload(); await wait(2500); await go('#/2/recite/604', 8000); await shot('m0')
  await p.locator('.rp-saved').first().click(); await wait(1200); await shot('m1'); console.log(await p.locator('.pg-why').innerText())
  const own = p.locator('.pg-why-play button', { hasText: 'Your recitation' }); if (await own.count()) { await own.click(); await wait(500); await shot('m2') } else console.log('no own voice', await p.evaluate(async () => (await caches.keys()).join()))
  await p.locator('.pg-why-play button', { hasText: 'Reciter' }).click(); for (let i = 0; i < 6; i++) { await wait(500); await shot('m3' + i) }
}
await b.close()
