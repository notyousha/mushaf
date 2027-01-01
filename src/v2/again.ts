import { useSyncExternalStore } from 'react'
import { lsKey, lsPut } from '../storage/ns'
import { startOf, type Verses } from './AyahStage'
import { onPlayTime, playTime, quiet } from './playTime'

/**
 * Ayahs gone over again: from one to another, so many times (nought: until it is ended), and how many are done. With
 * `turn`, each is followed by the reader's own: the same ayahs once more in silence, exactly as long as he took, the
 * words still lit (`mine`). Kept outside the player's screen: whoever repeats an ayah goes on to the Mushaf to read along.
 */
export type Again = { from: number; to: number; times: number; done: number; turn?: boolean; mine?: boolean }
/** What is gone over: whose recording of which surah, its times, and how to ask for a place in it (seconds). */
type Source = { key: string; verses: Verses; clock: () => number; seek: (s: number) => void }

const TURN = lsKey('v2-again-turn')
let now: Again | null = null
let src: Source | null = null
/** When the recording was last sent somewhere from here. */
let moved = 0
/** Where it was at the last look, and when that was. */
let last = { ms: 0, at: 0 }
let timer: ReturnType<typeof setInterval> | undefined
let off: (() => void) | undefined
const subs = new Set<() => void>()

function put(x: Again | null) {
  now = x
  quiet.mute(!!x?.mine)
  if (x && timer === undefined) {
    // Every 50 ms, so that the way back is taken before the next ayah's first word; and with the recording's own ticks,
    // which still come when the screen is off and timers are held back.
    timer = setInterval(look, 50)
    off = onPlayTime(look)
  } else if (!x) {
    clearInterval(timer)
    off?.()
    timer = off = undefined
  }
  subs.forEach((f) => f())
}

function to(ms: number) {
  moved = Date.now()
  last = { ms, at: moved }
  src!.seek(ms / 1000 + 0.02)
}

function look() {
  if (!now || !src) return
  const s = startOf(src.verses, now.from)
  const d = playTime().d
  const e = startOf(src.verses, now.to + 1) ?? (d > 0 ? d * 1000 - 250 : null)
  if (s === null || e === null) return
  const ms = src.clock() * 1000
  const at = Date.now()
  const since = at - moved
  // A phone that is busy, or its screen off, looks late: past the end, but no further than the time gone by (at twice the speed, at most).
  const late = last.ms < e && ms - last.ms < (at - last.at) * 2.2 + 400
  last = { ms, at }
  // Someone has gone elsewhere. Just asked to go there, a slow recording still gives the place it was at.
  if (ms < s - 1500 || (ms > e + 1500 && !late)) return since > 4000 ? put(null) : undefined
  // Nor is the same end counted twice while it goes back.
  if (ms < e - 60 || since < 400) return
  if (now.turn && !now.mine) put({ ...now, mine: true })
  else if (now.times && now.done + 1 >= now.times) return put(null)
  else {
    // Back first, and then the sound: the last of the silent ayah would be heard.
    to(s)
    return put({ ...now, done: now.done + 1, mine: false })
  }
  to(s)
}

/** Begins, changes or (null) ends it. What is asked for from elsewhere in the surah begins at its first ayah. */
export function setAgain(x: Again | null, from?: Source) {
  if (from) src = from
  if (x && src) {
    last = { ms: src.clock() * 1000, at: Date.now() }
    const s = startOf(src.verses, x.from)
    const e = startOf(src.verses, x.to + 1)
    const ms = src.clock() * 1000
    if (s !== null && (ms < s || (e !== null && ms >= e))) to(s)
  }
  put(x && { ...x, turn: turn(), mine: turn() && x.mine })
}
/** The player is open again: places are asked for through it, which draws them at once. */
export const steer = (key: string, clock: Source['clock'], seek: Source['seek']) => void (src?.key === key && (src = { ...src, clock, seek }))
/** Another recording, or none: what was gone over in the last one is over. */
export const only = (key: string) => void (now && src?.key !== key && put(null))

const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f))
export const useAgain = () => useSyncExternalStore(subscribe, () => now)
const turn = () => localStorage.getItem(TURN) === '1'
export const useTurn = () => useSyncExternalStore(subscribe, turn)
export function setTurn(on: boolean) {
  lsPut(TURN, on ? '1' : '0')
  if (now) put({ ...now, turn: on, mine: on && now.mine })
  else subs.forEach((f) => f())
}
