import type { ReciteEvent } from '../recite/events'
import type { Stuck } from './stuck'

/** ms: the word listener silent this long, the other one is believed. */
const ALONE = 4000

/**
 * What the listener reports, told to `stuck`. The screen and the test on real recitations (tests/fath-real.test.ts) both
 * go through here. `away` is called when the reader has gone off into another place and is to be brought back.
 */
export function createHearing(stuck: Stuck, away: () => void) {
  let saidAt = -Infinity
  const slips = new Map<string, string>()
  return (e: ReciteEvent, now: number) => {
    if (e.type === 'level') stuck.level(e.db, now)
    else if (e.type === 'said') {
      saidAt = now
      stuck.heard(e.key)
    } else if (e.type === 'position') {
      // This listener can show a place a few words on, and then the wrong word would be said: only when it is alone.
      if (e.state === 'locked' && e.key && now - saidAt > ALONE) stuck.reached(e.key)
    } else if (e.type === 'moved') {
      // One like verse has led into another: the word that was missed is due.
      stuck.strayed()
      away()
    } else if (e.type === 'mistake') {
      // A vowel is told at the end: it is not a reason to stop somebody.
      if (e.kind === 'harakat' || e.kind === 'added') return
      if (e.status === 'confirmed') {
        slips.set(e.id, e.key)
        stuck.slip(e.key)
      } else if (e.status !== 'due') stuck.mended(slips.get(e.id) ?? e.key)
    }
  }
}
export type Hearing = ReturnType<typeof createHearing>
