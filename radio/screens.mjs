// Real screens for the radio reel: the year slider going back, the 1414 archive, and its Ar-Rahman playing.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('shots', { recursive: true })
const NS = 'mushaf-preview:', wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const c = await b.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'dark', serviceWorkers: 'block' })
const p = await c.newPage(), shot = (n) => p.screenshot({ path: `shots/${n}.png`, timeout: 90000 }).then(() => console.log('ok', n)).catch((e) => console.log(n, String(e).slice(0, 200)))
await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34 } }).catch(() => console.log('no insets'))
const go = async (h, ms) => { await p.evaluate((x) => (location.hash = x), h); await wait(ms) }
await p.goto('https://notyousha.github.io/mushaf-preview/')
await p.evaluate((NS) => { for (const [k, v] of [['v2-lang', 'en'], ['v2-welcome', '1'], ['v2-hifz-beta-seen', '1'], ['v2-paper', 'black']]) localStorage.setItem(NS + k, v) }, NS)
await p.reload(); await wait(2500)
const part = async (n, f) => { try { await f() } catch (e) { console.log(n, String(e).slice(0, 300)); await shot('x-' + n) } }
await part('years', async () => {
  await p.locator('.sh-dock a', { hasText: 'Listen' }).click(); await wait(3000); console.log('at', await p.evaluate(() => location.hash)); await p.getByText('Makkah', { exact: true }).first().click().catch(() => {}); await wait(5000); await shot('listen')
  const r = p.locator('.gr input[type=range], input[type=range]').first(), max = Number(await r.getAttribute('max'))
  for (let i = max; i >= 0; i--) {
    await r.evaluate((e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })) }, String(i))
    await wait(i % 11 ? 900 : 2500); await shot('years' + String(max - i).padStart(2, '0'))
  }
})
await part('city', async () => { await p.getByText('Madinah', { exact: true }).first().click(); await wait(5000); await shot('listen-madinah') })
await b.close()
