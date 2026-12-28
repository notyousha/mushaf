import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import known from '../src/ear/ears.json'
import people from '../data/imams.json'
import catalog from '../data/catalog.json'
import sample from './ear-sample.json'
import { DIM, PEOPLE, whose } from '../src/ear/voices'

const raw = readFileSync('public/ear/ears.bin')
const bin = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))

it('has the voices its list names, unaltered', () => {
  expect(createHash('sha256').update(raw).digest('hex')).toBe(known.sha256)
  expect(bin.length).toBe(DIM + DIM * DIM + PEOPLE.length * DIM)
})
it('answers as the measurements did', () => {
  const h = whose(sample.e, bin)
  expect(h.who).toBe(sample.who)
  expect(Math.abs(h.sure - sample.sure)).toBeLessThan(0.002)
})
it('does not name a sound that is nobody', () => {
  // A fingerprint pointing anywhere at all.
  const e = Array.from({ length: DIM }, (_, i) => Math.sin(i * 78.233) * 43758.5453 % 1)
  expect(whose(e, bin).verdict).not.toBe('likely')
})
it('names only people the app can show', () => {
  const ids = new Set([...Object.keys(people), ...(catalog as { reciters: { id: string }[] }).reciters.map((r) => r.id)])
  expect(PEOPLE.filter((p) => !ids.has(p))).toEqual([])
})
