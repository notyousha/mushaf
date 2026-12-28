import { getAudio } from '../db/audio'
import { directUrl } from '../player/directHost'
import { exactClock, seekTable } from '../player/exact'

type Sound = { reciter: string; surah: number; url: string | null; fallbackUrl?: string | null }

/** ms: a recording that has not begun by then is given up on. */
const PATIENT = 9000

/** Plays one piece of a recording, apart from the app's own player: an ayah out of a whole night. The saved copy is used when there is one. */
export function createClip() {
  const el = new Audio()
  // Four of the years cannot be opened part way without their table (exact.ts).
  const clock = exactClock(el)
  el.preload = 'auto'
  let key = ''
  let blob = ''
  /** Goes up whenever something else is asked for: what was playing then ends as not finished. */
  let turn = 0
  let loading: Promise<boolean> = Promise.resolve(false)

  const open = async (x: Sound, mine: number): Promise<boolean> => {
    const saved = await getAudio(x.reciter, x.surah).catch(() => null)
    if (mine !== turn) return false
    clock.clear()
    if (blob) URL.revokeObjectURL(blob)
    blob = saved ? URL.createObjectURL(saved) : ''
    for (const src of [blob, x.url && directUrl(x.url), x.url, x.fallbackUrl]) {
      if (!src) continue
      const ok = await new Promise<boolean>((done) => {
        const end = (v: boolean) => {
          clearTimeout(late)
          el.onloadedmetadata = el.onerror = null
          done(v)
        }
        const late = setTimeout(() => end(false), PATIENT)
        el.onloadedmetadata = () => end(true)
        el.onerror = () => end(false)
        el.src = src
        el.load()
      })
      if (mine !== turn) return false
      if (!ok) continue
      const table = await seekTable(x.reciter, x.surah, saved ?? undefined).catch(() => null)
      if (mine !== turn) return false
      if (table) clock.use(table, saved ?? x.url ?? src)
      return true
    }
    key = ''
    return false
  }

  const clip = {
    /** Call from a tap: an iPhone lets a sound start by itself later only when this one has been started by a finger. */
    unlock() {
      el.muted = true
      void Promise.resolve(el.play()).catch(() => {}).finally(() => {
        el.pause()
        el.muted = false
      })
    },
    load(x: Sound): Promise<boolean> {
      const k = `${x.reciter}/${x.surah}`
      if (k === key) return loading
      key = k
      const mine = ++turn
      el.pause()
      return (loading = open(x, mine))
    },
    /** Goes to the place in silence, so that it is ready the moment it is wanted. */
    cue(from: number) {
      if (el.paused && el.readyState > 0 && Math.abs(el.currentTime - from) > 0.02) el.currentTime = from
    },
    /** From `from` to `to` (seconds; none: the end). True once it has been heard to its end, false when it was stopped or never came. */
    async play(from: number, to?: number): Promise<boolean> {
      if (!(await loading)) return false
      const mine = ++turn
      clip.cue(from)
      try {
        await el.play()
      } catch {
        return false
      }
      return new Promise((done) => {
        let moved = performance.now()
        let at = el.currentTime
        const tick = setInterval(() => {
          const now = performance.now()
          if (el.currentTime !== at) {
            at = el.currentTime
            moved = now
          }
          const over = el.ended || (to !== undefined && at >= to)
          if (!over && mine === turn && !el.paused && now - moved < PATIENT) return
          clearInterval(tick)
          // Another piece has the element now: it is not this one's to stop.
          if (mine === turn) el.pause()
          done(over && mine === turn)
        }, 15)
      })
    },
    stop() {
      turn++
      el.pause()
    },
    time: () => el.currentTime,
    dispose() {
      clip.stop()
      key = ''
      el.removeAttribute('src')
      el.load()
      if (blob) URL.revokeObjectURL(blob)
      blob = ''
    },
  }
  return clip
}
export type Clip = ReturnType<typeof createClip>
