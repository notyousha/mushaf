/**
 * Turns what the listener reports, word by word, into whole readings of an ayah: read rightly, or with these slips.
 * An ayah was read rightly only when every word of it was said and no slip of it stands. Going back a few words to mend
 * a slip takes it back; starting the ayah over does not, the first try is on record.
 */
export type ReadDone = (ref: string, words: number[], vowels: number[]) => void
type Slips = Map<string, { w: number; vowel: boolean }>
type Pass = { ref: string; of: number; said: Set<number>; last: number; slips: Slips }

const split = (key: string) => {
  const i = key.lastIndexOf(':')
  return [key.slice(0, i), Number(key.slice(i + 1))] as const
}

export function createReadings(done: ReadDone) {
  let now: Pass | null = null
  /** The ayah before, kept until the next is under way: the judge settles a slip a few words late. */
  let before: Pass | null = null
  let given = ''
  /** Slips in ayahs not begun: one left out whole, or the first word of the next. */
  const loose = new Map<string, Slips>()

  const slipped = (ref: string, slips: Slips) => {
    const all = [...slips.values()]
    const of = (vowel: boolean) => [...new Set(all.filter((x) => x.vowel === vowel).map((x) => x.w))].sort((a, b) => a - b)
    const words = of(false)
    done(ref, words, of(true).filter((w) => !words.includes(w)))
  }
  const give = (p: Pass | null) => {
    if (!p) return
    given = p.ref
    if (p.slips.size) slipped(p.ref, p.slips)
    else if (p.said.size >= p.of) done(p.ref, [], [])
  }

  /** Is this word the ayah begun again, not a step back to mend one? */
  const again = (p: Pass, w: number) => w <= 2 && ((p.said.size >= p.of && w <= p.last && (w < p.last || p.of === 1)) || (p.slips.size > 0 && w + 1 < p.last))

  return {
    said(key: string, of: number) {
      const [ref, w] = split(key)
      if (!now || now.ref !== ref || again(now, w)) {
        give(before)
        before = now
        now = { ref, of, said: new Set(), last: 0, slips: loose.get(ref) ?? new Map() }
        loose.delete(ref)
      }
      now.said.add(w)
      now.last = w
      if (before && now.said.size >= 3) {
        give(before)
        before = null
      }
    },
    slip(id: string, key: string, vowel: boolean) {
      const [ref, w] = split(key)
      const slip = { w, vowel }
      if (now?.ref === ref && (before?.ref !== ref || w <= now.last)) now.slips.set(id, slip)
      else if (before?.ref === ref) before.slips.set(id, slip)
      else if (given === ref) slipped(ref, new Map([[id, slip]]))
      else loose.set(ref, (loose.get(ref) ?? new Map()).set(id, slip))
    },
    /** Said again, and well. In an ayah begun again that is the new reading: the slip of the first one stays. */
    mended(id: string) {
      const x = now?.slips.get(id)
      if (now && x && !again(now, x.w)) now.slips.delete(id)
      for (const s of loose.values()) s.delete(id)
    },
    /** The listener was mistaken: there was no slip. */
    withdrawn(id: string) {
      for (const s of [now?.slips, before?.slips, ...loose.values()]) s?.delete(id)
    },
    /** The reader says these words were no mistake. */
    excuse(keys: string[]) {
      for (const k of keys) {
        const [ref, w] = split(k)
        for (const s of [now?.ref === ref ? now.slips : null, before?.ref === ref ? before.slips : null, loose.get(ref)]) for (const [id, x] of s ?? []) if (x.w === w) s!.delete(id)
      }
    },
    /** The microphone is off, or the page is left: what was begun is settled. */
    end() {
      give(before)
      give(now)
      for (const [ref, s] of loose) if (s.size) slipped(ref, s)
      before = now = null
      given = ''
      loose.clear()
    },
  }
}
