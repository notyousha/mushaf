import { useEffect, useRef, useState } from 'react'

/** Words read out from `from` to `to` (ms; none: to the end of the recording), `left` times; `stop`: then the reciter is stopped, or else goes on as normal. */
export type Replay = { ayah: string; from: number; to?: number; left: number; stop?: boolean }

/** `end`: where the recording ends (ms), 0 while that is not known. */
export function useReplay(ms: number, surah: number | null, seek: (s: number) => void, pause: () => void, end = 0) {
  const [repeat, set] = useState<Replay | null>(null)
  // A recording sent back to `from` goes on naming the place it left until its sound comes. Past the end, that ended the
  // replay before it began, and the reciter read on.
  const begun = useRef(false)
  const setRepeat = (r: Replay | null) => {
    begun.current = false
    set(r)
  }
  useEffect(() => {
    if (!repeat || surah !== Number(repeat.ayah.split(':')[0])) return
    // The last ayah ends a moment before the file does, or the next surah would begin.
    const to = repeat.to ?? (end > 0 ? end - 250 : Infinity)
    if (ms < to) begun.current = true
    else if (!begun.current) return
    else if (repeat.left > 1) {
      seek(repeat.from / 1000)
      setRepeat({ ...repeat, left: repeat.left - 1 })
    } else {
      if (repeat.stop) pause()
      setRepeat(null)
    }
  }, [ms, repeat, surah, end])
  // The page is left in the middle of the words: nothing would be there to stop the reciter.
  const last = useRef({ repeat, pause })
  last.current = { repeat, pause }
  useEffect(() => () => void (last.current.repeat?.stop && last.current.pause()), [])
  return [repeat, setRepeat] as const
}
