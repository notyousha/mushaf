// Makkah and Madinah from above for the cards, the khutbahs and the widgets: Home's own drawing (src/v2/above.ts), drawn once at sunset for
// the dark look and in the morning for the light one. `npx vite --port 5177 & node scripts/places.mjs` writes public/above-*.webp.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const page = await browser.newPage()
page.on('pageerror', (e) => console.log('page error', String(e)))
await page.goto('http://localhost:5177/mushaf/privacy.html')
for (const [light, at] of [[false, '2026-12-30T17:40+03:00'], [true, '2026-12-30T08:40+03:00']])
  for (const [p, name, lat, lng] of [[0, 'makkah', 21.4225, 39.8262], [1, 'madinah', 24.4672, 39.6111]]) {
    const url = await page.evaluate(async ([p, light, at, lat, lng]) => {
      const { above, sunAt } = await import('/mushaf/src/v2/above.ts')
      const cv = document.createElement('canvas')
      const draw = above(cv)
      const sun = sunAt(Date.parse(at), lat, lng)
      let ground
      for (let i = 0; i < 40; i++) {
        ground = draw({ w: 402, h: 402, dpr: 3, p, t: i / 20, light, sun, pray: 1, live: 0, open: true, touch: { x: 0, y: 0, on: 0 }, tilt: [0, 0], still: true, hear: () => 0, mid: { x: 201, y: 201, k: 1 } })
        await new Promise((r) => setTimeout(r, 30))
      }
      // The sky's own colours behind it, as the page has them on Home.
      const out = document.createElement('canvas')
      out.width = out.height = 1206
      const g = out.getContext('2d')
      const l = g.createLinearGradient(0, 0, 0, 1206)
      l.addColorStop(0, ground.top)
      l.addColorStop(1, ground.ground)
      g.fillStyle = l
      g.fillRect(0, 0, 1206, 1206)
      g.drawImage(cv, 0, 0)
      return out.toDataURL('image/webp', 0.86)
    }, [p, light, at, lat, lng])
    const bytes = Buffer.from(url.split(',')[1], 'base64')
    writeFileSync(`public/above-${name}-${light ? 'light' : 'dark'}.webp`, bytes)
    console.log(name, light ? 'light' : 'dark', bytes.length)
  }
await browser.close()
