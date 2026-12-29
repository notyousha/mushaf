/**
 * Quran text integrity (brief section 3). Two guards:
 *
 * 1. Every file that carries Quranic text or a translation is pinned by a
 *    SHA-256 of its parsed content. Any change to a single character fails
 *    here. Updating a pin is a deliberate act: re-verify the text against its
 *    source first, then record why in docs/rebuild/DECISIONS.md.
 * 2. The displayed text (quran.com text_uthmani, in mushaf-layout.json) is
 *    cross-checked ayah by ayah against Tanzil Uthmani (quran-text.json) on
 *    the letter skeleton, which ignores marks, tatweel and spacing. The two
 *    encodings agree on 6,232 of 6,236 ayahs; the 4 others are known alef
 *    spelling variants between the two sources and are listed exactly.
 *
 * Nothing in the app may generate, complete or correct Quranic text.
 */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(p, 'utf8')
const canonicalHash = (text: string) => createHash('sha256').update(JSON.stringify(JSON.parse(text))).digest('hex')

const PINS: Record<string, string> = {
  'data/mushaf-layout.json': '04bd35287fe9694d0cd4abd07f35784bd23e706c4bcdabfcc72f8bc5d23d46c7',
  'data/quran-text.json': 'd06023762ecc17446af7e11639dd3aa2624c0a731e91d525477946c85c03ff4d',
  'data/layout-qpc-v2-1421.json': '506450d0653017c8ef6c538340477174263528fb3eaf1a73cbb72ae4cb2ecc10',
  'data/forks.json': '9720aff608f374e6a61fb3370a896de982e26a27d028b2967ba67db54ee55254',
  'data/readings/bazzi.json': '9de527c8987e8de3df7fc169aefce5ddccbac8dd2f30ebfd4c837277413fa729',
  'data/readings/duri.json': 'd977ccae2a81831d7fdc347a0e2abad9720b2ecf2ccaa5c5caf8f5a5612fa1bf',
  'data/readings/qalun.json': '890d3c744c545b814ec52f2d717ead2464268c57e7c8064416bb0ecd96cecafb',
  'data/readings/shubah.json': 'c6dc2f0aa7ef891c01c5e650d17a2c7094a3fe2c046b14d6dbbf023f9aa0ae65',
  'data/readings/susi.json': 'a0d5929a7116b9e8cfcb01661787e756ff8018dbb1dad78a40c5c708fa796a7e',
  'data/readings/warsh.json': '7995e55578e3f3e215613e582c87fb4e8c08bc17fe942596591cefa3ce5fae77',
  'public/trans/ar-muyassar.json': '0488fc9cbd86e0f01be7e858e703179d95df11b1cd5b63c5c5d413779562a722',
  'public/trans/en-sahih.json': '6354cb786ef698c228f5c660fcde03a4b2ef98a56c937a193f3dde58e00974fb',
  'public/trans/fr-hamidullah.json': '998d80c8882531355a71cea3110540fb8c9f839d159dd7719f3c8b02bcd93e6e',
  'public/trans/hi-hindi.json': 'eada0d4c345c74195c37c1d38f78d3fd622404e58a146550caf24cfd8a24b80b',
  'public/trans/ur-jalandhry.json': '24c2470a72801bef07ab01bc99f0ee32a167384fab3b9c8815c81ea74f556350',
}

// Known alef spelling differences between quran.com and Tanzil (verified 9 Dec 2026).
const KNOWN_VARIANTS = ['11:13', '12:39', '12:41', '80:25']

const TATWEEL = '\u0640'
function skeleton(t: string): string {
  t = t.replace(/^\uFEFF/, '').split(TATWEEL + '\u0654').join('\u0621').split('\u0671').join('\u0627')
  return [...t.normalize('NFC')]
    .filter((c) => c !== TATWEEL && !/\p{Mn}|\p{Me}|\p{Cf}/u.test(c))
    .join('')
    .replace(/[^\u0621-\u064A]/g, '')
}

describe('Quran text integrity', () => {
  it('pins every Quran and translation file byte for byte', () => {
    for (const [file, hash] of Object.entries(PINS)) expect(canonicalHash(read(file)), file).toBe(hash)
  })

  it('pins every translation that ships', () => {
    const shipped = readdirSync('public/trans').filter((f) => f.endsWith('.json')).map((f) => 'public/trans/' + f)
    for (const f of shipped) expect(Object.keys(PINS), `${f} has no pin`).toContain(f)
  })

  it('fails when a single character changes', () => {
    const text = read('data/quran-text.json')
    const i = text.indexOf('\u0644') // first lam
    const altered = text.slice(0, i) + '\u0646' + text.slice(i + 1)
    expect(canonicalHash(altered)).not.toBe(PINS['data/quran-text.json'])
  })

  it('matches Tanzil on every ayah except the known spelling variants', () => {
    type Line = { w: [string, string?][] }
    const layout = JSON.parse(read('data/mushaf-layout.json')) as { pages: Line[][] }
    const tanzil = JSON.parse(read('data/quran-text.json')) as Record<string, string[]>
    const shown = new Map<string, string[]>()
    for (const page of layout.pages)
      for (const line of page)
        for (const [text, key] of line.w) {
          if (!key) continue
          const ayah = key.split(':').slice(0, 2).join(':')
          if (!shown.has(ayah)) shown.set(ayah, [])
          shown.get(ayah)!.push(text)
        }
    const basmala = skeleton(tanzil['1'][0])
    const differ: string[] = []
    let count = 0
    for (const [s, ayahs] of Object.entries(tanzil))
      ayahs.forEach((t, i) => {
        count++
        const key = `${s}:${i + 1}`
        let want = skeleton(t)
        // Tanzil prefixes the basmala to the first ayah of each surah; the Mushaf sets it on its own line.
        if (i === 0 && s !== '1' && want.startsWith(basmala)) want = want.slice(basmala.length)
        if (skeleton((shown.get(key) ?? []).join(' ')) !== want) differ.push(key)
      })
    expect(count).toBe(6236)
    expect(shown.size).toBe(6236)
    expect(differ).toEqual(KNOWN_VARIANTS)
  })
})
