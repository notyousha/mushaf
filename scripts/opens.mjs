// The built app opens in every language of its menus: a fault in the words stops the whole app, and no other check of a
// branch opens it. After `npm run build` with BASE_PATH=/mushaf-preview/: node scripts/opens.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const port = 5177, root = `http://localhost:${port}/mushaf-preview/`
const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { env: { ...process.env, BASE_PATH: '/mushaf-preview/' }, stdio: 'ignore', detached: true })
for (let i = 0; i < 40; i++) {
  if (await fetch(root).then((r) => r.ok, () => false)) break
  await new Promise((r) => setTimeout(r, 500))
}
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ROUTES = ['#/2', '#/2/library/makkah', '#/2/ramadan/makkah/1447', '#/2/salah', '#/2/khutbah', '#/2/me', '#/2/settings', '#/2/mushaf/106']
const all = await Promise.all(['en', 'ar', 'ur'].map(async (lang) => {
  const store = { 'v2-welcome': '1', 'v2-lang': lang }
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, storageState: { cookies: [], origins: [{ origin: `http://localhost:${port}`, localStorage: Object.entries(store).map(([k, value]) => ({ name: `mushaf-preview:${k}`, value })) }] } })
  const page = await ctx.newPage()
  const wrong = []
  page.on('pageerror', (e) => wrong.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && /crashed|TypeError|ReferenceError/.test(m.text()) && wrong.push(m.text().slice(0, 200)))
  await page.goto(root)
  for (const at of ROUTES) {
    await page.evaluate((h) => (location.hash = h), at)
    await page.waitForTimeout(3500)
    const seen = await page.evaluate(() => ({ crash: document.querySelector('.crash')?.textContent, main: document.querySelector('main')?.innerText.length ?? 0, lang: document.documentElement.dataset.v2Lang }))
    if (seen.crash) wrong.push(`${at}: ${seen.crash.slice(0, 160)}`)
    else if (!seen.main) wrong.push(`${at}: nothing on the screen`)
    if (seen.lang !== lang) wrong.push(`${at}: opened in ${seen.lang}`)
  }
  await ctx.close()
  console.log(wrong.length ? 'FAIL' : 'ok  ', lang, [...new Set(wrong)].join('\n      '))
  return !wrong.length
}))
await browser.close()
process.kill(-server.pid)
process.exit(all.every(Boolean) ? 0 : 1)
