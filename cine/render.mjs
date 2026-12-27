// node cine/render.mjs still W H t,t,t  |  node cine/render.mjs part W H FPS FROM TO (frames) : pictures into out/
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const [mode, w, h, ...r] = process.argv.slice(2), TY = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2' }
fs.mkdirSync('out', { recursive: true })
const srv = http.createServer((q, s) => { const f = path.join('cine', q.url.split('?')[0]); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); s.end(b) }) }).listen(0)
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: w / 2, height: h / 2 }, deviceScaleFactor: 2 })).newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('PAGE', String(e.stack).slice(0, 900)))
await p.goto(`http://127.0.0.1:${srv.address().port}/film.html`); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 120000 })
const T0 = Date.now(), snap = async (t, f) => { await p.evaluate((t) => seek(t), t); await p.screenshot(f.endsWith('jpg') ? { path: f, type: 'jpeg', quality: 90 } : { path: f }) }
let n = 0
if (mode === 'cover') { // the reel's cover: one still of Makkah, the words clear of the Kaaba and inside the grid's 3:4 middle
  await p.evaluate((t) => { seek(t); document.getElementById('t').style.display = 'none'; document.getElementById('sh').style.opacity = .55
    const d = document.createElement('div'); d.id = 'cov'; d.innerHTML = `<style>#cov{position:absolute;inset:0;--u:calc(100vw/1080);text-align:center;color:#fff7e2;font-family:Fig;font-weight:600}#cov>div{position:absolute;left:0;right:0}
      #cov .g{background:linear-gradient(180deg,#ffe9b4,#e2b45c 55%,#b67f2c);-webkit-background-clip:text;background-clip:text;color:transparent}</style>
      <div style="top:13.6%;font-size:calc(92*var(--u));line-height:1.1;letter-spacing:-.01em">The Qur’an Comes Alive</div>
      <div class="ar g" style="top:18.9%;font-size:calc(84*var(--u));line-height:1.45;font-family:Cai">للقرآن حياة</div>
      <div style="top:71.5%;font-size:calc(128*var(--u));line-height:1.15;font-family:DM;font-weight:400"><span class="g">Al Mau’iza</span></div>
      <div class="g" style="top:78.6%;font-size:calc(80*var(--u));line-height:1.4;font-family:Cai;direction:rtl">الْمَوْعِظَة</div>
      <div style="top:84%;font-size:calc(46*var(--u))">Coming early 2027 &nbsp;·&nbsp; <span style="font-family:Cai;color:#f0cf8e" dir="rtl">قريبًا أوائل ٢٠٢٧</span></div>`
    document.getElementById('t').parentNode.appendChild(d) }, +r[0]); await p.waitForTimeout(600); await p.screenshot({ path: 'out/cover.png' }); n = 1 }
else if (mode === 'still') for (const t of r[0].split(',')) { await snap(+t, `out/${(+t).toFixed(2).padStart(6, '0')}.jpg`); n++ }
else { const [fps, a, z] = r.map(Number); for (let i = a; i < z; i++) { await snap(i / fps, `out/${String(i).padStart(5, '0')}.png`); n++ } }
console.log(n, 'pictures', ((Date.now() - T0) / n / 1000).toFixed(2), 's each'); await b.close(); srv.close()
