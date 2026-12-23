import { describe, expect, it } from 'vitest'
import { getReciters } from '../src/catalog/load'
import { buildPeople, searchAll } from '../src/v2/people'

const reciters = getReciters()
const people = buildPeople(reciters)
const byId = (id: string) => people.find((p) => p.id === id)

describe('people', () => {
  it('joins an imam with his studio recordings by exact English name', () => {
    expect(byId('sudais')!.studio.map((r) => r.id)).toContain('sudais')
    expect(byId('juhany')!.studio.map((r) => r.id).sort()).toEqual(['juhany', 'juhany-hafs'])
    expect(byId('burhaji')!.studio.map((r) => r.id)).toEqual(['burhaji-nabawi'])
  })

  it('keeps people who share a surname apart', () => {
    const badr = byId('turki')!
    expect(badr.studio.map((r) => r.id)).not.toContain('turki-abdulaziz')
    expect(people.some((p) => p.studio.some((r) => r.id === 'turki-abdulaziz') && p.id !== 'turki')).toBe(true)
  })

  it('knows which Ramadans an imam led, and where', () => {
    const s = byId('sudais')!
    expect(s.seasons.some((x) => x.place === 'makkah' && x.year === 1440)).toBe(true)
    expect(s.seasons.every((x) => x.place === 'makkah')).toBe(true)
  })
})

describe('search', () => {
  it('finds a Gregorian year in both mosques', () => {
    const r = searchAll('2019', people)
    expect(r.ramadans.map((x) => `${x.place}-${x.year}`).sort()).toEqual(['madinah-1440', 'makkah-1440'])
  })

  it('narrows by mosque and reads Hijri years', () => {
    const r = searchAll('1440 madinah', people)
    expect(r.ramadans.map((x) => `${x.place}-${x.year}`)).toEqual(['madinah-1440'])
    expect(searchAll('medina 1440', people).ramadans).toHaveLength(1)
  })

  it('finds a reciter by surname, in English or Arabic', () => {
    expect(searchAll('sudais', people).people.map((p) => p.id)).toContain('sudais')
    expect(searchAll('السديس', people).people.map((p) => p.id)).toContain('sudais')
  })

  it('finds Abu Zaid and Al-Tunaiji however they are spelled', () => {
    for (const q of ['usamah abu zaid', 'osama', 'أسامة']) expect(searchAll(q, people).people.map((p) => p.id), q).toContain('abu-zaid')
    for (const q of ['khalifa tunaji', 'tunaiji', 'الطنيجي']) expect(searchAll(q, people).people.map((p) => p.id), q).toContain('tunaiji')
  })

  it('crosses a reciter with a year: only the Ramadans he led', () => {
    const r = searchAll('sudais 2019', people)
    expect(r.people[0].id).toBe('sudais')
    expect(r.ramadans.map((x) => `${x.place}-${x.year}`)).toEqual(['makkah-1440'])
  })

  it('a surah with a mosque and no year offers its time machine', () => {
    const r = searchAll('mulk makkah', people)
    expect(r.surahs[0].surah).toBe(67)
    expect(r.timeMachine).toEqual({ surah: 67, place: 'makkah' })
  })

  it('a surah with a year links into that Ramadan', () => {
    const r = searchAll('mulk 2019', people)
    expect(r.surahs[0].surah).toBe(67)
    expect(r.ramadans.length).toBeGreaterThan(0)
    expect(r.ramadans.every((x) => x.year === 1440)).toBe(true)
  })

  it('returns nothing for an empty query', () => {
    const r = searchAll('  ', people)
    expect(r.people.length + r.ramadans.length + r.surahs.length).toBe(0)
  })
})
