import { useEffect, useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from 'react'
import { above, css, lightAt, sunAt } from './above'
import { haptic } from '../native/shell'
import type { City } from './haramain'
import { voice } from './listen'
import { between, budOf, coreOf, drawRose, drawRows, movingRose, petalAt, roseOf, type Rose } from './rose'
import { sharpness } from './sharp'
import { calm, clamp, frames, mix, spring } from './spring'
import { useTheme } from './theme'
import { tiltNow, useTilting } from './tilt'
import type { Player } from './screens/common'

type Verses = [number, number[]][]
const PLACE = { mk: [21.4225, 39.8262], md: [24.4672, 39.6111] }

/**
 * The picture behind the player, out to every edge, its middle on `.pl-art`: the mosque from above for a recording made
 * there (in Madinah the umbrellas open when the sound starts and fold when it stops), and for any other the surah itself.
 * It keeps the theme the reader chose; the hour only changes the light.
 */
export function PlayerArt({ player, city, long, verses, bare, onSeek, onBare, onFind, dragging, pull, children }: { player: Player; city: City | null; long: number[]; verses: Verses | null; bare: boolean; onSeek: (s: number) => void; onBare: () => void; onFind: (ayah: number) => void; dragging: boolean; pull: HTMLAttributes<HTMLDivElement>; children: ReactNode }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const light = useTheme() === 'light'
  const live = useRef({ player, city, verses, bare, light })
  live.current = { player, city, verses, bare, light }
  const roses = useRef<{ from: Rose; to: Rose; p: number } | null>(null)
  const touch = useRef(-1)
  const key = long.join()
  const scene = useRef<{ draw: () => void; at: (x: number, y: number) => number } | null>(null)
  useTilting()

  useLayoutEffect(() => {
    if (city || !long.length) return
    const to = roseOf(long)
    const old = roses.current
    // It opens from the middle as the player comes up; from one surah to the next its petals go over into the new ones.
    roses.current = { from: old ? between(old.from, old.to, old.p) : budOf(to), to, p: calm() ? 1 : 0 }
    cv.current!.parentElement!.style.setProperty('--core', String((coreOf(to) - 7) / 112))
  }, [key, city])

  useEffect(() => {
    const canvas = cv.current!
    const page = canvas.parentElement!
    const art = page.querySelector<HTMLElement>('.pl-art')!
    const g = canvas.getContext('2d', { willReadFrequently: !/Apple/.test(navigator.vendor) })
    if (!g) return
    const still = calm()
    const talk = voice()
    const place = spring(live.current.city === 'md' ? 1 : 0, 1.6)
    let mosque: ReturnType<typeof above> | null = null
    const fine = sharpness()
    const flower = movingRose()
    let [time, waited, turn] = [0, 0, 0]
    /** The middle of the picture and the size of a 252 px drawing, as measured, and as drawn on the way there. */
    let want = { x: 0, y: 0, z: 1 }
    let eye: typeof want | null = null
    let size = [0, 0]
    let shown = ''
    let sky = { at: 0, sun: sunAt(Date.now(), PLACE.mk[0], PLACE.mk[1]) }

    const measure = () => {
      // Offsets, not rectangles: a screen on its way in is moved, and that is not its place.
      want = { x: art.offsetLeft + art.offsetWidth / 2, y: art.offsetTop + art.offsetHeight / 2, z: art.offsetHeight / 224 }
      page.style.setProperty('--end', `${Math.min(page.clientHeight, art.offsetTop + art.offsetHeight + 96)}px`)
      size = [canvas.clientWidth, canvas.clientHeight]
    }
    const draw = (dt = 0) => {
      const { player, city, verses, bare, light } = live.current
      const [w, h] = size
      if (!w || !h) return
      if (still) place.set(city === 'md' ? 1 : 0)
      // Under a finger the picture goes with the name.
      const to = { x: want.x + (parseFloat(art.style.translate) || 0), y: want.y + (bare ? 10 : 0), z: want.z * (bare ? 1.12 : 1) }
      const k = eye && !still ? Math.min(1, dt * 11) : 1
      eye = eye ? { x: mix(eye.x, to.x, k), y: mix(eye.y, to.y, k), z: mix(eye.z, to.z, k) } : to
      if (Date.now() - sky.at > 1000) {
        const [lat, lng] = PLACE[city ?? 'mk']
        sky = { at: Date.now(), sun: sunAt(Date.now(), lat, lng) }
      }
      const tone = lightAt(sky.sun.el, light)
      if (city) {
        mosque ??= above(canvas)
        mosque({ w, h, dpr: fine.at, p: clamp(place.x, 0, 1), t: time, light, sun: sky.sun, pray: talk.live(), live: talk.live(), open: player.playing, touch: { x: 0, y: 0, on: 0 }, tilt: still ? [0, 0] : tiltNow(), still, hear: talk.hear, mid: { x: eye.x, y: eye.y, k: clamp(eye.z, 0.6, 1.6) } })
      } else {
        const dpr = Math.min(devicePixelRatio || 1, 3)
        const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)]
        if (canvas.width !== W || canvas.height !== H) {
          canvas.width = W
          canvas.height = H
        }
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.globalAlpha = 1
        g.clearRect(0, 0, W, H)
        g.setTransform(eye.z * dpr, 0, 0, eye.z * dpr, eye.x * dpr, eye.y * dpr)
        drawRows(g, css(tone.c.gold), Math.hypot(Math.max(eye.x, w - eye.x), Math.max(eye.y, h - eye.y)) / eye.z, turn, talk.hear)
        const r = roses.current
        if (r) {
          const ms = player.clock() * 1000
          let at = -1
          let start = 0
          let end = Infinity
          for (const [n, [s]] of verses ?? []) {
            if (s <= ms && n > at) [at, start] = [n, s]
            if (s > ms && s < end) end = s
          }
          if (end === Infinity) end = talk.seconds() * 1000
          const [now, part] = [at < 0 ? -1 : at - 1, end > start ? (ms - start) / (end - start) : 0]
          if (r.p < 1) drawRose(g, between(r.from, r.to, r.p), tone, light, now, part, touch.current, talk.hear)
          else flower(g, r.to, tone, light, now, part, touch.current, talk.hear, eye.z * dpr, still ? 0 : dt, time, still ? 0 : talk.live(), still ? [0, 0] : tiltNow())
        }
      }
      const ground = css(tone.c.top) + css(tone.c.ground)
      if (ground !== shown) {
        shown = ground
        page.style.setProperty('--top', css(tone.c.top))
        page.style.setProperty('--ground', css(tone.c.ground))
      }
    }
    const loop = frames((dt) => {
      // The slide between two screens has the processor to itself.
      if (document.documentElement.dataset.nav && shown) return true
      place.to = live.current.city === 'md' ? 1 : 0
      place.step(dt)
      const loud = talk.tick(live.current.player, dt)
      time += dt
      turn += dt * loud * 0.5
      const r = roses.current
      if (r && r.p < 1) r.p = Math.min(1, r.p + dt / 1.15)
      fine.step(dt)
      waited += dt
      const moving = loud > 0.01 || !place.rests() || (r && r.p < 1) || !!art.style.translate || (eye && Math.abs(eye.x - want.x) + Math.abs(eye.z - want.z * (live.current.bare ? 1.12 : 1)) * 100 > 0.3)
      // A flower at rest has nothing to redraw but the hour's light, unless the phone is tilted.
      const rest = live.current.city || tiltNow().some((x) => Math.abs(x) > 0.01) ? Math.max(0.03, fine.slow * 2.5) : 0.5
      if (moving || waited > rest) {
        draw(waited)
        waited = 0
      }
      return true
    })
    const resize = new ResizeObserver(() => {
      measure()
      draw()
    })
    measure()
    draw()
    resize.observe(art)
    resize.observe(page)
    if (!still) loop.wake()
    scene.current = {
      draw,
      at: (x, y) => {
        const r = roses.current
        const box = page.getBoundingClientRect()
        return r && eye && !live.current.city ? petalAt(r.to, (x - box.left - eye.x) / eye.z, (y - box.top - eye.y) / eye.z) : -1
      },
    }
    return () => {
      scene.current = null
      loop.stop()
      resize.disconnect()
      talk.close()
    }
  }, [])
  // Without motion there is no loop: a new picture for each change, and before the page is photographed for the theme's sweep.
  const second = calm() ? Math.floor(player.clock()) : 0
  useLayoutEffect(() => scene.current?.draw(), [light, city, key, verses, player.playing, bare, second])

  const down = useRef<{ x: number; y: number; held: boolean; timer: number }>({ x: 0, y: 0, held: false, timer: 0 })
  const startOf = (n: number) => verses?.find(([a]) => a === n)?.[1][0]
  /** Held on a petal, the finger goes round the surah to look for an ayah, with a tick for each; let go, it plays from there. */
  const look = (n: number) => {
    if (n < 0 || n === touch.current) return
    touch.current = n
    haptic('selection')
    onFind(n + 1)
    scene.current?.draw()
  }
  const drop = (play: boolean) => {
    clearTimeout(down.current.timer)
    if (!down.current.held) return
    const s = startOf(touch.current + 1)
    touch.current = -1
    onFind(0)
    scene.current?.draw()
    if (play && s !== undefined) onSeek(s / 1000 + 0.02)
  }
  useEffect(() => () => clearTimeout(down.current.timer), [])
  return (
    <>
      <canvas className="pl-sky" ref={cv} aria-hidden="true" />
      <div className={`pl-art${dragging ? ' dragging' : ''}`} {...pull}>
        <button
          className="pl-face"
          aria-label={bare ? 'Show the controls' : 'Full screen'}
          aria-pressed={bare}
          onPointerDown={(e) => {
            const { clientX: x, clientY: y, pointerId, currentTarget } = e
            if (!e.isPrimary) return
            clearTimeout(down.current.timer)
            const n = bare || !verses ? -1 : (scene.current?.at(x, y) ?? -1)
            down.current = { x, y, held: false, timer: 0 }
            if (n >= 0)
              down.current.timer = window.setTimeout(() => {
                down.current.held = true
                currentTarget.setPointerCapture(pointerId)
                look(n)
              }, 190)
          }}
          onPointerMove={(e) => {
            const d = down.current
            // While it looks for an ayah it neither pulls the surah aside nor closes the screen.
            if (d.held) {
              e.stopPropagation()
              if (touch.current >= 0) look(scene.current?.at(e.clientX, e.clientY) ?? -1)
            } else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9) clearTimeout(d.timer)
          }}
          onPointerUp={() => drop(true)}
          onPointerCancel={() => drop(false)}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => e.key === 'Escape' && bare && onBare()}
          onClick={(e) => {
            // A pull that ended here is not a tap. From the keyboard there is no place, so no petal either.
            if (e.detail && (down.current.held || Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 9)) return
            const n = e.detail && !bare ? (scene.current?.at(e.clientX, e.clientY) ?? -1) + 1 : 0
            const s = n ? startOf(n) : undefined
            if (s === undefined) onBare()
            else onSeek(s / 1000 + 0.02)
          }}
        />
        {children}
      </div>
    </>
  )
}
