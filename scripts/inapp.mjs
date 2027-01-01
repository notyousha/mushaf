// Puts the built web app inside the iPhone app (ios/Web): what a first opening without internet shows (ios/Sources/AlMauiza/OwnCopy.swift).
// Run after an ordinary build for the live site: npx vite build
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

const from = process.argv[2] ?? 'dist'
const to = 'ios/Web'
// As the service worker keeps for offline (vite.config.ts): the pages' words, the pictures at the root, the code. Not the other
// readings, the timings, the archive's pictures or the voice model, which are fetched when used.
const not = /(^|\/)(layout|timings|forks|warsh|qalun|duri|susi|shubah|bazzi)-[^/]*\.js$|^(recite|khutbah|seek|ayah-years|duri|shots)\/|^sw\.js$|workbox|\.map$/
const yes = /\.(js|css|html|png|svg|woff2)$|^[^/]+\.(webp|jpg|json|webmanifest|bin)$|^haramain\/imams\/[^/]+\.webp$/
const all = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(d, e.name)) : [relative(from, join(d, e.name)).replaceAll('\\', '/')]))

if (!readFileSync(join(from, 'index.html'), 'utf8').includes('"/mushaf/assets/')) throw new Error('not a build for the live site')
const files = all(from).filter((f) => yes.test(f) && !not.test(f))
for (const e of existsSync(to) ? readdirSync(to) : []) if (e !== 'README.txt') rmSync(join(to, e), { recursive: true })
for (const f of files) {
  mkdirSync(dirname(join(to, f)), { recursive: true })
  cpSync(join(from, f), join(to, f))
}
const mb = files.reduce((n, f) => n + statSync(join(to, f)).size, 0) / 1e6
console.log(`${files.length} files, ${mb.toFixed(1)} MB in ${to}`)
if (mb > 40) throw new Error('far more than it should hold')
