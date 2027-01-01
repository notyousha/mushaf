// Puts the web app inside the iPhone app (ios/Web): what a first opening without internet shows (ios/Sources/AlMauiza/OwnCopy.swift).
// Run after: BASE_PATH=mauiza-app://web/ VITE_IN_APP=1 npx vite build
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

const from = process.argv[2] ?? 'dist'
const to = 'ios/Web'
// As the service worker keeps for offline (vite.config.ts): the pages' words, the pictures at the root, the code. Not the other
// readings, the timings, the archive's pictures or the voice model, which are fetched when used.
const not = /(^|\/)(layout|timings|forks|warsh|qalun|duri|susi|shubah|bazzi)-[^/]*\.js$|^(recite|khutbah|seek|ayah-years|duri|shots)\/|^sw\.js$|workbox|\.map$/
const yes = /\.(js|css|html|png|svg|woff2)$|^[^/]+\.(webp|jpg|json|webmanifest|bin)$|^haramain\/imams\/[^/]+\.webp$/
const all = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(d, e.name)) : [relative(from, join(d, e.name)).replaceAll('\\', '/')]))

const files = all(from).filter((f) => yes.test(f) && !not.test(f))
rmSync(to, { recursive: true, force: true })
for (const f of files) {
  mkdirSync(dirname(join(to, f)), { recursive: true })
  cpSync(join(from, f), join(to, f))
}
const html = readFileSync(join(from, 'index.html'), 'utf8')
const csp = /(http-equiv="Content-Security-Policy"\s+content=")([^"]+)"/
if (!csp.test(html) || !html.includes('mauiza-app://web/assets/')) throw new Error('not the page this expects')
// The page's own files come from the app, so its rule names the app wherever it named the site.
writeFileSync(join(to, 'index.html'), html.replace(csp, (_, a, rule) => `${a}${rule.replaceAll("'self'", "'self' mauiza-app:")}"`))
const mb = files.reduce((n, f) => n + statSync(join(to, f)).size, 0) / 1e6
console.log(`${files.length} files, ${mb.toFixed(1)} MB in ${to}`)
if (mb > 40) throw new Error('far more than it should hold')
