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

/** The reader stopped at this ayah: next time begins on the one after it, and on its page. */
export async function stoppedAt(ref: string) {
  const next = ayahAfter(ref)
  const page = await pageForKey(`${next}:1`)
  lsPut(LAST_AYAH_KEY, next)
  lsPut(LAST_READ_KEY, String(page))
  return next
}
