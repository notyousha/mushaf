/**
 * Fath: knowing when a reader reciting from memory is stuck, and how much to give them.
 *
 * Pure and clocked from outside (every call takes the time in ms), so it is tested without a microphone. It is told
 * three things: how loud the microphone is, which words were heard, and which slips the listener is sure of. It answers
 * with a prompt, or null.
 *
 * A wrong interruption is worse than a late one. So it stays silent until the reader has begun, learns how long this
 * reader's own pauses are, and waits longer at the end of an ayah, where everyone breathes.
 */
export type Prompt = {
  /** Index in the passage of the first word to say. */
  at: number
  /** One past the last word to say. */
  to: number
  /** 1: the next word. 2: the next three. 3: the rest of the ayah, or a dozen words of a long one. */
  step: 1 | 2 | 3
  why: 'silent' | 'circling' | 'slip'
}

/** Seconds of silence before the first help. */
export const PATIENCE = { soon: 2, normal: 3, long: 5 } as const
export type Patience = keyof typeof PATIENCE

/** Words heard before any help: nobody is stuck before they have begun. */
const BEGUN = 2
/** Louder than the room by this much (dB) is a voice. */
const VOICE = 9
/** Going back a few words and coming to the same one again, this many times with nothing new, is looking for the next. */
const CIRCLES = 2
/** ms: the longest wait that a reader's own long pauses can earn. */
const MOST = 9000
const MOST_WORDS = 12
/** ms: more at the end of an ayah. */
const BREATH = 1500
/**
 * dB: below this it is a microphone still waking or a gate shut, and no room. Taken for the room, its quiet made the
 * faintest hiss after it a voice, and no help ever came (in Chrome, 28 December 2026).
 */
const DEAD = -75
/** ms of quiet before a reader going in circles is helped. */
const CAUGHT = 1200
/** ms of quiet before a slip is put right: never over the reader's own voice. */
const GAP = 600

export function createStuck(keys: readonly string[], patience: Patience = 'normal') {
  const index = new Map(keys.map((k, i) => [k, i]))
  const ayahOf = (i: number) => keys[i].slice(0, keys[i].lastIndexOf(':'))
  const endsAyah = (i: number) => i === keys.length - 1 || ayahOf(i) !== ayahOf(i + 1)
  const endOf = (i: number) => {
    while (!endsAyah(i)) i++
    return i + 1
  }

  /** The furthest word reached, and how many have been heard. */
  let last = -1
  let count = 0
  /**
   * The room's own noise (dB): falls to a quiet moment at once, and rises a third of a decibel a second. Any faster, and in
   * a long breath the reader's own voice became the room (36:8, 28 December 2026: helped while reciting). A room that
   * turns loud means no help for a while, never a wrong interruption.
   */
  let floor = -40
  let voiceAt = -1
  /** Silences this reader came back from by themselves, newest last. */
  const pauses: number[] = []
  let step: 0 | 1 | 2 | 3 = 0
  let speaking = false
  let circles = 0
  /** An earlier word has been said since the furthest one: one held long is reported many times, and is no return. */
  let back = false
  let slip = -1
  /** The word the reader was last helped to: said after help, it is not knowing it alone. */
  let helpedTo = -1

  const wait = () => {
    const sorted = [...pauses].sort((a, b) => a - b)
    const usual = sorted.length >= 4 ? sorted[Math.floor(sorted.length * 0.9)] * 1.5 : 0
    return Math.min(MOST, Math.max(PATIENCE[patience] * 1000, usual)) + (last >= 0 && endsAyah(last) ? BREATH : 0)
  }

  const give = (at: number, why: Prompt['why'], now: number): Prompt => {
    step = Math.min(3, step + 1) as 1 | 2 | 3
    const end = Math.min(endOf(at), at + MOST_WORDS)
    speaking = true
    circles = 0
    voiceAt = now
    helpedTo = at
    return { at, to: step === 1 ? at + 1 : step === 2 ? Math.min(at + 3, end) : end, step, why }
  }

  return {
    level(db: number, now: number) {
      if (speaking) return
      if (db < DEAD) return
      floor = db < floor ? db : floor + Math.min(0.03, db - floor)
      if (db < floor + VOICE) return
      // A silence the reader ended without help teaches how long theirs are. Under a third of a second is only a consonant.
      if (voiceAt >= 0 && step === 0 && count >= BEGUN && now - voiceAt > 350) {
        pauses.push(now - voiceAt)
        if (pauses.length > 30) pauses.shift()
      }
      voiceAt = now
    },

    /** A word was heard. One further on ends the trouble; an old one said again may be a search for the next. */
    heard(key: string) {
      const i = index.get(key)
      if (i === undefined || speaking) return
      count++
      if (i > last) {
        last = i
        step = 0
        circles = 0
        back = false
        if (slip >= 0 && i > slip) slip = -1
      } else if (i < last) back = true
      else if (back) {
        back = false
        // At its end the ayah is being said over on purpose.
        if (!endsAyah(i)) circles++
      }
    },

    /** Only that the reader is at least as far as this word: from a listener that says the same word many times. */
    reached(key: string) {
      const i = index.get(key)
      if (i !== undefined && i > last) this.heard(key)
    },

    /** The reader has gone off into another place, as one like verse leads into another: the word they missed is due. */
    strayed() {
      if (!speaking && count >= BEGUN && last + 1 < keys.length) slip = last + 1
    },

    /** The listener is sure this word was said wrongly or left out. */
    slip(key: string) {
      const i = index.get(key)
      if (i !== undefined && !speaking) slip = i
    },
    /** It thought again, or the reader put it right. */
    mended(key: string) {
      if (index.get(key) === slip) slip = -1
    },

    /** Ask often. A prompt is given once: then nothing until `said`. */
    ask(now: number): Prompt | null {
      if (speaking || count < BEGUN || voiceAt < 0) return null
      const quiet = now - voiceAt
      if (slip >= 0 && quiet >= GAP) {
        const at = slip
        slip = -1
        step = 0
        return give(at, 'slip', now)
      }
      const next = last + 1
      if (next >= keys.length) return null
      if (circles >= CIRCLES && quiet >= CAUGHT) return give(next, 'circling', now)
      return quiet >= wait() ? give(next, 'silent', now) : null
    },

    /** The prompt has been heard to its end: the reader's turn, and their silence starts again from here. */
    said(now: number) {
      speaking = false
      voiceAt = now
    },

    /** The whole passage has been reached. */
    done: () => last === keys.length - 1,
    last: () => last,
    wait,
    helpedTo: () => helpedTo,
  }
}
export type Stuck = ReturnType<typeof createStuck>
