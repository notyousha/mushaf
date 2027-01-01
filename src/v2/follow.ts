/**
 * Following a recitation word by word: which boundary the audio has passed, and where to seek for a word.
 */

/** Index of the last entry of `sorted` at or before `ms`, or -1. */
export function lastAtOrBefore(sorted: number[], ms: number): number {
  let lo = 0
  let hi = sorted.length - 1
  let i = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid] <= ms) {
      i = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return i
}

/**
 * Where to seek, in seconds, to start a word that begins at `startMs`. A little past the start: the media
 * clock reads back as a float (5.96 s comes back as 5959.999... ms), and landing exactly on the boundary
 * put the bubble on the word before.
 */
export const seekFor = (startMs: number) => (startMs + 20) / 1000

/** A surah's times: each ayah, and when each of its words begins (ms). */
export type Verses = [number, number[]][]
export const startOf = (verses: Verses, a: number) => verses.find(([n]) => n === a)?.[1][0] ?? null
/** A recording opens up to a quarter of a second before the place asked for (exact.ts): until then, it is at the word asked for. */
export const settled = (ms: number, asked: number) => (ms < asked && asked - ms < 400 ? asked : ms)
