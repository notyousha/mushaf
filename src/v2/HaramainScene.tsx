import { ramadanNight } from './haramain'
import { tiltNow, useTilting } from './tilt'
import { playTime } from './playTime'
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { listener } from './listen'
import { mountScene, type Scene } from './scene'
import { type Place } from './mark'
import type { Player } from './screens/common'
import { liveScenes, useTheme } from './theme'

/**
 * The live scene behind a hero or a card (scene.ts). Where WebGL is missing it shows a still picture of the same
 * scene. One frame, no motion, under Reduce Motion.
 *
 * Given the player, the scene answers the recitation with its real loudness and pitch (listen.ts).
 */
export function HaramainScene({
  world,
  place,
  player,
  pulse,
  foot,
  day: lit,
  handle,
  finished,
}: {
  world: Place
  place: 'hero' | 'card'
  player?: Player
  pulse?: (t: number) => number
  foot?: number
  /** Lit by day or night regardless of the theme (a recording's own prayer time). */
  day?: boolean
  /** Surahs heard to their end, for the sky of stars. */
  finished?: ReadonlySet<number>
  /** For a finger that drags the scene from one place to the next. */
  handle?: MutableRefObject<Scene | null>
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const live = useRef({ player, pulse, finished })
  live.current = { player, pulse, finished }
  const first = useRef(world)
  const theme = useTheme() === 'light'
  const day = lit ?? theme
  const firstDay = useRef(day)
  first.current = world
  firstDay.current = day
  const [picture, setPicture] = useState(false)
  useTilting()

  useEffect(() => {
    if (!host.current) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ear = still ? null : listener()
    const box = host.current
    let losses = 0
    let when = 0
    let again = 0
    // Drawn anew once the app is in view; the still picture stands there meanwhile, and for good if it keeps being taken.
    const lost = () => {
      scene.current?.destroy()
      scene.current = null
      if (handle) handle.current = null
      setPicture(true)
      if (performance.now() - when > 60000) losses = 0
      when = performance.now()
      if (++losses > 4) return
      clearTimeout(again)
      again = window.setTimeout(revive, 300 * 2 ** (losses - 1))
    }
    const revive = () => {
      document.removeEventListener('visibilitychange', revive)
      if (document.hidden) document.addEventListener('visibilitychange', revive)
      else start()
    }
    const start = () => {
      scene.current?.destroy()
      scene.current = null
      try {
        scene.current = mountScene(box, {
          world: first.current,
          day: firstDay.current,
          foot,
          still,
          place,
          onLost: lost,
          sound: ear
            ? {
                read: () => {
                  const p = live.current.player
                  const playing = !!p?.playing
                  return { playing, ...ear.read(p?.now?.view.url, playing, p?.clock() ?? 0, playTime().d || 0) }
                },
                rest: () => {},
              }
            : undefined,
          pulse: (t) => live.current.pulse?.(t) ?? 0,
          lean: tiltNow,
          lanterns: ramadanNight('mk') !== null,
          finished: () => live.current.finished ?? new Set(),
          shade: () => !!live.current.player?.playing,
        })
      } catch (e) {
        console.warn('Haramain scene', e)
      }
      setPicture(!scene.current)
      if (handle) handle.current = scene.current
      dispatchEvent(new Event('hr-scene'))
    }
    // Shaders and points take the page a moment: not in the middle of the slide that brings this screen.
    const root = document.documentElement
    const wait = new MutationObserver(() => {
      if (root.dataset.nav) return
      wait.disconnect()
      start()
    })
    if (root.dataset.nav) wait.observe(root, { attributeFilter: ['data-nav'] })
    else start()
    return () => {
      wait.disconnect()
      clearTimeout(again)
      document.removeEventListener('visibilitychange', revive)
      scene.current?.destroy()
      scene.current = null
      if (handle) handle.current = null
      ear?.close()
    }
  }, [place, handle])
  useEffect(() => scene.current?.setWorld(world), [world])
  useEffect(() => scene.current?.setDay(day), [day])
  // For the theme sweep in WebKit, which cannot photograph the live scene.
  useEffect(() => {
    const show = (light: boolean) => (host.current && scene.current ? { host: host.current, picture: scene.current.picture(lit ?? light) } : null)
    liveScenes.add(show)
    return () => void liveScenes.delete(show)
  }, [lit])
  const stars = finished?.size
  useEffect(() => scene.current?.relight(), [stars])
  // Another surah: a leaf of the gate's Quran turns.
  const surah = player?.now?.view.surah
  const was = useRef(surah)
  useEffect(() => {
    if (was.current && surah && was.current !== surah) scene.current?.turn()
    was.current = surah
  }, [surah])

  return (
    <div
      ref={host}
      className={`hr-scene hr-scene-${place}${picture ? ' hr-scene-still' : ''}`}
      style={picture ? { backgroundImage: `url(${import.meta.env.BASE_URL}scene-${world}-${day ? 'day' : 'night'}.webp)` } : undefined}
      aria-hidden="true"
    />
  )
}
