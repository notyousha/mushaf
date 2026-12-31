import { useEffect, useRef } from 'react'
import { ayahsOfSurah, loadLayout, loadTimings } from '../mushaf/data'
import { lightAt, sunAt } from './above'
import { drawRose, lengthsOf, roseOf, type Rose } from './rose'
import { useTheme } from './theme'

const MAKKAH = [21.4225, 39.8262] as const
/** The drawings already worked out, by reciter and surah: a list is scrolled up and down. */
const known = new Map<string, Rose>()

/**
 * From the times the app already keeps for this reciter; a surah without them goes by its words. Never asked of another
 * server surah by surah, as the player may do: a list scrolled through would ask for all of them.
 */
async function roseFor(reciter: string, surah: number): Promise<Rose> {
  const key = `${reciter}:${surah}`
  const had = known.get(key)
  if (had) return had
  const [layout, times] = await Promise.all([loadLayout(), loadTimings(reciter).catch(() => null)])
  const rose = roseOf(lengthsOf(ayahsOfSurah(layout, surah).map((a) => a.text), (times?.surahs[String(surah)] as [number, number[]][] | undefined) ?? null, 0))
  known.set(key, rose)
  return rose
}

/** The surah as the player draws it, small, beside its name: a petal for each ayah. Drawn once it comes near the screen. */
export function SurahMark({ reciter, surah }: { reciter: string; surah: number }) {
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
          (rose) => {
            const g = live && canvas.getContext('2d')
            if (!g) return
            const size = canvas.clientWidth * Math.min(devicePixelRatio || 1, 3)
            canvas.width = canvas.height = Math.round(size)
            // A petal of the outer ring stands a little past RMAX.
            const z = size / 296
            g.setTransform(z, 0, 0, z, size / 2, size / 2)
            drawRose(g, rose, lightAt(sunAt(Date.now(), MAKKAH[0], MAKKAH[1]).el, light), light, -1, 0, -1, () => 0, 2.2)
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
  }, [reciter, surah, light])
  return <canvas ref={cv} className="sh-mark" aria-hidden="true" />
}
