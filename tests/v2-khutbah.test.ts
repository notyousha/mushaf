import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { dateOf, isDua, loadText, readList, searcher, titleOf, tonguesOf, withNewest, type Text } from '../src/v2/khutbah'

const read = (n: string) => JSON.parse(readFileSync(`public/khutbah/${n}.json`, 'utf8'))
const all = readList(read('list'))
const find = searcher(all)
const hits = (q: string) => all.items.filter(find(q))

// Beside a quotation, and looked at one by one: the speaker's own words that happen to be the ayah's neighbours too (ID/paragraph/word).
const OWN =
  '132317/31/35 132318/24/47 26006/13/31 136434/8/61 136434/12/59 136434/6/87 136432/12/31 136468/7/88 23841/13/21 23841/13/22 24363/4/196 24363/4/200 22940/13/26 1819/6/123 22945/15/65 23592/24/10 23592/38/21 23592/40/7 23593/22/4 23594/4/15 23596/3/5 23846/24/26 24368/4/118 24435/2/13 24435/22/102 132375/1/32 132397/6/22 138229/2/22'

describe('khutbah', () => {
  it('is named in the language of the menus, and never in both', () => {
    const all = readList(JSON.parse(readFileSync('public/khutbah/list.json', 'utf8')))
    for (const k of all.items) {
      expect(titleOf(k, all, false)).not.toMatch(/[\u0621-\u064a]/)
      expect(titleOf(k, all, false)).toMatch(/\w/)
      expect(titleOf(k, all, true)).toMatch(/[\u0621-\u064a]/)
    }
  })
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

  it('has the words our server finished later, and keeps its own where it has them', async () => {
    const packed = all.items.find((k) => k.en)!
    const bare = all.items.find((k) => !k.en)!
    const now = withNewest(all, { sheikhs: [], topics: [], items: [], texts: { [bare.id]: 'Later words', [packed.id]: 'Not this' } })
    const of = (id: string) => now.items.find((k) => k.id === id)!
    expect(of(bare.id)).toMatchObject({ en: 'Later words', far: true })
    expect(of(packed.id)).toBe(packed)
    expect(now.items.length).toBe(all.items.length)
    const asked: string[] = []
    vi.stubGlobal('fetch', (u: string) => (asked.push(u), Promise.resolve({ ok: true, json: () => ({ p: [] }) })))
    await loadText(of(bare.id))
    await loadText(packed)
    vi.unstubAllGlobals()
    expect(asked[0]).toMatch(new RegExp(`^https://mauiza-khutbah\\..+/text/${bare.id}\\.json$`))
    expect(asked[1]).toMatch(new RegExp(`^/.*khutbah/${packed.id}\\.json$`))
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
      expect(d.p.flatMap((p) => p.t).at(-1)).toBeTypeOf('number')
      for (const p of d.p) {
        expect(p.s[0][0]).toBe(0)
        if (!p.t.length) continue
        expect(p.t.length).toBe(p.w.length)
        // A word he does not say has no time, but the last one has: a tap on the others plays from the next one said.
        for (const x of p.t) if (x !== null) (expect(x).toBeGreaterThan(last), (last = x))
        for (const w of p.w) expect(w[3] ? w[0] === '' && /^\d+:\d+:\d+$/.test(w[3]) : !!w[0]).toBe(true)
        for (const s of p.s) expect(s[1] && s[2]).toBeTruthy()
      }
      expect(last).toBeLessThan(k.secs + 5)
    }
  })
  it('leaves no word of an ayah as the speaker\'s own beside its quotation', () => {
    const own = new Set(OWN.split(' '))
    const quran = JSON.parse(readFileSync('data/quran-text.json', 'utf8')) as Record<string, string[]>
    // Bare letters without the long vowels, which the two spellings write differently.
    const bare = (w: string) => w.replace(/[^\u0621-\u064a\u0671]/g, '').replace(/[ءأآإٱاىيئوؤ\u0640]/g, '').replace(/ة/g, 'ت')
    const words = (s: number, a: number) => quran[s]?.[a - 1]?.split(' ').filter((w) => /[\u0621-\u064a]/.test(w)) ?? []
    const beside = (key: string, step: 1 | -1) => {
      const [s, a, w] = key.split(':').map(Number)
      const here = words(s, a)
      return here[w - 1 + step] ?? (step === 1 ? words(s, a + 1)[0] : words(s, a - 1).at(-1)) ?? ''
    }
    const left: string[] = []
    for (const k of all.items.filter((x) => x.en))
      (read(k.id) as Text).p.forEach((p, n) =>
        p.w.forEach((w, i) => {
          if (!w[3]) return
          for (const step of [1, -1] as const) {
            const next = p.w[i + step]
            if (!next || next[3]) continue
            const said = bare(next[0])
            if ((said.length > 1 || next[0].length > 4) && said && said === bare(beside(w[3], step)) && !own.has(`${k.id}/${n}/${i + step}`)) left.push(`${k.id}/${n}/${i + step} ${next[0]}`)
          }
        }),
      )
    expect(left.join('\n')).toBe('')
  })
  it('never drops the word that makes it the testimony', () => {
    // The Presidency's typing loses «إلا» now and then, which turns the meaning round.
    for (const k of all.items.filter((x) => x.en))
      for (const p of (read(k.id) as Text).p) {
        const said = p.w.map((w) => w[0].replace(/[^\u0621-\u064a]/g, '')).join(' ')
        expect(said, k.id).not.toMatch(/(^| )[^ ]*لا إله الله/)
      }
  })
})
