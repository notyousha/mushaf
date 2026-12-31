import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { haptic } from '../native/shell'
import { above, praying, scaleOf, sunAt } from './above'
import { CITY_NAME, hijriLabel, imamPhoto, latestOf, MOSQUE_NAME, recPrayers, remembered, saudiNow, shortName, byNewest, useHaramain, useMinute, type City, type Rec } from './haramain'
import { listener } from './listen'
import { playTime } from './playTime'
import { prayerName } from './salah'
import { PauseIcon, PlayIcon, type Player } from './screens/common'
import { usePhotos } from './screens/Find'
import { useCity, usePlayRec } from './screens/Haramain'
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
  const { feed } = useHaramain()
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
    const ear = still ? null : listener()
    const place = spring(live.current.city === 'md' ? 1 : 0, 2.7)
    const touch = { x: 0, y: 0, on: 0, held: false }
    let dpr = Math.min(devicePixelRatio || 1, 2)
    let slow = 0.016
    let time = 0
    let waited = 0
    let playing = 0
    let held = -1
    let sky = { at: 0, p: -1, sun: sunAt(Date.now(), MK[0], MK[1]), pray: 0 }
    let shown = ''

    const draw = () => {
      const w = canvas.clientWidth
      if (!w) return
      const p = clamp(place.x, 0, 1)
      if (Math.abs(Date.now() - sky.at) > 1000 || p !== sky.p) {
        const now = Date.now()
        sky = { at: now, p, sun: sunAt(now, MK[0] + (MD[0] - MK[0]) * p, MK[1] + (MD[1] - MK[1]) * p), pray: praying(now) }
      }
      const { player } = live.current
      const url = player.now?.view.url
      const second = player.playing ? player.clock() : 0
      const long = playTime().d || 0
      const hear = (ago: number, band: number) => {
        if (!ear || playing < 0.01 || second < ago) return 0
        const h = ear.read(url, player.playing, second - ago, long)
        return h.bands ? (0.4 * (h.level ?? 0) + 0.6 * h.bands[band]) ** 1.7 * playing : 0
      }
      const { top, ground } = paint({ w, h: canvas.clientHeight, dpr, p, t: time, light: live.current.light, sun: sky.sun, pray: sky.pray, live: playing, touch, tilt: still ? [0, 0] : tiltNow(), still, hear })
      if (top + ground !== shown) {
        shown = top + ground
        wash.current?.style.setProperty('--top', top)
        wash.current?.style.setProperty('--ground', ground)
      }
      // The words give way while one mosque becomes the other.
      const e = clamp((Math.abs(2 * p - 1) - 0.12) / 0.55, 0, 1)
      box.style.setProperty('--p', p.toFixed(4))
      box.style.setProperty('--m', (e * e * (3 - 2 * e)).toFixed(3))
      canvas.style.setProperty('--edge', String(scaleOf(w)))
      const now: City = p > 0.5 ? 'md' : 'mk'
      if (now !== live.current.city) {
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
      const want = live.current.player.playing ? 1 : 0
      playing += (want - playing) * Math.min(1, dt * 3)
      touch.on += ((touch.held ? 1 : 0) - touch.on) * Math.min(1, dt * (touch.held ? 7 : 1.5))
      time += dt
      slow = slow * 0.95 + dt * 0.05
      if (slow > 0.026 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25)
        slow = 0.016
      }
      // People walking are as smooth at half the frames; a finger, a voice or the change of place gets them all.
      // On a slow phone they get fewer still, so that the page itself is never kept waiting.
      waited += dt
      if (held >= 0 || !place.rests() || playing > 0.01 || touch.on > 0.01 || waited > Math.max(0.03, slow * 2.5)) {
        waited = 0
        draw()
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
    const size = new ResizeObserver(draw)
    size.observe(canvas)
    const clock = still ? setInterval(draw, 60_000) : 0
    return () => {
      scene.current = null
      loop.stop()
      off()
      seen.disconnect()
      size.disconnect()
      clearInterval(clock)
      ear?.close()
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
        <div className="ab-sw" role="group" aria-label={t('Mosque')} dir="ltr">
          {CITIES.map((c) => (
            <button key={c} aria-pressed={city === c} onClick={() => (scene.current ? scene.current.go(c) : setCity(c))}>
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
            <button className="ab-play" onClick={() => rp.play(at)} aria-label={`${t(on ? 'Pause' : 'Play')}: ${prayerName(at.p)}, ${imam(at)}`}>
              {on ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
            </button>
          )}
        </div>
        <div className="ab-row">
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
