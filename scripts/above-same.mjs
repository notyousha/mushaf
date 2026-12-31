// The mosques of Home drawn by two versions of src/v2/above.ts at the same moments: how far apart the pictures are, and how
// long a frame takes each. node scripts/above-same.mjs BEFORE.ts [chromium|webkit]
import { build } from 'esbuild'
import * as pw from 'playwright'

const [before, which = 'chromium'] = process.argv.slice(2)
const pack = async (file, name) => (await build({ entryPoints: [file], bundle: true, write: false, format: 'iife', globalName: name, define: { 'import.meta.env': '{"BASE_URL":"/"}' }, loader: { '.webp': 'empty' } })).outputFiles[0].text
const browser = await pw[which].launch()
const page = await (await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 })).newPage()
page.on('pageerror', (e) => (console.log('FAIL', String(e)), process.exit(1)))
// A page with an address of its own: a blank one may not read what is stored.
await page.route('http://scene.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0">' }))
await page.goto('http://scene.test/')
for (const [f, n] of [[before, 'Was'], ['src/v2/above.ts', 'Now']]) await page.addScriptTag({ content: await pack(f, n) })
const CASES = []
for (const light of [true, false])
  for (const [hour, sun] of Object.entries({ noon: { el: 45, az: 180 }, late: { el: 7, az: 238 }, sunset: { el: 0.6, az: 244 }, night: { el: -30, az: 300 } }))
    for (const more of [{}, { live: 1 }, { pray: 1 }]) CASES.push({ light, hour, sun, p: 0, pray: 0, live: 0, tilt: [0, 0], ...more })
for (const p of [0.02, 0.3, 0.6, 1]) CASES.push({ light: true, hour: 'late', sun: { el: 7, az: 238 }, p, pray: 0, live: 0, tilt: [0, 0] })
// Madinah while it is recited, leaning each way, its kept pictures cut to size; and both at an iPhone's sharpness.
for (const el of [45, 3, -30]) for (const tilt of [[1, 1], [-1, -1], [1, -1]]) CASES.push({ light: true, hour: `sun ${el}`, sun: { el, az: 240 }, p: 1, pray: 0, live: 1, tilt })
for (const p of [0, 1]) CASES.push({ dpr: 3, light: false, hour: 'late', sun: { el: 7, az: 238 }, p, pray: 0, live: 1, tilt: [0, 0] })
for (const w of [360, 1000]) CASES.push({ w, light: false, hour: 'night', sun: { el: -30, az: 300 }, p: 0, pray: 0, live: 0, tilt: [0.7, -0.9] })
// A phone moving in the hand: the lean changes at every frame.
CASES.push({ light: true, hour: 'noon', sun: { el: 45, az: 180 }, p: 0, pray: 0, live: 0, tilt: [0.5, 0.5], sway: true })
let bad = 0
for (const c of CASES) {
  const r = await page.evaluate(async (c) => {
    const [w, h] = [c.w ?? 402, 520]
    const make = (lib) => {
      const cv = document.createElement('canvas')
      cv.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px`
      document.body.append(cv)
      const paint = lib.above(cv)
      const read = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      read.canvas.width = read.canvas.height = 1
      let ms = 0
      return {
        cv,
        run(from, n) {
          const t0 = performance.now()
          for (let i = from; i < from + n; i++) {
            const t = i / 30
            const s = c.sway ? Math.sin(t * 3) : 1
            paint({ w, h, dpr: c.dpr ?? 2, t, open: true, touch: { x: 0, y: 0, on: 0 }, still: false, intro: null, ...c, tilt: [c.tilt[0] * s, c.tilt[1] * s], hear: (ago, band) => (c.live ? (0.5 + 0.5 * Math.sin(t * 5 - ago * 9 + band)) ** 2 : 0) })
          }
          // One pixel asked for, so that nothing is left to be drawn later.
          read.drawImage(cv, 0, 0, 1, 1)
          read.getImageData(0, 0, 1, 1)
          return (ms = performance.now() - t0) / n
        },
        px() {
          const q = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
          q.canvas.width = cv.width
          q.canvas.height = cv.height
          q.fillStyle = c.light ? '#f3efe7' : '#0d0f15'
          q.fillRect(0, 0, cv.width, cv.height)
          q.drawImage(cv, 0, 0)
          return q.getImageData(0, 0, cv.width, cv.height).data
        },
      }
    }
    const [a, b] = [make(Was), make(Now)]
    const [ta, tb] = [[], []]
    let [worst, off] = [0, 0]
    for (let k = 0; k < 6; k++) {
      const go = () => (ta.push(a.run(k * 15, 15)), tb.push(b.run(k * 15, 15)))
      k % 2 ? go() : (tb.push(b.run(k * 15, 15)), ta.push(a.run(k * 15, 15)))
      if (k % 5 === 0) {
        const [x, y] = [a.px(), b.px()]
        for (let i = 0; i < x.length; i++) {
          const d = Math.abs(x[i] - y[i])
          if (d > worst) worst = d
          if (d > 6) off++
        }
      }
      await new Promise((r) => setTimeout(r))
    }
    const mid = (l) => l.slice(1).sort((p, q) => p - q)[2]
    a.cv.remove()
    b.cv.remove()
    return { worst, off, was: mid(ta), now: mid(tb) }
  }, c)
  // Edges of turned strokes are rounded a hair apart, some tens of the picture's 3,300,000 values. More than that is another picture.
  const ok = r.worst <= 40 && r.off < 200 * ((c.dpr ?? 2) / 2) ** 2
  ok || bad++
  console.log(`SAME ${ok ? 'ok  ' : 'FAIL'} ${which} ${c.light ? 'light' : 'dark'} ${c.hour} p${c.p}${c.live ? ' reciting' : ''}${c.pray ? ' praying' : ''}${c.sway ? ' in the hand' : ''}${c.w ? ` ${c.w}px` : ''}${c.dpr ? ` ${c.dpr}x` : ''}${c.live && c.p === 1 ? ` lean ${c.tilt}` : ''}: a frame ${r.was.toFixed(2)} -> ${r.now.toFixed(2)} ms; furthest apart ${r.worst}/255, ${r.off} values over 6`)
}
await browser.close()
process.exit(bad ? 1 : 0)
