import { useEffect, useRef } from 'react'
import { timedReader } from '../mushaf/data'
import { lastAtOrBefore } from './follow'
import { LAST_AYAH_KEY, goesOn, placeAt, stoppedAt } from './stopped'

/** Listening on from the place kept (Home's card, the player) moves it along, as following in the Mushaf does there. */
export function useHeardPlace(on: boolean, reciter: string | undefined, surah: number | undefined, clock: () => number) {
  const followed = useRef(0)
  useEffect(() => {
    if (!on || !reciter || !surah) return
    let live = true
    let id = 0
    void timedReader([reciter], surah, 1).then((t) => {
      if (!live || !t) return
      const starts = t.rows.map(([, at]) => at[0])
      let last = ''
      const look = () => {
        const a = t.rows[lastAtOrBefore(starts, clock() * 1000)]?.[0]
        const ref = `${surah}:${a}`
        if (!a || ref === last) return
        last = ref
        if (!goesOn(ref, localStorage.getItem(LAST_AYAH_KEY), followed.current)) return
        followed.current = surah
        // An ayah paused in is begun again; the last of the surah is as good as done.
        void (a === t.rows[t.rows.length - 1][0] ? stoppedAt(ref) : placeAt(ref)).catch(() => {})
      }
      look()
      id = window.setInterval(look, 1000)
    })
    return () => {
      live = false
      clearInterval(id)
    }
  }, [on, reciter, surah, clock])
}
