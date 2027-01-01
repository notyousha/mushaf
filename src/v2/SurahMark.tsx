import { useLayoutEffect, useRef } from 'react'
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
async function dataFor(reciter: string) {
  return Promise.all([loadLayout(), loadTimings(reciter).catch(() => null)])
}
function roseFor([layout, times]: Awaited<ReturnType<typeof dataFor>>, reciter: string, surah: number): Rose {
  const key = `${reciter}:${surah}`
  const had = known.get(key)
  if (had) return had
  const rose = roseOf(lengthsOf(ayahsOfSurah(layout, surah).map((a) => a.text), (times?.surahs[String(surah)] as [number, number[]][] | undefined) ?? null, 0))
  known.set(key, rose)
  return rose
}

/** Finished drawings, to be laid down again when a list is come back to; the oldest goes first. All 114 of one reciter stay, and some. */
const done = new Map<string, HTMLCanvasElement>()
const KEEP = 150
/** Those still to be drawn, what is on the screen first: as many in a frame as fit in `SEEN` or `SLICE` ms, so the slide and the scroll keep their own time. */
const queue = new Map<() => void, HTMLCanvasElement>()
const SLICE = 6
const SEEN = 12
let going = 0
function next() {
  going = 0
  const from = performance.now()
  const seen = [...queue].filter(([, c]) => {
    const r = c.getBoundingClientRect()
    return r.bottom > 0 && r.top < innerHeight
  })
  for (const [job] of seen.length ? seen : queue) {
    queue.delete(job)
    job()
    if (performance.now() - from > (seen.length ? SEEN : SLICE)) break
  }
  // What is in sight does not wait for the next picture of the page: on a slow phone that is a long while.
  if (queue.size) going = seen.length ? window.setTimeout(next) : requestAnimationFrame(next)
}

/**
 * The surah as the player draws it: a petal for each ayah, gold as far as he has been heard (`heard`, 0 to 1), an outline beyond.
 * Drawn as soon as its row is there, not when it is scrolled to. `size` is its width in the styles, for a row not laid out yet.
 */
export function SurahMark({ reciter, surah, heard = 0, className = '', size: wide = 48 }: { reciter: string; surah: number; heard?: number; className?: string; size?: number }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const light = useTheme() === 'light'
  useLayoutEffect(() => {
    const canvas = cv.current
    if (!canvas || typeof IntersectionObserver === 'undefined') return
    let live = true
    const { el } = sunAt(Date.now(), MAKKAH[0], MAKKAH[1])
    const size = Math.round(wide * Math.min(devicePixelRatio || 1, 3))
    const key = [reciter, surah, light, heard, size, className, Math.round(el / 6)].join()
    /** Kept off the graphics chip: there every canvas is a layer of its own, and a list of them slows the whole page. */
    const sheet = (c: HTMLCanvasElement) => {
      c.width = c.height = size
      return c.getContext('2d', { willReadFrequently: true })
    }
    const had = done.get(key)
    if (had) return void sheet(canvas)?.drawImage(had, 0, 0)
    let job: (() => void) | null = null
    void dataFor(reciter).then(
      (data) => {
        if (!live) return
        queue.set(
          (job = () => {
            // Worked out in its turn: all 114 at once held the whole page up before the first was drawn.
            const rose = roseFor(data, reciter, surah)
            const g = sheet(canvas)
            if (!g) return
            // A petal of the outer ring stands a little past RMAX.
            const z = size / 296
            const [at, part] = heard ? reached(rose, heard) : [-1, 0]
            g.setTransform(z, 0, 0, z, size / 2, size / 2)
            drawRose(g, rose, lightAt(el, light), light, at, part, -1, () => 0, className ? 1.5 : 2.2)
            const copy = document.createElement('canvas')
            sheet(copy)?.drawImage(canvas, 0, 0)
            done.set(key, copy)
            if (done.size > KEEP) done.delete(done.keys().next().value!)
          }),
          canvas,
        )
        going ||= requestAnimationFrame(next)
      },
      () => {},
    )
    return () => {
      live = false
      if (job) queue.delete(job)
    }
  }, [reciter, surah, light, heard, className, wide])
  return <canvas ref={cv} className={`sh-mark ${className}`} aria-hidden="true" />
}
