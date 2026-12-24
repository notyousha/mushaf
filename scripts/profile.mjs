// Where the time goes on each screen (perf.yml, `why`): a CPU profile of opening it, by function. Read the names, not the numbers.
import { settled } from './lib/settled.mjs'
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const BASE = '/mushaf-preview/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' }
createServer((q, s) => {
  const p = join('dist', new URL(q.url, 'http://x').pathname.slice(BASE.length) || 'index.html')
  if (!existsSync(p)) return s.writeHead(404).end()
  s.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p))
}).listen(4173)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch()
const ctx = await browser.newContext({ storageState: settled, viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await cdp.send('Profiler.enable')
await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
async function profile(name, act, ms = 2500) {
  await cdp.send('Profiler.start')
  await act()
  await wait(ms)
  const { profile: p } = await cdp.send('Profiler.stop')
  const node = new Map(p.nodes.map((n) => [n.id, n]))
  const parent = new Map(p.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])))
  const own = new Map()
  const all = new Map()
  p.samples.forEach((id, i) => {
    const d = (p.timeDeltas[i] ?? 0) / 1000
    const label = (n) => `${n.callFrame.functionName || '(no name)'}${n.callFrame.url ? ` ${n.callFrame.url.split('/').pop().replace(/-[\w-]{8}\.js.*/, '')}:${n.callFrame.lineNumber}` : ''}`
    const l = label(node.get(id))
    own.set(l, (own.get(l) ?? 0) + d)
    const seen = new Set()
    for (let n = id; n !== undefined; n = parent.get(n)) {
      const x = label(node.get(n))
      if (!seen.has(x)) all.set(x, (all.get(x) ?? 0) + d)
      seen.add(x)
    }
  })
  const top = (m, k) => [...m].filter(([l]) => !/^\((idle|root)\)/.test(l)).sort((a, b) => b[1] - a[1]).slice(0, k).map(([l, d]) => `${Math.round(d)} ${l}`)
  const idle = own.get('(idle)') ?? 0
  console.log(`WHY ${name}: busy ${Math.round([...own.values()].reduce((a, b) => a + b, 0) - idle)} ms\n  own:  ${top(own, 9).join('\n        ')}\n  with: ${top(all, 22).join('\n        ')}`)
}
const go = (h) => () => page.evaluate((x) => { location.hash = x }, h)
await profile('opening', () => page.goto(`http://localhost:4173${BASE}#/2`), 6000)
await profile('home at rest', async () => {}, 2500)
for (const again of ['', ' again']) {
  await profile('listen' + again, go('#/2/library/makkah'))
  await profile('mushaf' + again, go('#/2/mushaf/50'))
  await profile('settings' + again, go('#/2/settings'))
  await profile('search' + again, go('#/2/search'))
  await profile('a year' + again, go('#/2/ramadan/makkah/1440'))
  await profile('home' + again, go('#/2'))
}
await browser.close()
process.exit(0)
