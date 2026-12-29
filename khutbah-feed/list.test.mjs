// node khutbah-feed/list.test.mjs [a saved speeches_live file]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compact, itemsIn, newestDay } from './src/list.mjs'

const one = (id, extra = {}) => ({ id, title: 'x', date: '١٦ رجب ١٤٤٨ هـ', place: 'المسجد الحرام', kinds: ['الجمعة'], scholars: [{ name: 'a', avatar: '/sheikhs/a.jpg' }], topics: ['t'], audio: [], videoUrl: '/media/v.mp4', durations: [9], ...extra })
const text = JSON.stringify({ source: 's', items: [one('1', { translations: [{ lang: 'ur', url: '/media/u.mp4', duration: 5 }, { lang: 'x"', url: '/media/u.mp4' }, { lang: 'en', url: 'https://elsewhere.example/a.mp4' }] }), one('2')] })
assert.equal(itemsIn(text).length, 2)
assert.equal(itemsIn(text.slice(0, -20)).length, 1, 'an item cut short is left out')
assert.throws(() => itemsIn('<html>'))
const c = compact(itemsIn(text), 'now')
assert.deepEqual(c.items[0], ['1', 'x', '١٦ رجب ١٤٤٨ هـ', 0, 'الجمعة', [0], [0], '', '/media/v.mp4', 9, { ur: ['/media/u.mp4', 5] }, 0])
assert.equal(newestDay(itemsIn(text)), '2026-12-25')
if (process.argv[2]) {
  const all = compact(itemsIn(readFileSync(process.argv[2], 'utf8')), 'now')
  const n = (f) => all.items.filter(f).length
  console.log({ all: all.items.length, sound: n((x) => x[7]), video: n((x) => x[8]), urdu: n((x) => x[10].ur), text: n((x) => x[11]), topics: all.topics.length, sheikhs: all.sheikhs.length, bytes: JSON.stringify(all).length })
}
console.log('ok')
