/**
 * All of the Presidency's list of prayers (worker/src/prayers.mjs), one small file a month for the app (src/v2/salah.ts).
 * Only the list is copied; the recordings play from them.
 *
 *   node scripts/prayers.mjs <folder>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { byMonth, edition, get } from '../worker/src/prayers.mjs'

{
  const out = process.argv[2]
  const list = await edition(get)
  const kept = `${out}/edition.txt`
  if (existsSync(kept) && readFileSync(kept, 'utf8') === list) {
    console.log('nothing new:', list)
    process.exit()
  }
  const { items } = JSON.parse(await get(list))
  const { months, left } = byMonth(items)
  // A list half read must not empty the app.
  if (items.length < 11000 || left > items.length * 0.02) throw new Error(`${left} of ${items.length} prayers could not be read`)
  mkdirSync(out, { recursive: true })
  for (const [m, days] of Object.entries(months)) writeFileSync(`${out}/${m}.json`, JSON.stringify(days))
  writeFileSync(kept, list)
  const dates = Object.values(months).flatMap(Object.keys).sort()
  console.log(`${items.length - left} prayers, ${left} not read, ${dates[0]} to ${dates.at(-1)}, ${Object.keys(months).length} months`)
}
