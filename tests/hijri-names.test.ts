import { afterEach, expect, it, vi } from 'vitest'
import { hijriLabel } from '../src/v2/haramain'

afterEach(() => vi.restoreAllMocks())

it('names every month as a full browser does', () => {
  const full = new Intl.DateTimeFormat('en-GB-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  for (let i = 0; i < 400; i++) {
    const d = new Date(Date.UTC(2026, 5, 1 + i, 12))
    expect(hijriLabel(d.toISOString().slice(0, 10))).toBe(full.format(d).replace(/ AH$/, ''))
  }
})

it('never asks the browser for a month name: Chrome on Android wrote "16 July 1448 BC"', async () => {
  // The calendar is made once and kept: a fresh copy of the code, so that its making is seen.
  vi.resetModules()
  const { hijriLabel } = await import('../src/v2/haramain')
  const Real = Intl.DateTimeFormat
  const asked: unknown[] = []
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (l?: Intl.LocalesArgument, o?: Intl.DateTimeFormatOptions) {
    asked.push(o?.month)
    return new Real(l, o)
  } as never)
  expect(hijriLabel('2026-12-25')).toBe('16 Rajab 1448')
  expect(asked).toEqual(['numeric'])
})
