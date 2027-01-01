import { pageForKey } from '../mushaf/data'
import { lsKey, lsPut } from '../storage/ns'
import { meta } from './screens/common'

export const LAST_READ_KEY = lsKey('v2-last-read')
/** The ayah to begin from next ("18:57"), lit on Home and as the page opens. */
export const LAST_AYAH_KEY = lsKey('v2-last-ayah')

/** The ayah after this one; after the last of a surah, the next surah's first. */
export const ayahAfter = (ref: string) => {
  const [s, a] = ref.split(':').map(Number)
  return a < meta(s).ayahs ? `${s}:${a + 1}` : `${(s % 114) + 1}:1`
}

let asked = 0
/** Next time begins on this ayah, and on its page. */
export async function placeAt(next: string) {
  const mine = ++asked
  const page = await pageForKey(`${next}:1`)
  if (mine !== asked) return next
  lsPut(LAST_AYAH_KEY, next)
  lsPut(LAST_READ_KEY, String(page))
  dispatchEvent(new Event(PLACED))
  return next
}
/** Told to the window when the place has moved. */
export const PLACED = 'v2-placed'

/** The reader stopped at this ayah: next time begins on the one after it, and on its page. */
export const stoppedAt = (ref: string) => placeAt(ayahAfter(ref))

/** A word was recited: the place is that ayah once it is under way, and the one after it at its end (its last word may go unheard). */
export function recitedTo(key: string, of: number) {
  const [s, a, w] = key.split(':').map(Number)
  if (w >= of - 1 && w > of / 2) return stoppedAt(`${s}:${a}`)
  if (w >= 3) return placeAt(`${s}:${a}`)
}

const order = (ref: string) => {
  const [s, a] = ref.split(':').map(Number)
  return s * 1000 + a
}
/** Whether a recitation now at `ref` is the reader going on from their place, not another surah put on meanwhile. `followed`: the surah it last did so in. */
export function goesOn(ref: string, place: string | null, followed: number) {
  if (!place) return false
  const s = Number(ref.split(':')[0])
  return ref === place || ((s === followed || s === followed + 1) && order(ref) > order(place))
}
