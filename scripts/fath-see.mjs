/**
 * Fath and One Ayah in a real browser: a sheikh's voice as the microphone, stopped in the middle of an ayah. What is said
 * back must be the next word, cut from the right place. Pictures go to fath/.
 *
 *   npx vite --port 5177 &   (the audio Worker answers that port only)
 *   node scripts/fath-see.mjs      with voice.wav: 67:1 and 67:2 as far as $STOPPED_AFTER, then quiet
 */
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { chromium, webkit } from 'playwright'

mkdirSync('fath', { recursive: true })
const AT = 'http://localhost:5177/mushaf/'
const [s, a, w] = process.env.STOPPED_AFTER.split(':').map(Number)
const next = `${s}:${a}:${w + 1}`
const starts = JSON.parse(readFileSync('data/timings-burhaji-nabawi.json', 'utf8')).surahs[s].find((x) => x[0] === a)[1]
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok, text) => {
  if (!ok) bad++
  console.log(`- ${ok ? 'ok' : 'FAILED'}: ${text}`)
}

const chrome = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice.wav%noloop', '--autoplay-policy=no-user-gesture-required'],
})
const safari = await webkit.launch()

async function open(browser, scheme, lang = 'en') {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, colorScheme: scheme, serviceWorkers: 'block', bypassCSP: true, permissions: browser === chrome ? ['microphone'] : [] })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => say(false, `page error ${String(e).slice(0, 300)}`))
  await page.addInitScript((l) => {
    for (const [k, v] of Object.entries({ 'v2-welcome': '1', 'v2-lang': l })) localStorage.setItem('mushaf:' + k, v)
    // What is really started, and when.
    window.said = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (t, at, long) {
      if (long) window.said.push({ at, long, now: performance.now(), of: this.buffer.duration })
      return start.call(this, t, at, long)
    }
  }, lang)
  return page
}
const shot = (page, name) => page.screenshot({ path: `fath/${name}.png` })

// Fath, heard and answered.
{
  const page = await open(chrome, 'dark')
  await page.goto(`${AT}#/2/fath/${s}`)
  await page.locator('.fa .rd-main').waitFor({ timeout: 60_000 })
  await wait(4000)
  await shot(page, 'fath-1-choose')
  // The first tap brings the model, the second listens.
  await page.locator('.fa .rd-main').click()
  await page.waitForFunction(() => /^(Start|ابدأ)$/.test(document.querySelector('.fa .rd-main')?.textContent ?? ''), null, { timeout: 120_000 })
  await page.locator('.fa .rd-main').click()
  await page.locator('.fa-stage').waitFor({ timeout: 20_000 })
  await wait(1500)
  await shot(page, 'fath-2-listening')
  const helped = await page.waitForFunction(() => window.said.length > 0, null, { timeout: 90_000 }).then(() => true, () => false)
  await shot(page, 'fath-3-helping')
  say(helped, 'the imam spoke')
  const said = await page.evaluate(() => window.said)
  if (helped) {
    const long = (starts[w + 1] - starts[w]) / 1000
    say(Math.abs(said[0].long - long - 0.04) < 0.03, `the first help lasts one word: ${said[0].long.toFixed(2)} s, ${next} is ${long.toFixed(2)} s`)
  }
  await wait(9000)
  const later = await page.evaluate(() => window.said)
  say(later.length > 1 && later[1].long > later[0].long, `still quiet, he says more: ${later.map((x) => x.long.toFixed(2)).join(', ')} s`)
  // A tap is not enough to stop it, a pocket taps; held, it stops.
  await page.mouse.click(196, 500)
  await wait(400)
  say(await page.locator('.fa-stage').isVisible(), 'a tap does not stop it')
  await page.mouse.move(196, 500)
  await page.mouse.down()
  await wait(1200)
  await page.mouse.up()
  await page.locator('.fa-end').waitFor({ timeout: 10_000 }).catch(() => {})
  await wait(600)
  await shot(page, 'fath-4-end')
  const end = await page.locator('.fa-end').innerText().catch(() => '')
  const word = await page.evaluate(async (k) => {
    const l = await (await import('/mushaf/src/mushaf/data.ts')).loadLayout()
    return l.pages.flat().flatMap((x) => x.w).find((x) => x[1] === k)[0]
  }, next)
  say(end.includes(word), `the end lists ${next}: ${end.replace(/\s+/g, ' ')}`)
  await page.context().close()
}

// The voice's cut, in both engines, held against the whole recording decoded there.
for (const [name, browser] of [['chromium', chrome], ['webkit', safari]]) {
  const page = await open(browser, 'light')
  await page.goto(`${AT}#/2/fath/93`)
  await wait(3000)
  await page.mouse.click(5, 5)
  const lag = await page
    .evaluate(async () => {
      const { bytesFor, wordsOf, VOICE } = await import('/mushaf/src/fath/prompter.ts')
      const { seekTable } = await import('/mushaf/src/player/exact.ts')
      const { loadTimings } = await import('/mushaf/src/mushaf/data.ts')
      const t = await seekTable(VOICE, 93)
      const words = wordsOf(93, (await loadTimings(VOICE)).surahs[93], t.total)
      const ctx = new OfflineAudioContext(1, 1, 16000)
      const all = await (await fetch(t.open)).arrayBuffer()
      const whole = (await ctx.decodeAudioData(all.slice(0))).getChannelData(0)
      const out = []
      for (const i of [3, 11, 20, 30]) {
        const { a, b, starts } = bytesFor(t, words[i].from, words[i].to)
        const cut = (await ctx.decodeAudioData(all.slice(a, b))).getChannelData(0)
        const o = Math.round((words[i].from - starts) * 16000)
        const at = Math.round(words[i].from * 16000)
        const n = Math.min(12000, cut.length - o)
        let best = [-1, 0]
        for (let d = -1600; d <= 1600; d += 4) {
          let sum = 0
          for (let k = 0; k < n; k += 3) sum += cut[o + k] * (whole[at + d + k] ?? 0)
          if (sum > best[0]) best = [sum, d]
        }
        out.push(best[1] / 16)
      }
      return out
    })
    .catch((e) => String(e).slice(0, 300))
  say(Array.isArray(lag) && lag.every((x) => Math.abs(x) <= 60), `${name}: words begin within ms of where they are: ${lag}`)
  await page.context().close()
}

// One ayah, every Ramadan.
for (const [name, browser, scheme, lang] of [['chromium', chrome, 'light', 'en'], ['webkit', safari, 'dark', 'ar']]) {
  const page = await open(browser, scheme, lang)
  await page.goto(`${AT}#/2/ayah/112/1`)
  await page.locator('.oa-now b').waitFor({ timeout: 60_000 }).catch(() => {})
  await wait(3500)
  await shot(page, `ayah-${name}-1`)
  const years = await page.locator('.oa-years button').count()
  say(years > 25, `${name}: ${years} Ramadans of 112:1`)
  const first = await page.locator('.oa-now b').innerText()
  await page.locator('.oa .rd-main').click()
  const seen = [first]
  const t0 = Date.now()
  while (Date.now() - t0 < 40_000 && seen.length < 4) {
    const y = await page.locator('.oa-now').innerText()
    if (!seen.includes(y)) seen.push(y)
    await wait(200)
  }
  await shot(page, `ayah-${name}-2`)
  say(seen.length >= 4, `${name}: the years go by: ${seen.map((x) => x.replace(/\s+/g, ' ')).join(' | ')} in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  await page.goto(`${AT}#/2/ayah/2/255`)
  await wait(4000)
  await shot(page, `ayah-${name}-3-long`)
  await page.context().close()
}
{
  const page = await open(safari, 'light', 'ar')
  await page.goto(`${AT}#/2/fath/67`)
  await wait(5000)
  await shot(page, 'fath-5-arabic')
  await page.goto(`${AT}#/2/me`)
  await wait(3000)
  await page.screenshot({ path: 'fath/me.png', fullPage: true })
}
// Who is reciting: through the microphone (Fares, stopping early), from files, and voices that are no reciter's.
for (const [name, browser, lang] of [['chromium', chrome, 'en'], ['webkit', safari, 'ar']]) {
  const page = await open(browser, name === 'webkit' ? 'dark' : 'light', lang)
  await page.goto(`${AT}#/2/who`)
  await page.locator('.wh .rd-main').waitFor({ timeout: 60_000 })
  await shot(page, `who-${name}-1`)
  const told = async () => {
    await page.locator('.wh .fa-light').waitFor({ timeout: 10_000 }).catch(() => {})
    await page.locator('.wh-file').waitFor({ timeout: 120_000 })
    await wait(500)
    return { text: (await page.locator('.wh-mid').innerText()).replace(/\s+/g, ' '), to: await page.locator('.wh-one').getAttribute('href', { timeout: 500 }).catch(() => null) }
  }
  for (const f of readdirSync('voices')) {
    const t0 = Date.now()
    await page.locator('.wh-file input').setInputFiles(`voices/${f}`)
    const a = await told()
    const who = f.split('.')[0]
    say(who.startsWith('nobody') ? !/Very likely|الأرجح/.test(a.text) : a.to === `#/2/person/${who}`, `${name}: ${f}: ${a.text} ${a.to ?? ''} (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
    await shot(page, `who-${name}-${f.split('.')[0]}`)
  }
  if (browser === chrome) {
    await page.locator('.wh .rd-main').click()
    await wait(4000)
    await shot(page, 'who-listening')
    const a = await told()
    say(a.to === '#/2/person/fares', `by microphone: ${a.text} ${a.to ?? ''}`)
  }
  await page.context().close()
}
await chrome.close()
await safari.close()
process.exit(bad ? 1 : 0)
