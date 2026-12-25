import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { follow } from '../src/v2/onlineEar'

// The surah as the app itself holds it, never typed out here.
const layout = JSON.parse(readFileSync('data/mushaf-layout.json', 'utf8'))
const words: string[] = layout.pages[603].flatMap((l: { w: [string, string?][] }) => l.w).filter((w: [string, string?]) => w[1]?.startsWith('112:')).map((w: [string, string?]) => w[0])
const said = (a = 0, b = 99) => words.slice(a, b).map((w) => w.normalize('NFD').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '').replace(/\u0671/g, '\u0627')).join(' ')

it('lights every word of a whole recitation, in order', () => {
  expect(words).toHaveLength(15)
  expect(follow(said(), words)).toEqual([...Array(15).keys()])
})
it('grows with the recitation and does not run ahead', () => {
  for (let n = 1; n <= 15; n++) expect(follow(said(0, n), words)).toEqual([...Array(n).keys()])
})
it('goes on from its place when the listener starts a new text', () => expect(follow(said(6), words, 6)).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14]))
it('leaves a missed word unlit', () => expect(follow(`${said(0, 4)} ${said(5)}`, words)).not.toContain(4))
it('lights nothing for the basmala or for other words', () => {
  const basmala = layout.pages[0].flatMap((l: { w: [string, string?][] }) => l.w).filter((w: [string, string?]) => w[1]?.startsWith('1:1:')).map((w: [string, string?]) => w[0].normalize('NFD').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '').replace(/\u0671/g, '\u0627')).join(' ')
  expect(follow(basmala, words)).toEqual([])
  expect(follow('hello مرحبا', words)).toEqual([])
})
