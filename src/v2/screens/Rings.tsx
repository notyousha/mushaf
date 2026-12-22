import { useState } from 'react'
import { imamsOf, yearRows, type Place } from '../../catalog/mosques'
import { imamPhoto, profileOf } from '../haramain'
import { Chevron, PLACE_SHORT } from './common'
import { ramadanHref, usePhotos } from './Find'

/**
 * The Taraweeh archive as the mataf: every Ramadan on record is one ring of points, the oldest at the centre.
 * Touch a ring, or slide, and that year lifts and lights, with the imams who led it. With an imam chosen, only
 * the years he led keep their light.
 */
const INNER = 0.14
const radius = (i: number, n: number) => INNER + ((1 - INNER) * i) / Math.max(1, n - 1)

/** The widest ring, as shares of the picture's width and height. */
const RX = 0.485
const RY = 0.44

/** The ring under a point given as shares of the picture's half-width and half-height from its centre. */
export function ringAt(x: number, y: number, n: number): number {
  return Math.max(0, Math.min(n - 1, Math.round(((Math.hypot(x, y) - INNER) / (1 - INNER)) * (n - 1))))
}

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
  const touch = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    setPicked(ringAt((e.clientX - b.left - b.width / 2) / (b.width * RX), (e.clientY - b.top - b.height / 2) / (b.height * RY), n))
  }
  return (
    <div className="rg">
      <svg
        viewBox="0 0 290 200"
        className="rg-rings"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          touch(e)
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons) touch(e)
        }}
      >
        {years.map((r, i) => (
          <ellipse
            key={r.year}
            className={i === sel ? 'on' : !known.has(r.year) ? 'gone' : led?.size && !led.has(r.year) ? 'off' : ''}
            cx="145"
            cy="100"
            rx={radius(i, n) * RX * 290}
            ry={radius(i, n) * RY * 200}
          />
        ))}
      </svg>
      <input
        type="range"
        min={0}
        max={n - 1}
        value={sel}
        style={{ '--n': n - 1 } as React.CSSProperties}
        onChange={(e) => setPicked(Number(e.target.value))}
        aria-label={`Ramadan in ${PLACE_SHORT[place]}`}
        aria-valuetext={`Ramadan ${row.year}`}
      />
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
