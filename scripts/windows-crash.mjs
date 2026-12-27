// Loads mushaf pages one after another in Chrome on Windows and says whether the page dies (windows.yml).
// node scripts/windows-crash.mjs <base url> <port> <crash|alive: what is expected>
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
const [base, port, expected] = process.argv.slice(2)
const dir = mkdtempSync(tmpdir() + '/crash-')
const c = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--window-size=420,900', 'about:blank'], { stdio: 'ignore' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let tab
for (let i = 0; i < 40 && !tab; i++) { await wait(500); tab = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null) }
const ws = new WebSocket(tab.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0, dead = false
const open = new Map()
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Inspector.targetCrashed') dead = true; open.get(d.id)?.(d.result); open.delete(d.id) }
const send = (method, params = {}) => new Promise((r) => { const n = ++id; open.set(n, r); setTimeout(r, 8000); ws.send(JSON.stringify({ id: n, method, params })) })
await send('Inspector.enable'); await send('Page.enable')
let n = 0, drawn = 0
for (; n < 30 && !dead; n++) {
  await send('Page.navigate', { url: `${base}?n=${n}#/2/mushaf/${50 + n}` })
  await wait(3800)
  if (dead) break
  const r = await send('Runtime.evaluate', { expression: `[...document.fonts].filter(f=>/qf4-/.test(f.family)&&f.status==='loaded').length+' '+document.querySelectorAll('.rd-print [data-k]').length` })
  if (n < 2) console.log('load', n, 'fonts and words', r?.result?.value)
  if (parseInt(r?.result?.value)) drawn++
}
console.log(dead ? `CRASHED on load ${n + 1}` : `alive after ${n} loads`, 'pages with their font', drawn)
ws.close(); c.kill()
process.exit((dead ? 'crash' : 'alive') === expected && (dead || drawn > 20) ? 0 : 1)
