// The app itself, at an iPhone's size, with its Rose and Violet glass: the reader, the colour card, and the page following a voice.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
mkdirSync('shots', { recursive: true })
const NS = 'mushaf-preview:', wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('voice.wav')}`] })
const [paper, hue, big] = process.argv[2].split('-'), TAJ = hue === 'taj'
const c = await b.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: big ? 8 : 3, isMobile: true, hasTouch: true, colorScheme: paper === 'black' ? 'dark' : 'light', permissions: ['microphone'], serviceWorkers: 'block' })
const p = await c.newPage(), shot = (n) => p.screenshot({ path: `shots/${paper}-${hue}-${n}.png`, timeout: 90000 }).then(() => console.log('ok', n))
await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34 } }).catch(() => console.log('no insets'))
const go = async (h, ms) => { await p.evaluate((x) => (location.hash = x), h); await wait(ms) }
await p.goto('https://notyousha.github.io/mushaf-preview/')
await p.evaluate(([NS, a, g]) => { for (const [k, v] of [['v2-lang', 'en'], ['v2-welcome', '1'], ['v2-hifz-beta-seen', '1'], ['v2-paper', a], ['v2-script', g === 'taj' ? 'tajweed' : 'madinah'], ['v2-glass-hue', g === 'taj' ? 'clear' : g], ['v2-reader', JSON.stringify({ match: true })]]) localStorage.setItem(NS + k, v) }, [NS, paper, hue])
await p.reload(); await wait(2500)
await go('#/2/mushaf/604', 9000); await shot('page')
if (TAJ) { await b.close(); process.exit(0) }
if (!big) try { await p.getByRole('button', { name: 'Reading settings' }).click(); await wait(800); await p.locator('.rc-theme:not([style])').click(); await wait(1200); await shot('card') } catch (e) { console.log('card', String(e).slice(0, 200)) }
await p.reload(); await wait(2000); await go('#/2/recite/50', 5000)
try {
  await p.locator('.rd-recite').click(); await wait(1500); await p.locator('.rd-recite').click()
  await p.waitForFunction(() => document.querySelector('.rd-recite:not([disabled]):not(.busy)'), null, { timeout: 180000 })
  await p.locator('.rd-recite').click(); await p.locator('.pg-page .bubble:not(.gone)').first().waitFor({ state: 'attached', timeout: 60000 })
  for (let i = 0; i < (big ? 14 : 6); i++) {
    await wait(big ? 1200 : 3500)
    if (!big) { await shot('recite' + i); continue }
    const box = await p.locator('.pg-page .bubble:not(.gone)').first().boundingBox().catch(() => null)
    if (box) { await p.screenshot({ path: `shots/pill${i}.png`, clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 }, timeout: 90000 }); console.log('pill', i, JSON.stringify(box)) }
  }
} catch (e) { console.log('recite', String(e).slice(0, 300)); await shot('recite-x') }
await b.close()
