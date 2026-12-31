import { useEffect, useRef } from 'react'
import { ayahsOfSurah, loadLayout, loadTimings } from '../mushaf/data'
import { lightAt, sunAt } from './above'
import { drawRose, lengthsOf, roseOf, type Rose } from './rose'
import { useTheme } from './theme'

const MAKKAH = [21.4225, 39.8262] as const
/** The drawings already worked out, by reciter and surah: a list is scrolled up and down. */
type Times = [number, number[]][] | null
const known = new Map<string, { rose: Rose; times: Times }>()

/**
 * From the times the app already keeps for this reciter; a surah without them goes by its words. Never asked of another
 * server surah by surah, as the player may do: a list scrolled through would ask for all of them.
 */
async function roseFor(reciter: string, surah: number): Promise<{ rose: Rose; times: Times }> {
  const key = `${reciter}:${surah}`
  const had = known.get(key)
  if (had) return had
  const [layout, times] = await Promise.all([loadLayout(), loadTimings(reciter).catch(() => null)])
  const verses = (times?.surahs[String(surah)] as Times | undefined) ?? null
  const it = { rose: roseOf(lengthsOf(ayahsOfSurah(layout, surah).map((a) => a.text), verses, 0)), times: verses }
  known.set(key, it)
  return it
}

/** The surah as the player draws it: a petal for each ayah, filled as far as `seconds` where that is known. Drawn once it comes near the screen. */
export function SurahMark({ reciter, surah, seconds = 0, className = '' }: { reciter: string; surah: number; seconds?: number; className?: string }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const light = useTheme() === 'light'
  useEffect(() => {
    const canvas = cv.current
    if (!canvas || typeof IntersectionObserver === 'undefined') return
    let live = true
    const seen = new IntersectionObserver(
      ([x]) => {
        if (!x.isIntersecting) return
        seen.disconnect()
        void roseFor(reciter, surah).then(
          ({ rose, times }) => {
            const g = live && canvas.getContext('2d')
            if (!g) return
            const size = canvas.clientWidth * Math.min(devicePixelRatio || 1, 3)
            canvas.width = canvas.height = Math.round(size)
            // A petal of the outer ring stands a little past RMAX.
            const z = size / 296
            const at = seconds && times ? times.filter(([, s]) => s[0] <= seconds * 1000).length - 1 : -1
            g.setTransform(z, 0, 0, z, size / 2, size / 2)
            drawRose(g, rose, lightAt(sunAt(Date.now(), MAKKAH[0], MAKKAH[1]).el, light), light, at, 0, -1, () => 0, className ? 1.3 : 2.2)
          },
          () => {},
        )
      },
      { rootMargin: '200px' },
    )
    seen.observe(canvas)
    return () => {
      live = false
      seen.disconnect()
    }
  }, [reciter, surah, light, seconds, className])
  return <canvas ref={cv} className={`sh-mark ${className}`} aria-hidden="true" />
}
