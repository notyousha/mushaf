import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dateOf, isDua, readList, searcher, tonguesOf, withNewest, type Text } from '../src/v2/khutbah'

const read = (n: string) => JSON.parse(readFileSync(`public/khutbah/${n}.json`, 'utf8'))
const all = readList(read('list'))
const find = searcher(all)
const hits = (q: string) => all.items.filter(find(q))

describe('khutbah', () => {
  it('holds every khutbah of the Presidency, each with something to play', () => {
    expect(all.items.length).toBeGreaterThanOrEqual(3138)
    expect(new Set(all.items.map((k) => k.id)).size).toBe(all.items.length)
    for (const k of all.items) expect(k.sound || k.video).toMatch(/^\/media\//)
    for (const x of [...all.sheikhs, ...all.topics]) expect(x.e, x.n).not.toBe('')
  })
  it('finds by sheikh, topic, title, mosque and year, in English and Arabic', () => {
    expect(hits('sudais').length).toBe(all.items.filter((k) => k.who.some((i) => all.sheikhs[i].e.includes('Sudais'))).length)
    expect(hits('السديس').length).toBeGreaterThanOrEqual(hits('sudais').length)
    expect(hits('patience').filter((k) => !/ص[\u064b-\u0652]*ب[\u064b-\u0652]*ر/.test(k.title)).map((k) => k.title)).toEqual([])
    expect(hits('patience').length).toBeGreaterThan(5)
    expect(hits('الصبر').length).toBeGreaterThan(5)
    expect(hits('hajj madinah').every((k) => k.place === 1)).toBe(true)
    expect(hits('ramadan 1445').every((k) => k.date.includes('١٤٤٥'))).toBe(true)
    expect(hits('ramadan 1445').length).toBeGreaterThan(0)
    expect(hits('joy in obedience').map((k) => k.id)).toEqual(['136468'])
    expect(hits('zzzz')).toEqual([])
    expect(hits(' ').length).toBe(all.items.length)
  })
  it('puts a new khutbah on top, its sheikh joined by name, and takes nothing that is not from their site', () => {
    const old = all.items[0]
    const row = (id: string, video: string) => [id, 'جديدة', '٢٣ رجب ١٤٤٨', 0, 0, [0], [], '', video, 900, ''] as never
    const now = withNewest(all, { sheikhs: [{ n: all.sheikhs[3].n, e: '' }], topics: [], items: [row('999999', '/media/x.mp4'), row(old.id, '/media/x.mp4'), row('999998', 'https://elsewhere/x.mp4')] })
    expect(now.items.length).toBe(all.items.length + 1)
    expect(now.items[0]).toMatchObject({ id: '999999', who: [3] })
    const same = withNewest(all, { sheikhs: [], topics: [], items: [], sounds: { [`${old.id}-ur`]: 266.6, [`${old.id}-tr`]: 9, '../x-ur': 1, '5-ur': -1 } })
    expect(same.items).toBe(all.items)
    expect(tonguesOf(same, old)).toEqual(['ur'])
    expect(Object.keys(same.sounds).length).toBe(2)
  })
  it('keeps the duas of Witr and the khatm apart from the khutbahs', () => {
    const duas = all.items.filter(isDua)
    expect(duas.length).toBeGreaterThanOrEqual(266)
    expect(duas.every((k) => /دعاء/.test(k.title))).toBe(true)
    expect(all.items.filter((k) => !isDua(k)).some((k) => /^دعاء (القنوت|ختم القرآن)$/.test(k.title))).toBe(false)
    expect(duas.filter((k) => k.kind === 5).length).toBeGreaterThanOrEqual(29)
  })
  it('says the date in either language', () => {
    expect(dateOf('١٦ رجب ١٤٤٨', false)).toBe('16 Rajab 1448')
    expect(dateOf('١٦ رجب ١٤٤٨', true)).toBe('١٦ رجب ١٤٤٨')
    const odd = all.items.filter((k) => /[\u0600-\u06ff]/.test(dateOf(k.date, false)))
    expect(odd.map((k) => k.date)).toEqual([])
  })
  it('gives every word a time in order and a meaning, and holds no word of the Quran itself', () => {
    const texts = all.items.filter((k) => k.en)
    expect(texts.length).toBeGreaterThanOrEqual(2)
    for (const k of texts) {
      const d = read(k.id) as Text
      let last = -1
      for (const p of d.p) {
        expect(p.s[0][0]).toBe(0)
        if (!p.t.length) continue
        expect(p.t.length).toBe(p.w.length)
        for (const x of p.t) (expect(x).toBeGreaterThan(last), (last = x))
        for (const w of p.w) expect(w[3] ? w[0] === '' && /^\d+:\d+:\d+$/.test(w[3]) : !!w[0]).toBe(true)
        for (const s of p.s) expect(s[1] && s[2]).toBeTruthy()
      }
      expect(last).toBeLessThan(k.secs + 5)
    }
  })
})
