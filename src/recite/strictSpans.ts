/** One reading of an ayah, or of part of it: the words said, and the seconds of the run they were said in. */
export type Span = { ref: string; first: number; last: number; from: number; to: number }

/** The first listener tells a word a moment after it is said; an ayah's first word may have begun this long before (s). */
const LEAD = 4

/** Cuts the words heard into readings of ayahs, each told once the next is under way or the microphone is off. */
export function createSpans(tell: (s: Span) => void) {
  let now: (Span & { at: number }) | null = null
  /** When the reading before was last heard: this one began after it, or thereabouts. */
  let before = 0
  const close = (to: number) => {
    if (now) {
      const { at, ...s } = now
      tell({ ...s, to: Math.max(to, s.from) })
      before = at
    }
    now = null
  }
  return {
    said(key: string, t: number) {
      const i = key.lastIndexOf(':')
      const ref = key.slice(0, i)
      const w = Number(key.slice(i + 1))
      // The ayah begun again, not a step back over a word or two.
      if (now && (now.ref !== ref || (w <= 2 && now.last > w + 2))) close(t)
      now ??= { ref, first: w, last: w, from: Math.max(0, before - 1.5, t - LEAD), to: t, at: t }
      now.first = Math.min(now.first, w)
      now.last = Math.max(now.last, w)
      now.at = t
    },
    end: (t: number) => close(t),
    clear() {
      now = null
      before = 0
    },
  }
}
