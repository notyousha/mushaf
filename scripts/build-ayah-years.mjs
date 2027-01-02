/**
 * Where each ayah is in every Ramadan on record: public/ayah-years/<surah>.json, one small file for each surah, so that
 * one ayah can be heard from every year without loading every year's timings (20 MB).
 *
 *   node scripts/build-ayah-years.mjs
 *
 * { "haram-1414": [start of ayah 1, of ayah 2, ..., end of the last], ... } in hundredths of a second. A negative start
 * is an ayah left out: -1 when that year has no timing for it, else -(start + 2), kept as the end of the one before.
 *
 * Our alignment is good to about half a second for most ayahs and lost in a few, so each length is held against the same
 * ayah in the other years, at that year's own pace: under half or over twice what is expected is not offered.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileOf } from '../src/catalog/otherFile.ts'

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'))
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
const counts = Object.values(read('quran-text.json')).map((x) => x.length)
const years = readdirSync(new URL('../data/', import.meta.url))
  .map((f) => /^timings-((?:haram|nabawi)-\d+)\.json$/.exec(f)?.[1])
  .filter(Boolean)
  .sort()
const doc = read('mosque-years.json')
const PLACE = { haram: 'makkah', nabawi: 'madinah' }
const seconds = (id, surah) => {
  const [route, year] = id.split('-')
  return doc.mosques[PLACE[route]].find((r) => r.year === Number(year))?.secs?.[fileOf(id, surah) - 1] ?? 0
}

const timed = Object.fromEntries(years.map((id) => [id, read(`timings-${id}.json`).surahs]))
const out = new URL('../public/ayah-years/', import.meta.url)
mkdirSync(out, { recursive: true })
let kept = 0
let left = 0
for (let s = 1; s <= 114; s++) {
  const n = counts[s - 1]
  const starts = {}
  for (const id of years) {
    const total = seconds(id, s)
    if (!timed[id][s] || !total) continue
    const at = Array(n + 1).fill(-1)
    for (const [a, w] of timed[id][s]) at[a - 1] = Math.round(w[0] / 10)
    at[n] = Math.round(total * 100)
    starts[id] = at
  }
  const long = (at, i) => (at[i] >= 0 && at[i + 1] > at[i] ? at[i + 1] - at[i] : 0)
  const usual = Array.from({ length: n }, (_, i) => median(Object.values(starts).map((at) => long(at, i)).filter(Boolean)) || 0)
  const result = {}
  for (const [id, at] of Object.entries(starts)) {
    const pace = median(usual.map((u, i) => (u && long(at, i) ? long(at, i) / u : 0)).filter(Boolean)) || 1
    // The last one's end is the file's, silence and all: it may run longer.
    const fits = at.slice(0, n).map((_, i) => {
      const r = long(at, i) / (usual[i] * pace)
      return r > 0.5 && r < (i === n - 1 ? 4 : 2) && long(at, i) >= 50
    })
    // An end is the next one's start: that one stays in the list though it is not offered itself, as a negative number.
    result[id] = at.map((x, i) => (i === n || fits[i] ? x : x < 0 ? -1 : -x - 2))
    kept += fits.filter(Boolean).length
    left += fits.filter((x) => !x).length
  }
  writeFileSync(new URL(`${s}.json`, out), JSON.stringify(result))
}
console.log(`${years.length} years, ${kept} ayahs kept, ${left} left out (${((100 * left) / (kept + left)).toFixed(1)}%)`)
