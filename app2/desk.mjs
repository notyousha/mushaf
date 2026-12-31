// The same release in a browser: the Mac's screens, and the page following a real voice (a simulator has no microphone to feed).
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
mkdirSync('out', { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), what = process.argv[2]
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('voice.wav')}`] })
const open = async (prefs, o) => {
  const c = await b.newContext({ permissions: ['microphone'], serviceWorkers: 'block', ...o }), p = await c.newPage()
  if (o.isMobile) await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34 } })
  await p.addInitScript((x) => { for (const [k, v] of Object.entries(x)) localStorage.setItem('mushaf-preview:' + k, v) }, { 'v2-lang': 'en', 'v2-welcome': '1', 'v2-hifz-beta-seen': '1', 'v2-last-read': '293', ...prefs })
  await p.goto('https://notyousha.github.io/mushaf-preview/#/2'); await wait(5000)
  return { p, go: async (h, ms) => { await p.evaluate((x) => (location.hash = x), h); await wait(ms) }, shot: (n) => p.screenshot({ path: `out/${n}.png`, timeout: 90000 }).then(() => console.log('photo', n)) }
}
if (what === 'mac') for (const t of ['light', 'dark']) {
  const { p, go, shot } = await open({ 'v2-theme': t }, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: t })
  await shot(`mac-${t}-makkah`)
  await p.getByText('Madinah', { exact: true }).first().click().catch(() => console.log('MISS madinah')); await wait(7000); await shot(`mac-${t}-madinah`)
  await go('#/2/mushaf/293', 9000); await shot(`mac-${t}-page`)
  await go('#/2/library/studio', 7000); await shot(`mac-${t}-flowers`)
} else {
  const [paper, hue] = what.split('-'), dark = paper === 'black'
  const { p, go, shot } = await open({ 'v2-theme': dark ? 'dark' : 'light', 'v2-paper': paper, 'v2-glass-hue': hue, 'v2-reader': JSON.stringify({ match: true }) }, { viewport: { width: 440, height: 956 }, deviceScaleFactor: process.argv[3] === 'big' ? 8 : 3, isMobile: true, hasTouch: true, colorScheme: dark ? 'dark' : 'light' })
  await go('#/2/recite/50', 7000); await shot(`rec-${what}-before`)
  try {
    await p.locator('.rd-recite').click(); await wait(2500); await p.locator('.rd-recite').click()
    await p.waitForFunction(() => document.querySelector('.rd-recite:not([disabled]):not(.busy)'), null, { timeout: 180000 })
    if (!(await p.locator('.pg-page .bubble:not(.gone)').count())) await p.locator('.rd-recite').click().catch(() => {})
    await p.locator('.pg-page .bubble:not(.gone)').first().waitFor({ state: 'attached', timeout: 60000 })
    for (let i = 0; i < 9; i++) { await wait(3500); await shot(`rec-${what}-${i}`) }
  } catch (e) { console.log('MISS', what, String(e).slice(0, 250)); await shot(`rec-${what}-x`) }
}
await b.close()
