import { expect, it } from 'vitest'
import { findPlaces } from '../src/mushaf/places'
import { brightness } from '../src/recite/brightness'

const first = (typed: string) => {
  const p = findPlaces(typed)[0]
  return p && `${p.kind} ${p.n}${p.kind === 'ayah' ? ':' + p.ayah : ''}`
}

it('finds a surah however its name is spelt', () => {
  for (const [typed, n] of Object.entries({ kahf: 18, 'al kahf': 18, yasin: 36, 'ya seen': 36, yaseen: 36, waqiah: 56, jumuah: 62, fatihah: 1, rahman: 55, mulk: 67, taha: 20, nas: 114, 'the cow': 2, 'الكهف': 18, 'يس': 36, 'البقرة': 2 })) expect(first(typed), typed).toBe(`surah ${n}`)
  expect(findPlaces('zzz')).toEqual([])
})

it('offers a bare number as a surah, a juz and a page', () => {
  expect(findPlaces('18')).toEqual([{ kind: 'surah', n: 18 }, { kind: 'juz', n: 18 }, { kind: 'page', n: 18 }])
  expect(findPlaces('١٨')).toEqual(findPlaces('18'))
  expect(findPlaces('500')).toEqual([{ kind: 'page', n: 500 }])
  expect(findPlaces('605')).toEqual([])
  expect(findPlaces('0')).toEqual([])
})

it('finds an ayah, a juz and a page, and none that is not there', () => {
  for (const typed of ['18:10', '18 10', 'kahf 10', '١٨:١٠']) expect(first(typed), typed).toBe('ayah 18:10')
  expect(first('baqarah 255')).toBe('ayah 2:255')
  expect(first('juz 30')).toBe('juz 30')
  expect(first('p 312')).toBe('page 312')
  for (const typed of ['19:200', '115:1', 'juz 31', 'page 605']) expect(findPlaces(typed), typed).toEqual([])
})

it('tells breath from voice at any rate, and silence from both', () => {
  for (const rate of [16_000, 48_000]) {
    const voice = Float32Array.from({ length: rate / 10 }, (_, i) => [1, 2, 3].reduce((x, k) => x + Math.sin((2 * Math.PI * 150 * k * i) / rate) / k, 0) * 0.2)
    const hiss = Float32Array.from({ length: rate / 10 }, (_, i) => Math.sin((2 * Math.PI * 5000 * i) / rate) * 0.2)
    expect(brightness(voice, rate)).toBeLessThan(0.1)
    expect(brightness(hiss, rate)).toBeGreaterThan(0.8)
  }
  expect(brightness(new Float32Array(1600), 16_000)).toBe(0)
})
