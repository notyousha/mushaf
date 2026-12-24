// Every phone's findings as one list: the same fault on twenty phones is one line, the most widespread first.
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const all = {}
for (const d of readdirSync(process.argv[2])) if (!existsSync(`${process.argv[2]}/${d}/report.json`)) console.log(`- BLOCKER ${d} left no report: its devices were not tested`)
else Object.assign(all, JSON.parse(readFileSync(`${process.argv[2]}/${d}/report.json`, 'utf8')))
const seen = new Map()
const add = (grave, what, page, who) => {
  const x = seen.get(what) ?? { grave, pages: new Set(), who: new Set() }
  x.pages.add(page)
  x.who.add(who)
  seen.set(what, x)
}
for (const [who, r] of Object.entries(all)) {
  for (const [page, x] of Object.entries(r.pages)) {
    if (x.failed) {
      add(true, `did not load: ${x.failed}`, page, who)
      continue
    }
    if (x.sideways > 1) add(true, 'the page scrolls sideways', page, who)
    for (const o of x.overflow) add(false, `runs off the screen: ${o.what}`, page, who)
    for (const s of x.small) add(false, `tap target ${s.px} px: ${s.what}`, page, who)
    for (const c of x.cut) add(false, `text cut off: ${c.what}`, page, who)
    for (const s of x.english ?? []) add(false, `left in English: ${s}`, page, who)
    for (const a of x.axe) if (a.impact === 'critical' || a.impact === 'serious') add(false, `accessibility, ${a.id}: ${a.help} ${(a.on ?? []).join(' | ')}`, page, who)
    for (const e of x.errors) add(false, `console: ${e}`, page, who)
  }
  if (!(r.flow?.hid && r.flow?.back)) add(true, `tap to hide the bars: ${r.flow?.failed ?? 'did not hide and come back'}`, 'mushaf-604', who)
}
const rows = [...seen].sort((a, b) => b[1].grave - a[1].grave || b[1].who.size - a[1].who.size)
const few = (s) => [...s].slice(0, 4).join(', ') + (s.size > 4 ? ` +${s.size - 4}` : '')
console.log(`# Testers: ${Object.keys(all).length} devices, ${rows.filter((r) => r[1].grave).length} blockers, ${rows.length} different faults\n`)
for (const [what, x] of rows) console.log(`- ${x.grave ? 'BLOCKER ' : ''}${what} [${few(x.pages)}] on ${few(x.who)}`)
