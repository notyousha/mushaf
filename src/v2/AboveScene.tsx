import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { haptic } from '../native/shell'
import { above, praying, scaleOf, sunAt } from './above'
import { CITY_NAME, hijriLabel, imamPhoto, latestOf, MOSQUE_NAME, recPrayers, remembered, saudiNow, shortName, byNewest, useHaramain, useMinute, type City, type Rec } from './haramain'
import { Glass } from './glass'
import { Lens, LensOn } from './Lens'
import { voice } from './listen'
import { takeOpening } from './opening'
import { prayerName } from './salah'
import { PauseIcon, PlayIcon, type Player } from './screens/common'
import { usePhotos } from './screens/Find'
import { useCity, usePlayRec } from './screens/Haramain'
import { sharpness } from './sharp'
import { calm, clamp, dragX, frames, spring } from './spring'
import { useTheme } from './theme'
import { tiltNow, useTilting } from './tilt'
import { t } from './words'
import './above.css'

const CITIES: City[] = ['mk', 'md']
const MK = [21.4225, 39.8262]
const MD = [24.4672, 39.6111]
const day = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })

/**
 * Top of Home: the two mosques from above (above.ts), a finger's pull apart, and each one's last three recorded prayers.
 * The light is the real light there now; the page stays in the theme the reader chose.
 */
export function Above({ player, open }: { player: Player; open?: City }) {
  const { feed, error, retry } = useHaramain()
  const [kept] = useState(remembered)
  const [city, setCity] = useCity(open)
  const photos = usePhotos()
  const { date } = saudiNow(useMinute())
  const light = useTheme() === 'light'
  const rp = usePlayRec(player)
  const from = feed ?? kept
  const recs = (from?.recs ?? []).filter((r) => r.c === city && recPrayers(r).length).sort(byNewest).slice(0, 3).reverse()
  const latest = latestOf(from, city)
  const at = recs.find((r) => rp.on(r)) ?? latest
  const on = !!at && rp.on(at) && player.playing
  const imam = (r: Rec) => shortName(r.im[0]) || r.who || ''

  const host = useRef<HTMLElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const wash = useRef<HTMLDivElement>(null)
  const live = useRef({ player, light, city, setCity })
  live.current = { player, light, city, setCity }
  const scene = useRef<{ go: (c: City) => void; draw: () => void } | null>(null)
  useTilting()

  useEffect(() => {
    const box = host.current!
    const canvas = cv.current!
    const root = document.documentElement
    let paint: ReturnType<typeof above>
    try {
      paint = above(canvas)
    } catch (e) {
      console.warn('Above', e)
      return
    }
    const still = calm()
    const talk = voice()
    let opening = takeOpening(canvas)
    // The opening goes to Madinah by way of the logo's own strokes: from the middle of the change.
    const place = spring(live.current.city === 'md' ? (opening ? 0.4 : 1) : 0, 2.7)
    const touch = { x: 0, y: 0, on: 0, held: false }
    const fine = sharpness()
    let time = 0
    let waited = 0
    let held = -1
    let sky = { at: 0, p: -1, sun: sunAt(Date.now(), MK[0], MK[1]), pray: 0 }
    let shown = ''
    /** Told only when it changes: this runs at every frame, and mostly nothing has moved. */
    const told: Record<string, string> = {}
    const tell = (el: HTMLElement, k: string, v: string) => {
      if (told[k] !== v) el.style.setProperty(k, (told[k] = v))
    }

    const draw = (dt = 0) => {
      const w = canvas.clientWidth
      if (!w) return
      const h = canvas.clientHeight
      const k = scaleOf(w)
      const intro = opening?.step(dt, { x: canvas.getBoundingClientRect().left + w / 2, y: box.offsetTop - 16 + 246 * k, k, h }) ?? null
      if (opening && !intro) {
        opening = null
        place.to = live.current.city === 'md' ? 1 : 0
        return draw()
      }
      if (intro?.go && live.current.city === 'md') place.to = 1
      const p = clamp(place.x, 0, 1)
      if (Math.abs(Date.now() - sky.at) > 1000 || p !== sky.p) {
        const now = Date.now()
        sky = { at: now, p, sun: sunAt(now, MK[0] + (MD[0] - MK[0]) * p, MK[1] + (MD[1] - MK[1]) * p), pray: praying(now) }
      }
      const { top, ground } = paint({ w, h, dpr: fine.at, p, t: time, light: live.current.light, sun: sky.sun, pray: sky.pray, live: talk.live(), open: true, touch, tilt: still ? [0, 0] : tiltNow(), still, hear: talk.hear, intro, mid: intro ? { x: w / 2, y: intro.y, k } : undefined })
      if (top + ground !== shown) {
        shown = top + ground
        wash.current?.style.setProperty('--top', top)
        wash.current?.style.setProperty('--ground', ground)
      }
      // The words give way while one mosque becomes the other.
      const e = clamp((Math.abs(2 * p - 1) - 0.12) / 0.55, 0, 1)
      tell(box, '--p', p.toFixed(4))
      tell(box, '--m', (e * e * (3 - 2 * e)).toFixed(3))
      tell(canvas, '--edge', String(scaleOf(w)))
      const now: City = p > 0.5 ? 'md' : 'mk'
      if (!opening && now !== live.current.city) {
        haptic('selection')
        live.current.setCity(now)
      }
    }

    const loop = frames((dt) => {
      // The slide between two screens has the processor to itself.
      if (root.dataset.nav && shown) return true
      if (held < 0) {
        place.step(dt)
        if (place.x < 0 || place.x > 1) place.set(clamp(place.x, 0, 1))
      }
      const playing = talk.tick(live.current.player, dt)
      touch.on += ((touch.held ? 1 : 0) - touch.on) * Math.min(1, dt * (touch.held ? 7 : 1.5))
      time += dt
      fine.step(dt)
      // People walking are as smooth at half the frames; a finger, a voice or the change of place gets them all.
      // On a slow phone they get fewer still, so that the page itself is never kept waiting.
      waited += dt
      if (opening || held >= 0 || !place.rests() || playing > 0.01 || touch.on > 0.01 || waited > Math.max(0.03, fine.slow * 2.5)) {
        waited = 0
        draw(dt)
      }
      return true
    })
    const start = () => (still ? draw() : loop.wake())
    draw()

    scene.current = {
      draw,
      go: (c) => {
        place.to = c === 'md' ? 1 : 0
        if (still) {
          place.set(place.to)
          draw()
        }
      },
    }
    const off = dragX(box, {
      start: () => (held = place.x),
      move: ({ dx }) => {
        place.x = clamp(held - dx / (box.clientWidth * 0.95), 0, 1)
        if (still) draw()
      },
      end: ({ dx, vx }) => {
        const v = dx ? clamp(-vx / box.clientWidth, -4, 4) : 0
        place.to = place.x + v * 0.22 > 0.5 ? 1 : 0
        place.v = v
        held = -1
        if (still) {
          place.set(place.to)
          draw()
        }
      },
    })
    const finger = (e: PointerEvent) => {
      if (e.type === 'pointerdown') touch.held = !(e.target as Element).closest('button')
      if (!touch.held) return
      const r = canvas.getBoundingClientRect()
      touch.x = e.clientX - r.left
      touch.y = e.clientY - r.top
    }
    const lift = () => (touch.held = false)
    box.addEventListener('pointerdown', finger)
    box.addEventListener('pointermove', finger)
    addEventListener('pointerup', lift)
    addEventListener('pointercancel', lift)
    // Nothing is drawn once it has scrolled away.
    const seen = new IntersectionObserver(([x]) => (x.isIntersecting ? start() : loop.stop()))
    seen.observe(canvas)
    const size = new ResizeObserver(() => draw())
    size.observe(canvas)
    const clock = still ? setInterval(() => draw(), 60_000) : 0
    return () => {
      scene.current = null
      loop.stop()
      off()
      seen.disconnect()
      size.disconnect()
      clearInterval(clock)
      talk.close()
      box.removeEventListener('pointerdown', finger)
      box.removeEventListener('pointermove', finger)
      removeEventListener('pointerup', lift)
      removeEventListener('pointercancel', lift)
    }
  }, [])
  // Before the page is photographed for the theme's sweep.
  useLayoutEffect(() => scene.current?.draw(), [light])
  useEffect(() => {
    if (open) scene.current?.go(open)
  }, [open])

  return (
    <>
      <div className="nh-tint ab-wash" ref={wash} aria-hidden="true" />
      <section className="ab" ref={host} aria-label={t(MOSQUE_NAME[city])}>
        <canvas ref={cv} aria-hidden="true" />
        <header>
          <b>{hijriLabel(date)}</b>
          <small>{day(date, { weekday: 'long', day: 'numeric', month: 'long' })}</small>
        </header>
        <div className="ab-sw" data-glass-host="" role="group" aria-label={t('Mosque')} dir="ltr">
          <Lens value={city} />
          {CITIES.map((c) => (
            <button key={c} data-glass-option="" aria-pressed={city === c} onClick={() => (scene.current ? scene.current.go(c) : setCity(c))}>
              {city === c && <LensOn />}
              {t(CITY_NAME[c])}
            </button>
          ))}
        </div>
        <div className="ab-now">
          <div>
            {at && at === latest && <em>{t('Latest')}</em>}
            <h1>{at ? prayerName(at.p) : t(CITY_NAME[city])}</h1>
            <p>{at ? `${imam(at)} · ${day(at.d, { day: 'numeric', month: 'short' })}` : t(MOSQUE_NAME[city])}</p>
          </div>
          {at && (
            <Glass className="g-round g-main ab-go">
              <button className="ab-play press" onClick={() => rp.play(at)} aria-label={`${t(on ? 'Pause' : 'Play')}: ${prayerName(at.p)}, ${imam(at)}`}>
                {on ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
              </button>
            </Glass>
          )}
        </div>
        <div className="ab-row">
          {!recs.length && (error || !from) && (
            <p className="ab-none" role={error ? 'alert' : 'status'}>
              {error ?? t("Loading today's prayers…")}
              {error && (
                <button className="nh-link" onClick={retry}>
                  {t('Try again')}
                </button>
              )}
            </p>
          )}
          {recs.map((r) => (
            <button key={r.id} aria-pressed={rp.on(r) && player.playing} onClick={() => rp.play(r)}>
              {photos && r.im[0] ? <img src={imamPhoto(r.im[0])} alt="" draggable={false} /> : <i />}
              <b>{prayerName(r.p)}</b>
              <small>{imam(r)}</small>
            </button>
          ))}
        </div>
      </section>
    </>
  )
}
