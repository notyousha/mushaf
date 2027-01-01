import { expect, it } from 'vitest'
import { budOf, between, roseOf, swing } from '../src/v2/rose'
import { buildPeople, inOrder } from '../src/v2/people'
import { getReciters } from '../src/catalog/load'
import list from '../public/khutbah/list.json'
import { faceOf } from '../src/v2/screens/Khutbah'

it('opens from a bud into the same flower, and comes to rest after an ayah', () => {
  const rose = roseOf(Array(30).fill(1))
  expect(budOf(rose).petals).toHaveLength(30)
  expect(between(budOf(rose), rose, 1)).toBe(rose)
  expect(swing(0, 2)).toBe(0)
  expect(swing(0.2, 0)).toBeGreaterThan(0)
  expect(swing(3, 0)).toBe(0)
})

it('puts the reciters of the mosque asked for first, and loses nobody in any order', () => {
  const people = buildPeople(getReciters()).filter((p) => p.studio.length)
  const all = people.map((p) => p.id).sort()
  for (const order of ['name', 'makkah', 'madinah', 'recent', 'most'] as const)
    expect(inOrder(people, order, []).flatMap((g) => g.people.map((p) => p.id)).sort(), order).toEqual(all)
  const makkah = inOrder(people, 'makkah', [])
  expect(makkah.map((g) => g.title)).toEqual(['Makkah', 'Madinah', 'Other reciters'])
  expect(makkah[0].people.map((p) => p.id)).toContain('sudais')
  expect(inOrder(people, 'madinah', [])[0].people.map((p) => p.id)).toContain('budair')
  const last = people[people.length - 1]
  expect(inOrder(people, 'recent', [last.studio[0].id])[0].people[0]).toBe(last)
})

it('shows every khutbah sheikh with the portrait in the app', () => {
  for (const s of list.sheikhs) expect(faceOf(s, true), s.e).toMatch(/haramain\/imams\//)
})
