import { useEffect, useRef } from 'react'
import { mountScene, type Scene } from './scene'

/**
 * The Haramain point cloud behind a hero or a card (scene.ts). Where WebGL is missing it draws nothing and
 * the page's own gradient shows. Still, one frame, under Reduce Motion and on cards.
 *
 * The ground ripples while a recitation is playing. It cannot follow the audio's loudness: the player's
 * audio element deliberately has no crossOrigin (engine.ts), and routing it through a Web Audio analyser
 * would silence every cross-origin stream and can stop playback on a locked iPhone. So it shows only
 * what is known, playing or not, rather than a made-up level.
 */
export function HaramainScene({ city, place, playing = false, pulse }: { city: 'mk' | 'md'; place: 'hero' | 'card'; playing?: boolean; pulse?: (t: number) => number }) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const live = useRef({ playing, pulse })
  live.current = { playing, pulse }
  const first = useRef(city)

  useEffect(() => {
    if (!host.current) return
    const still = place === 'card' || matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      scene.current = mountScene(host.current, {
        city: first.current,
        still,
        place,
        level: () => (live.current.playing ? 1 : 0),
        pulse: (t) => live.current.pulse?.(t) ?? 0,
      })
    } catch (e) {
      console.warn('Haramain scene', e)
    }
    return () => {
      scene.current?.destroy()
      scene.current = null
    }
  }, [place])
  useEffect(() => scene.current?.setCity(city), [city])

  return <div ref={host} className={`hr-scene hr-scene-${place}`} aria-hidden="true" />
}
