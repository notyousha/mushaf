// node khutbah-feed/list.test.mjs [a saved speeches_live file]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compact, itemsIn, newestDay } from './src/list.mjs'

const one = (id, extra = {}) => ({ id, title: 'x', date: '١٦ رجب ١٤٤٨ هـ', place: 'المسجد الحرام', kinds: ['الجمعة'], scholars: [{ name: 'فضيلة الشيخ الدكتور أسامة خياط', avatar: '/sheikhs/a.jpg' }], topics: ['t'], audio: [], videoUrl: '/media/v.mp4', durations: [9], ...extra })
const text = JSON.stringify({ source: 's', items: [one('1', { translations: [{ lang: 'ur', url: '/media/u.mp4', duration: 5 }, { lang: 'x"', url: '/media/u.mp4' }, { lang: 'en', url: 'https://elsewhere.example/a.mp4' }] }), one('2')] })
assert.equal(itemsIn(text).length, 2)
assert.equal(itemsIn(text.slice(0, -20)).length, 1, 'an item cut short is left out')
assert.throws(() => itemsIn('<html>'))
const c = compact(itemsIn(text), 'now')
assert.deepEqual(c.items[0], ['1', 'x', '١٦ رجب ١٤٤٨', 0, 0, [0], [0], '', '/media/v.mp4', 9, '', { ur: ['/media/u.mp4', 5] }])
assert.equal(c.sheikhs[0].n, 'أسامة خياط')
assert.equal(newestDay(itemsIn(text)), '2026-12-25')
// The whole list against the file the app carries: every khutbah in it must read the same from here.
if (process.argv[2]) {
  const plain = (d) => new Map(d.items.map((x) => [x[0], JSON.stringify([...x.slice(0, 5), x[5].map((i) => d.sheikhs[i].n), x[6].map((i) => d.topics[i].n), ...x.slice(7, 10)])]))
  const ours = plain(compact(itemsIn(readFileSync(process.argv[2], 'utf8')), 'now'))
  const app = plain(JSON.parse(readFileSync(new URL('../public/khutbah/list.json', import.meta.url), 'utf8')))
  const differ = [...app].filter(([id, row]) => ours.get(id) !== row)
  console.log(`${app.size} in the app, ${ours.size} here, ${differ.length} differ`, differ.slice(0, 2).map(([id, row]) => [row, ours.get(id)]))
  assert.equal(differ.length, 0)
}
console.log('ok')
