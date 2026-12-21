import { useEffect, useRef } from 'react'
import { listener } from './listen'
import { mountScene, type Scene } from './scene'
import type { Player } from './screens/common'
import { useTheme } from './theme'

/**
 * The Haramain scene behind a hero or a card (scene.ts). Where WebGL is missing it draws nothing and the
 * page's own gradient shows. Still, one frame, under Reduce Motion and on cards.
 *
 * Given the player, the hero answers the recitation: with its real level and beats when the audio comes from
 * our own Worker (listen.ts explains the copy it reads), and otherwise only with the fact that it is playing.
 */
export function HaramainScene({ city, place, player, pulse, lift, day: lit }: { city: 'mk' | 'md'; place: 'hero' | 'card'; player?: Player; pulse?: (t: number) => number; lift?: number; /** Lit by day or night regardless of the theme (a recording's own prayer time). */ day?: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const live = useRef({ player, pulse })
  live.current = { player, pulse }
  const first = useRef(city)
  const theme = useTheme() === 'light'
  const day = lit ?? theme
  const firstDay = useRef(day)

  useEffect(() => {
    if (!host.current) return
    const still = place === 'card' || matchMedia('(prefers-reduced-motion: reduce)').matches
    const ear = place === 'hero' ? listener() : null
    try {
      scene.current = mountScene(host.current, {
        city: first.current,
        day: firstDay.current,
        lift,
        still,
        place,
        sound: ear
          ? {
              read: (dt) => {
                const p = live.current.player
                const playing = !!p?.playing
                return { playing, ...ear.read(p?.now?.view.url, playing, p?.clock() ?? 0, p?.rate ?? 1, dt) }
              },
              rest: ear.rest,
            }
          : undefined,
        pulse: (t) => live.current.pulse?.(t) ?? 0,
      })
    } catch (e) {
      console.warn('Haramain scene', e)
    }
    return () => {
      scene.current?.destroy()
      scene.current = null
      ear?.close()
    }
  }, [place])
  useEffect(() => scene.current?.setCity(city), [city])
  useEffect(() => scene.current?.setDay(day), [day])

  return <div ref={host} className={`hr-scene hr-scene-${place}`} aria-hidden="true" />
}
