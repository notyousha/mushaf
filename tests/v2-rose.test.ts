import { expect, it } from 'vitest'
import { between, lengthsOf, petalAt, roseOf } from '../src/v2/rose'

const LENGTHS = [3, 7, 8, 30, 129, 286]

it('gives every ayah one petal, and every ring goes all the way round', () => {
  for (const n of LENGTHS) {
    const { petals, rings } = roseOf(Array.from({ length: n }, (_, i) => 1000 + ((i * 7919) % 9000)))
    expect(petals).toHaveLength(n)
    for (let k = 0; k < rings; k++) {
      const ring = petals.filter((q) => q.ring === k)
      expect(ring.length, `${n} ayahs, ring ${k}`).toBeGreaterThan(0)
      expect(ring[0].a0).toBe(0)
      expect(ring[ring.length - 1].a1).toBeCloseTo(Math.PI * 2, 9)
    }
  }
})

it('finds the ayah under a finger', () => {
  const rose = roseOf(Array.from({ length: 30 }, (_, i) => 2000 + i * 100))
  rose.petals.forEach((q, i) => {
    const a = -Math.PI / 2 - (q.a0 + q.a1) / 2
    expect(petalAt(rose, Math.cos(a) * (q.r + 2), Math.sin(a) * (q.r + 2))).toBe(i)
  })
  expect(petalAt(rose, 0, 0)).toBe(-1)
  expect(petalAt(rose, 200, 0)).toBe(-1)
})

it('takes the lengths from the recording, the last from the end of the file, and the rest from their words', () => {
  const texts = ['a b', 'a b c', 'a']
  expect(lengthsOf(texts, [[1, [0, 900]], [2, [2000]], [3, [5000]]], 6.5)).toEqual([2000, 3000, 1500])
  // The file's length is not known yet; then an ayah that was never timed.
  expect(lengthsOf(texts, [[1, [0]], [2, [2000]], [3, [5000]]], 0)).toEqual([2000, 3000, 1000])
  expect(lengthsOf(texts, null, 60)).toEqual([2, 3, 1])
  expect(lengthsOf([], null, 0)).toEqual([])
})

it('ends a change of surah on the new one', () => {
  const [a, b] = [roseOf([1, 2, 3]), roseOf(Array(30).fill(1))]
  expect(between(a, b, 1)).toBe(b)
  expect(between(a, b, 0).petals).toHaveLength(30)
  expect(between(a, b, 0).petals.filter((q) => q.on === 1)).toHaveLength(3)
})
