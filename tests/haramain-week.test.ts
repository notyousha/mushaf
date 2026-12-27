import { describe, expect, it } from 'vitest'
// @ts-expect-error the Worker is plain JavaScript, outside the app's own sources
import { clean, withLastGood } from '../worker/src/haramain.js'
import { scheduled, todayStrip, weekFor, type Rec, type Week } from '../src/v2/haramain'

// As haramain.info's home page had it on 25 December 2026.
const plan = [
  { k: 'friday', c: 'mk', from: '2026-12-25', to: '2026-12-25', at: '2026-12-24T23:28:30.000Z', jumuah: ['khayyat-usama'] },
  { k: 'imams', c: 'mk', from: '2026-12-20', to: '2026-12-26', at: '2026-12-25T00:59:35.915Z', fajr: ['juhany', 'turki'], dhuhr: ['turki', 'juhany'], asr: ['dosari'], maghrib: ['ghazzawi'], isha: ['turki', 'dosari'] },
]
const recs = Array.from({ length: 30 }, (_, i) => ({ id: String(i), c: 'mk', p: 'isha', d: '2026-12-24', im: [], s: [], parts: [], yt: null }))

describe('the imams of the week', () => {
  const weeks = clean({ recs: [], plan }).weeks as unknown as Week[]
  it('are read from the plan, with Friday in its week', () => {
    expect(weeks).toHaveLength(1)
    expect(weeks[0].jumuah).toEqual(['khayyat-usama'])
  })
  // Since 26 December 2026 the plan also names the muadhins, a day at a time and published later than the week.
  it('are not taken for the muadhins of the day', () => {
    const calls = { k: 'muadhins', c: 'mk', from: '2026-12-24', to: '2026-12-24', at: '2026-12-26T21:24:35.626Z', fajr: ['imad-baqri'], dhuhr: [], asr: ['ahmad-nahhas'], maghrib: ['muhammad-al-amri'], isha: ['ahmad-nahhas'] }
    const both = clean({ recs: [], plan: [calls, ...plan] }).weeks as unknown as Week[]
    expect(both).toEqual(weeks)
    expect(scheduled(weekFor(both, 'mk', '2026-12-24'), 'fajr')).toBe('juhany')
  })
  it('are still read from the older shape', () => {
    expect(clean({ recs: [], weeks: [plan[1]] }).weeks).toHaveLength(1)
  })
  it('name the Friday imam at Friday noon, and the Dhuhr imam on other days', () => {
    const at = (d: string) => todayStrip({ recs: [] as Rec[], weeks }, 'mk', Date.parse(`${d}T06:00:00Z`)).slots[1].imam
    expect(at('2026-12-25')).toBe('khayyat-usama')
    expect(at('2026-12-24')).toBe('turki')
    expect(scheduled(weekFor(weeks, 'mk', '2027-01-01'), 'fajr')).toBeNull()
  })
  it('are kept when a full feed comes without them', () => {
    const fresh = { recs, videos: [], weeks: [] }
    expect(withLastGood(fresh as never, { ...fresh, weeks } as never).weeks).toEqual(weeks)
  })
})
