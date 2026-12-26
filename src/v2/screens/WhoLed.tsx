import { useState } from 'react'
import { yearRows, type Place } from '../../catalog/mosques'
import type { Person } from '../people'
import { PLACE_SHORT } from './common'
import { ramadanHref } from './Find'

/** The recorded Ramadans in one mosque: the nearest to a year someone was born in, and who led in which. */
export function WhoLed({ place, people, has }: { place: Place; people: Person[]; has: (year: number) => boolean }) {
  const [born, setBorn] = useState('')
  // A mark for every imam in every year: not made until it is asked for, or each visit to the tab waited for it.
  const [open, setOpen] = useState(false)
  const rows = yearRows(place)
    .filter((r) => has(r.year))
    .sort((a, b) => a.year - b.year)
  if (!rows.length) return null
  const y = Number(born)
  const dated = rows.filter((r) => r.ce)
  const near = y >= 1900 && y <= 2100 && dated.length ? dated.reduce((a, b) => (Math.abs(b.ce! - y) < Math.abs(a.ce! - y) ? b : a)) : null
  const led = people
    .map((p) => ({ p, years: new Set(p.seasons.filter((s) => s.place === place).map((s) => s.year)) }))
    .filter((x) => x.years.size)
    .sort((a, b) => b.years.size - a.years.size)
  return (
    <section className="wl">
      <label className="wl-born">
        The Ramadan of the year you were born
        <input className="sh-input" inputMode="numeric" maxLength={4} value={born} onChange={(e) => setBorn(e.target.value.replace(/\D/g, ''))} placeholder="Year" />
      </label>
      {near && (
        <a className="hr-btn press" href={ramadanHref(place, near.year)}>
          {near.ce === y ? `Open Ramadan ${near.ce}` : `None from ${y}. The nearest is ${near.ce}`}
        </a>
      )}
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>Who led in {PLACE_SHORT[place]}, year by year</summary>
        {open && <div className="wl-scroll">
          <table>
            <caption>
              {rows[0].year} to {rows[rows.length - 1].year} AH, as far as the imams are known
            </caption>
            <tbody>
              {led.map(({ p, years }) => (
                <tr key={p.id}>
                  <th scope="row">{p.nameEn}</th>
                  <td aria-label={[...years].sort().join(', ')}>
                    {rows.map((r) => (
                      <i key={r.year} className={years.has(r.year) ? 'on' : ''} title={String(r.year)} />
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </details>
    </section>
  )
}
