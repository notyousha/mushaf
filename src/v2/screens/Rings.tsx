import { GlassRange } from '../GlassRange'
import { useState } from 'react'
import { imamsOf, yearRows, type Place } from '../../catalog/mosques'
import { imamPhoto, profileOf } from '../haramain'
import { Chevron, PLACE_SHORT } from './common'
import { ramadanHref, usePhotos } from './Find'

/**
 * The Taraweeh archive as the mataf: every Ramadan on record is one ring of points, the oldest at the centre.
 * Drag the bar beneath and that year lifts and lights, with the imams who led it; the rings only show it (owner, 22 Dec:
 * a touch on them does nothing). With an imam chosen, only the years he led keep their light.
 */
const INNER = 0.14
const radius = (i: number, n: number) => INNER + ((1 - INNER) * i) / Math.max(1, n - 1)

/** The widest ring, as shares of the picture's width and height. */
const RX = 0.485
const RY = 0.44

export function Rings({ place, has, led, imam }: { place: Place; has: (year: number) => boolean; led?: Set<number>; imam?: string }) {
  const known = new Map(yearRows(place).filter((r) => has(r.year)).map((r) => [r.year, r.ce]))
  const first = Math.min(...known.keys())
  // Every year from the first to the last: one with no recording keeps its place as a faint, broken ring.
  const years = known.size ? Array.from({ length: Math.max(...known.keys()) - first + 1 }, (_, i) => ({ year: first + i, ce: known.get(first + i) ?? null })) : []
  const n = years.length
  const lastLed = led?.size ? years.map((r) => led.has(r.year)).lastIndexOf(true) : -1
  const [picked, setPicked] = useState<number | null>(null)
  const sel = Math.min(n - 1, picked ?? (lastLed >= 0 ? lastLed : n - 1))
  const photos = usePhotos()
  if (!n) return null
  const row = years[sel]
  const there = known.has(row.year)
  const imams = there ? imamsOf(place, row.year) : []
  return (
    <div className="rg">
      <div className="rg-stage" aria-hidden="true">
      <svg viewBox="0 0 290 200" className="rg-rings">
        {years.map((r, i) => (
          <ellipse
            key={r.year}
            className={i === sel ? 'up' : !known.has(r.year) ? 'gone' : led?.size && !led.has(r.year) ? 'off' : ''}
            cx="145"
            cy="100"
            rx={radius(i, n) * RX * 290}
            ry={radius(i, n) * RY * 200}
          />
        ))}
      </svg>
      {/* The lit ring turns without rest: on a picture of its own, or every ring is drawn again at each step of it. */}
      <svg viewBox="0 0 290 200" className="rg-lit">
        <ellipse key={row.year} cx="145" cy="100" rx={radius(sel, n) * RX * 290} ry={radius(sel, n) * RY * 200} />
      </svg>
      </div>
      <GlassRange label={`Ramadan in ${PLACE_SHORT[place]}`} text={`Ramadan ${row.year}`} value={sel} max={n - 1} onChange={setPicked} />
      <span className="rg-ends" aria-hidden="true">
        <span>{years[0].year}</span>
        <span>{years[n - 1].year}</span>
      </span>
      <div className="rg-year">
        <b className="rg-num" key={row.year}>
          {[...String(row.year)].map((d, i) => (
            <span key={i} style={{ animationDelay: `${i * 35}ms` }}>
              {d}
            </span>
          ))}
        </b>
        <p>
          Ramadan{row.ce ? ` ${row.ce}` : ''}
          {!there ? ', no recording found yet' : imams.length ? `, ${imams.length === 1 ? 'one imam' : `${imams.length} imams`}` : ', imams not recorded'}
        </p>
        <ul className="rg-who">
          {imams.map((p, i) => {
            const face = profileOf(p.id)
            const src = face ? imamPhoto(face) : p.photo ? `${import.meta.env.BASE_URL}${p.photo}` : null
            return (
              <li key={`${row.year}-${p.id}`} style={{ animationDelay: `${i * 40}ms` }}>
                <a className="press" href={ramadanHref(place, row.year, { imam: p.id })}>
                  {photos && src ? (
                    <img src={src} alt="" loading="lazy" decoding="async" />
                  ) : (
                    <span className="rg-mono" aria-hidden="true">
                      {p.nameEn.replace(/^(Al|As|Ash)-/, '').charAt(0)}
                    </span>
                  )}
                  {p.nameEn}
                </a>
              </li>
            )
          })}
        </ul>
        {there && (
          <a className="rg-open press" href={ramadanHref(place, row.year, imam ? { imam } : undefined)}>
            Open Ramadan {row.year}
            <Chevron />
          </a>
        )}
      </div>
    </div>
  )
}
