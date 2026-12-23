import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { createLocator, type Spoken } from '../src/recite/locate'

const ref = JSON.parse(readFileSync('node_modules/@tilawa/core/assets/ref-v3.json', 'utf8')) as { ayahs: Spoken[]; inventory: { vocab: { char: string }[] } }
const tokens = ref.inventory.vocab.slice(1).map((v) => v.char).join('')
const locator = createLocator(ref.ayahs, tokens)
const said = (s: number, a: number, from = 0, to?: number) => {
  const x = ref.ayahs.find((y) => y.s === s && y.a === a)!
  return [...x.p.slice(x.o[from], to === undefined ? undefined : x.o[to])].filter((c) => c !== '|').map((c) => tokens.indexOf(c) + 1)
}
const refuge = [...said(2, 67, 14, 15), ...said(16, 98, 4)]
const basmala = said(1, 1)

it('takes no place from the Isti’adha or the Basmala, whole or half said', () => {
  for (let n = 1; n <= refuge.length; n++) expect(locator.find(refuge.slice(0, n)), `refuge ${n}`).toBeNull()
  // The microphone, or the last word heard, may have cut its beginning off.
  for (let from = 1; from < refuge.length; from++) for (let n = from + 1; n <= refuge.length; n++) expect(locator.find(refuge.slice(from, n)), `refuge ${from}-${n}`).toBeNull()
  for (let n = 1; n <= basmala.length; n++) expect(locator.find([...refuge, ...basmala.slice(0, n)]), `basmala ${n}`).toBeNull()
})

it('finds what is recited after them', () => {
  expect(locator.find([...refuge, ...basmala, ...said(67, 1)])).toMatchObject({ s: 67, a: 1 })
  expect(locator.find(said(18, 10))).toMatchObject({ s: 18, a: 10 })
})
