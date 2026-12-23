import { afterEach, describe, expect, it, vi } from 'vitest'
import { TAFSIRS, chosenTafsir, loadTafsir, partsOf } from '../src/v2/tafsir'

afterEach(() => vi.unstubAllGlobals())

describe('tafsir', () => {
  it('turns the publisher HTML into plain paragraphs and never lets markup through', () => {
    expect(partsOf('Opening<h2 class="a">The Meaning</h2><p>Al-`Ala&#39; said &amp; <span class="q">( x )</span> y</p><script>1</script><br/>End')).toEqual([
      { head: false, text: 'Opening' },
      { head: true, text: 'The Meaning' },
      { head: false, text: "Al-`Ala' said & ( x ) y" },
      { head: false, text: '1' },
      { head: false, text: 'End' },
    ])
  })
  it('has one for each language of the app and keeps the reader choice', () => {
    for (const l of ['en', 'ar', 'ur', 'fr', 'hi'] as const) expect(chosenTafsir(null, l).lang).toBe(l)
    expect(chosenTafsir('ar-saadi', 'en').id).toBe('ar-saadi')
    expect(TAFSIRS.every((x) => !!x.enc !== !!x.qf)).toBe(true)
  })
  it('says which ayahs a grouped passage covers', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ tafsir: { text: '<p>x</p>', verses: { '112:1': {}, '112:2': {}, '112:4': {} } } })))
    expect(await loadTafsir(chosenTafsir('en-kathir', 'en'), 112, 2)).toEqual({ parts: [{ head: false, text: 'x' }], from: 1, to: 4 })
  })
  it('finds the ayah in a surah from QuranEnc, and does not remember a failure', async () => {
    const x = chosenTafsir('ar-mokhtasar', 'ar')
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }))
    await expect(loadTafsir(x, 1, 2)).rejects.toThrow()
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ result: [{ aya: '1', translation: 'a' }, { aya: '2', translation: 'b' }] })))
    expect((await loadTafsir(x, 1, 2)).parts[0].text).toBe('b')
  })
})
