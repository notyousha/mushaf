/**
 * All of the Presidency's list of prayers (worker/src/prayers.mjs), one small file a month for the app (src/v2/salah.ts).
 * Only the list is copied; the recordings play from them.
 *
 *   node scripts/prayers.mjs <folder>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { byMonth, edition, fillIn, get, onChannels } from '../worker/src/prayers.mjs'

{
  const out = process.argv[2]
  const list = await edition(get)
  const kept = `${out}/edition.txt`
  const found = await onChannels()
  console.log(`${found.length} prayers and khutbahs on the channels`)
  const read = (m) => (existsSync(`${out}/${m}.json`) ? JSON.parse(readFileSync(`${out}/${m}.json`, 'utf8')) : {})
  /** Writes the months the channels reach into, with what they have and the list lacks; `all` holds the list's own. */
  const fill = async (all) => {
    for (const m of new Set(found.map((x) => x.date.slice(0, 7)))) {
      const days = await fillIn(all[m] ?? {}, [...Object.values(read(m)).flat().filter((x) => x.id.startsWith('yt-')), ...found].filter((x) => x.date.startsWith(m)))
      if (Object.keys(days).length) writeFileSync(`${out}/${m}.json`, JSON.stringify(days))
      const added = Object.values(days).flat().filter((x) => x.id.startsWith('yt-')).length
      console.log(`${m}: ${added} from the channels`)
    }
  }
  if (existsSync(kept) && readFileSync(kept, 'utf8') === list) {
    console.log('their list is as it was:', list)
    await fill(Object.fromEntries([...new Set(found.map((x) => x.date.slice(0, 7)))].map((m) => [m, read(m)])))
    process.exit()
  }
  const { items } = JSON.parse(await get(list))
  const { months, left } = byMonth(items)
  // A list half read must not empty the app.
  if (items.length < 11000 || left > items.length * 0.02) throw new Error(`${left} of ${items.length} prayers could not be read`)
  mkdirSync(out, { recursive: true })
  // Before the list's own are written: it reads what the last run found.
  await fill(months)
  for (const [m, days] of Object.entries(months)) writeFileSync(`${out}/${m}.json`, JSON.stringify(days))
  writeFileSync(kept, list)
  const dates = Object.values(months).flatMap(Object.keys).sort()
  console.log(`${items.length - left} prayers, ${left} not read, ${dates[0]} to ${dates.at(-1)}, ${Object.keys(months).length} months`)
}
