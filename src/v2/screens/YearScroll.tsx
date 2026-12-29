import { useEffect, useRef, useState } from 'react'
import { haptic } from '../../native/shell'
import { imamsOf, yearRows, type Place } from '../../catalog/mosques'
import { imamPhoto, profileOf } from '../haramain'
import { listener } from '../listen'
import { replaceHash } from '../nav'
import { placeRoute } from '../people'
import { playTime } from '../playTime'
import { calm, clamp, dragX, frames, mix, spring, throwTo } from '../spring'
import { PLACE_SHORT, type Player } from './common'
import { ramadanHref, usePhotos } from './Find'
import './years.css'

/**
 * The Taraweeh archive as one scroll of years, the newest first (owner, 28 December: no pictures of the mosques). The year in
 * place stands large with its imams under it; while a surah of it plays, the voice lights it. The scroll is the browser's own, so
 * it has the phone's momentum and settles on a year by itself. The marks at the side run through all the years.
 */
const STEP = 84
/** Where the years stand from the one in place, in px: the ones after it leave room for its imams. */
export const rowY = (d: number, room: number, gap = 60) => (d >= 1 ? room + (d - 1) * gap : d >= 0 ? room * d : gap * d)

const TABS = ['makkah', 'madinah', 'studio']
/** The year each mosque was left on. */
const left: Partial<Record<Place, number>> = {}

export function YearScroll({ place, has, led, imam, player }: { place: Place; has: (year: number) => boolean; led?: Set<number>; imam?: string; player: Player }) {
  const known = new Map(yearRows(place).filter((r) => has(r.year)).map((r) => [r.year, r.ce]))
  const last = Math.max(...known.keys())
  // A year with no recording keeps its place; with an imam chosen, only the years he led are here.
  const years = !known.size ? [] : led?.size ? [...led].filter((y) => known.has(y)).sort((a, b) => b - a) : Array.from({ length: last - Math.min(...known.keys()) + 1 }, (_, i) => last - i)
  const n = years.length
  const [sel, setSel] = useState(() => Math.max(0, years.indexOf(left[place] ?? last)))
  const roll = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const marks = useRef<HTMLDivElement>(null)
  const go = useRef<(i: number) => void>(() => {})
  const photos = usePhotos()
  const lit = player.now?.reciter.id.startsWith(`${placeRoute(place)}-`) && player.playing ? years.indexOf(Number(player.now.reciter.id.split('-')[1])) : -1
  const live = useRef(player)
  live.current = player

  useEffect(() => {
    if (!n) return
    const box = roll.current!
    const st = stage.current!
    const rows = [...st.querySelectorAll<HTMLElement>('.ya-y')]
    const ticks = [...marks.current!.children] as HTMLElement[]
    let felt = sel
    let rest = 0
    const at = () => clamp(box.scrollTop / STEP, 0, n - 1)
    const draw = () => {
      const x = at()
      const room = innerHeight <= 720 ? 196 : 226
      rows.forEach((r, i) => {
        const d = i - x
        const a = Math.max(0, 1 - Math.abs(d))
        const e = a * a * (3 - 2 * a)
        const y = rowY(d, room)
        const seen = mix(d < 0 ? clamp(0.46 + (d + 1) * 0.46, 0, 0.46) : Math.max(0.1, 0.46 - (d - 1) * 0.055), 1, e)
        const off = y > box.clientHeight || seen < 0.01
        r.style.visibility = off ? 'hidden' : ''
        if (off) return
        r.style.transform = `translate(${(4 * (1 - e)).toFixed(1)}px, ${y.toFixed(1)}px) scale(${mix(0.36, 1, e).toFixed(4)})`
        r.style.opacity = seen.toFixed(3)
      })
      ticks.forEach((t, i) => {
        const c = Math.max(0, 1 - Math.abs(x - i) / 3.2)
        t.style.transform = `scaleX(${(0.42 + 0.58 * c * c).toFixed(3)})`
        t.style.opacity = (0.3 + 0.7 * c * c).toFixed(3)
      })
    }
    const settle = () => {
      const i = Math.round(at())
      left[place] = years[i]
      setSel(i)
      st.classList.add('still')
    }
    const scrolled = () => {
      draw()
      const i = Math.round(at())
      if (i !== felt) haptic('selection')
      felt = i
      if (Math.abs(at() - sel) > 0.02 || !st.classList.contains('still')) st.classList.remove('still')
      clearTimeout(rest)
      rest = window.setTimeout(settle, 110)
    }
    // Sent to a year by a tap, a mark or a key, it springs there; the snapping would pull at every step of the way.
    const x = spring(0, 0.42, 0.9)
    const loop = frames((dt) => {
      x.step(dt)
      box.scrollTop = x.x * STEP
      if (!x.rests()) return true
      box.scrollTop = x.to * STEP
      box.style.scrollSnapType = ''
      return false
    })
    const halt = () => {
      loop.stop()
      box.style.scrollSnapType = ''
    }
    go.current = (i) => {
      const to = clamp(i, 0, n - 1)
      if (calm()) return void (box.scrollTop = to * STEP)
      box.style.scrollSnapType = 'none'
      if (Math.abs(x.x - at()) > 0.6) x.set(at())
      x.to = to
      loop.wake()
    }
    box.scrollTop = sel * STEP
    draw()
    settle()
    // Sideways, the next place: Makkah, Madinah, Studio.
    const way = getComputedStyle(box).direction === 'rtl' ? -1 : 1
    const off = dragX(box, {
      start: halt,
      move: (p) => (st.style.translate = `${p.dx * 0.6}px`),
      end: (p) => {
        const far = p.dx + throwTo(p.vx) * 1.5
        const next = TABS[TABS.indexOf(place) - Math.sign(far) * way]
        if (next && Math.abs(far) > box.clientWidth * 0.33) {
          haptic('light')
          return replaceHash(`#/2/library/${next}`)
        }
        st.animate?.([{ translate: st.style.translate }, { translate: '0px' }], { duration: calm() ? 1 : 420, easing: 'cubic-bezier(.2,.9,.2,1)' })
        st.style.translate = ''
      },
    })
    box.addEventListener('scroll', scrolled, { passive: true })
    box.addEventListener('pointerdown', halt)
    box.addEventListener('wheel', halt, { passive: true })
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : null
    seen?.observe(box)
    return () => {
      off()
      loop.stop()
      clearTimeout(rest)
      seen?.disconnect()
      box.removeEventListener('scroll', scrolled)
      box.removeEventListener('pointerdown', halt)
      box.removeEventListener('wheel', halt)
    }
  }, [n, place])

  // The light on the year that plays follows the recitation's own loudness (listen.ts); where that cannot be read it is steady.
  useEffect(() => {
    const glow = stage.current?.querySelector<HTMLElement>('.ya-lit')
    if (!glow) return
    if (calm()) return void (glow.style.opacity = '0.6')
    const ear = listener()
    let now = 0
    const loop = frames((dt) => {
      const p = live.current
      const { level } = ear.read(p.now?.view.url, p.playing, p.clock(), playTime().d || 0)
      now = mix(now, 0.45 + 0.55 * Math.min(1, (level ?? 0) * 1.3), 1 - Math.exp(-dt * 14))
      glow.style.opacity = now.toFixed(3)
      return true
    })
    loop.wake()
    return () => (loop.stop(), ear.close())
  }, [lit])

  if (!n) return null
  const year = years[Math.min(sel, n - 1)]
  const there = known.has(year)
  const ce = known.get(year)
  const imams = there ? imamsOf(place, year) : []
  const jump = (e: React.PointerEvent<HTMLElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    go.current(Math.round(((e.clientY - b.top - 12) / (b.height - 24)) * (n - 1)))
  }
  const key = (e: React.KeyboardEvent) => {
    const to = { ArrowUp: sel - 1, ArrowDown: sel + 1, PageUp: sel - 5, PageDown: sel + 5, Home: 0, End: n - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    go.current(to)
  }
  return (
    <div className="ya">
      <div className="ya-roll" ref={roll}>
        <div className="ya-stage" ref={stage}>
          {years.map((y, i) => (
            <a
              key={y}
              className="ya-y"
              href={known.has(y) ? ramadanHref(place, y, imam ? { imam } : undefined) : undefined}
              aria-label={`Open Ramadan ${y}`}
              aria-hidden={i !== sel || undefined}
              tabIndex={i === sel ? 0 : -1}
              data-tick={i === sel ? undefined : ''}
              draggable={false}
              onClick={(e) => {
                if (i === sel) return
                e.preventDefault()
                go.current(i)
              }}
            >
              {y}
              {i === lit && <b className="ya-lit" aria-hidden="true">{y}</b>}
            </a>
          ))}
          <div className="ya-of">
            <p>
              {ce ?? ''}
              {!there ? 'No recording found yet' : imams.length ? `, ${imams.length === 1 ? 'one imam' : `${imams.length} imams`}` : ', imams not recorded'}
            </p>
            <ul>
              {imams.map((p) => {
                const face = profileOf(p.id)
                const src = face ? imamPhoto(face) : p.photo ? `${import.meta.env.BASE_URL}${p.photo}` : null
                return (
                  <li key={p.id}>
                    <a href={ramadanHref(place, year, { imam: p.id })} aria-label={p.nameEn} title={p.nameEn} draggable={false}>
                      {photos && src ? <img src={src} alt="" decoding="async" draggable={false} /> : <span aria-hidden="true">{p.nameEn.replace(/^(Al|As|Ash)-/, '').charAt(0)}</span>}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
        <div className="ya-stops" aria-hidden="true">
          {years.map((y) => (
            <i key={y} />
          ))}
        </div>
      </div>
      <div
        className="ya-marks"
        ref={marks}
        role="slider"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={`Ramadan in ${PLACE_SHORT[place]}`}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={sel}
        aria-valuetext={`Ramadan ${year}`}
        onKeyDown={key}
        onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), jump(e))}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && jump(e)}
      >
        {years.map((y, i) => (
          <i key={y} style={{ top: `calc(12px + (100% - 24px) * ${n > 1 ? i / (n - 1) : 0})` }} />
        ))}
      </div>
    </div>
  )
}
