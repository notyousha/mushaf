import { useEffect, useRef, useState } from 'react'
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

/** The ring under a point given as shares of the picture's half-width and half-height from its centre. */
export function ringAt(x: number, y: number, n: number): number {
  return Math.max(0, Math.min(n - 1, Math.round(((Math.hypot(x, y) - INNER) / (1 - INNER)) * (n - 1))))
}

export function Rings({ place, has, led, imam }: { place: Place; has: (year: number) => boolean; led?: Set<number>; imam?: string }) {
  const years = yearRows(place)
    .filter((r) => has(r.year))
    .sort((a, b) => a.year - b.year)
  const n = years.length
  const lastLed = led?.size ? years.map((r) => led.has(r.year)).lastIndexOf(true) : -1
  const [picked, setPicked] = useState<number | null>(null)
  const sel = Math.min(n - 1, picked ?? (lastLed >= 0 ? lastLed : n - 1))
  const photos = usePhotos()
  const canvas = useRef<HTMLCanvasElement>(null)
  const live = useRef({ sel, lit: years.map((r) => !led?.size || led.has(r.year)) })
  live.current = { sel, lit: years.map((r) => !led?.size || led.has(r.year)) }
  const redraw = useRef<() => void>(() => {})

  useEffect(() => {
    const cv = canvas.current
    const g = cv?.getContext('2d')
    if (!cv || !g || !n) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let glow = live.current.sel
    let raf = 0
    let seen = false
    const draw = (t: number) => {
      const w = cv.clientWidth
      const h = cv.clientHeight
      if (!w || !h) return
      const pr = Math.min(2, devicePixelRatio || 1)
      if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr)) {
        cv.width = Math.round(w * pr)
        cv.height = Math.round(h * pr)
      }
      const css = getComputedStyle(cv)
      const ink = css.color
      const tint = css.getPropertyValue('--tint') || ink
      glow = still ? live.current.sel : glow + (live.current.sel - glow) * 0.16
      g.setTransform(pr, 0, 0, pr, 0, 0)
      g.clearRect(0, 0, w, h)
      for (let i = 0; i < n; i++) {
        const r = radius(i, n)
        const dots = 56 + i * 9
        const near = Math.max(0, 1 - Math.abs(i - glow))
        const spin = still ? 0 : t * 0.00005 * (1.6 - r)
        const base = live.current.lit[i] ? 0.3 : 0.08
        g.fillStyle = near > 0.3 ? tint : ink
        for (let j = 0; j < dots; j++) {
          const a = (j / dots) * Math.PI * 2 + spin
          const y = Math.sin(a) * r
          g.globalAlpha = (base + near * (1 - base)) * (0.62 + 0.38 * y)
          g.beginPath()
          g.arc(w / 2 + Math.cos(a) * r * w * 0.485, h / 2 + y * h * 0.44 + h * 0.02 - near * h * 0.045, (0.9 + 0.38 * (y + 1)) * (1 + near * 1.05), 0, 7)
          g.fill()
        }
      }
      g.globalAlpha = 1
    }
    redraw.current = () => draw(0)
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      draw(t)
    }
    const run = () => {
      const go = seen && !document.hidden && !still
      if (go && !raf) raf = requestAnimationFrame(frame)
      else if (!go && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    const io = new IntersectionObserver((es) => {
      seen = es.some((e) => e.isIntersecting)
      run()
    })
    io.observe(cv)
    const ro = new ResizeObserver(() => draw(0))
    ro.observe(cv)
    document.addEventListener('visibilitychange', run)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', run)
    }
  }, [n, place])
  // Under Reduce Motion nothing runs by itself, so a new choice is drawn here.
  useEffect(() => redraw.current(), [sel, led])

  if (!n) return null
  const row = years[sel]
  const imams = imamsOf(place, row.year)
  const touch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    setPicked(ringAt((e.clientX - b.left - b.width / 2) / (b.width * 0.485), (e.clientY - b.top - b.height / 2) / (b.height * 0.44), n))
  }
  return (
    <div className="rg">
      <canvas
        ref={canvas}
        className="rg-rings"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          touch(e)
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons) touch(e)
        }}
      />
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
          {imams.length ? `, ${imams.length === 1 ? 'one imam' : `${imams.length} imams`}` : ', imams not recorded'}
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
        <a className="rg-open press" href={ramadanHref(place, row.year, imam ? { imam } : undefined)}>
          Open Ramadan {row.year}
          <Chevron />
        </a>
      </div>
    </div>
  )
}
