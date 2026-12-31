import { useEffect, useRef } from 'react'
import { ayahsOfSurah, loadLayout, loadTimings } from '../mushaf/data'
import { lightAt, sunAt } from './above'
import { drawRose, lengthsOf, reached, roseOf, type Rose } from './rose'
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

/** Finished drawings, to be laid down again when a list is come back to; the oldest goes first. */
const done = new Map<string, HTMLCanvasElement>()
/** Those still to be drawn, one in a frame: a screenful at once would hold up the slide it comes in with. */
const queue = new Set<() => void>()
let going = 0
function next() {
  going = 0
  const [job] = queue
  if (!job) return
  queue.delete(job)
  job()
  if (queue.size) going = requestAnimationFrame(next)
}

/** The surah as the player draws it: a petal for each ayah, gold as far as he has been heard (`heard`, 0 to 1), an outline beyond. Drawn once it comes near the screen. */
export function SurahMark({ reciter, surah, heard = 0, className = '' }: { reciter: string; surah: number; heard?: number; className?: string }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const light = useTheme() === 'light'
  useEffect(() => {
    const canvas = cv.current
    if (!canvas || typeof IntersectionObserver === 'undefined') return
    let job: (() => void) | null = null
    let live = true
    const show = (rose: Rose) => {
      if (!live || !canvas.clientWidth) return
      const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 3))
      const { el } = sunAt(Date.now(), MAKKAH[0], MAKKAH[1])
      const key = [reciter, surah, light, heard, size, className, Math.round(el / 6)].join()
      canvas.width = canvas.height = size
      // Kept off the graphics chip: there every canvas is a layer of its own, and a list of them slows the whole page.
      const g = canvas.getContext('2d', { willReadFrequently: true })
      if (!g) return
      const had = done.get(key)
      if (had) return g.drawImage(had, 0, 0)
      // A petal of the outer ring stands a little past RMAX.
      const z = size / 296
      const [at, part] = heard ? reached(rose, heard) : [-1, 0]
      g.setTransform(z, 0, 0, z, size / 2, size / 2)
      drawRose(g, rose, lightAt(el, light), light, at, part, -1, () => 0, className ? 1.5 : 2.2)
      const copy = document.createElement('canvas')
      copy.width = copy.height = size
      copy.getContext('2d', { willReadFrequently: true })?.drawImage(canvas, 0, 0)
      done.set(key, copy)
      if (done.size > 60) done.delete(done.keys().next().value!)
    }
    const seen = new IntersectionObserver(
      ([x]) => {
        if (!x.isIntersecting) return
        seen.disconnect()
        void roseFor(reciter, surah).then(
          (rose) => {
            if (!live) return
            queue.add((job = () => show(rose)))
            going ||= requestAnimationFrame(next)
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
      if (job) queue.delete(job)
    }
  }, [reciter, surah, light, heard, className])
  return <canvas ref={cv} className={`sh-mark ${className}`} aria-hidden="true" />
}
