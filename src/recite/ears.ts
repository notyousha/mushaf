import type { InferenceBackend } from '@tilawa/core'
import { createVowel, LAYER } from './vowel'
import { createJudge, formsOf, type Judge, type JudgeWord } from './judge'
import { toKey } from './keys'
import { createLocator, type Found, type Spoken } from './locate'
import type { ReciteEvent } from './events'
import type { Passage } from './follow'

type Ref = { ayahs: (Parameters<typeof formsOf>[0] & Spoken)[]; inventory: { vocab: { char: string }[] } }
type Run = InferenceBackend['run']

/** Sounds in a row that the judge could not place in the passage before the whole Quran is searched for them. */
const LOST = 11
/** The same where it has the reader's place, and the words found are a little further on in the passage: it may yet catch up. */
const BEHIND = 26
/** Runs of the model kept, so the words that gave a new place away are not lost to it: about eight seconds. */
const KEPT = 26
/** Words heard at a place found by listening before anything there is called a slip. */
const SURE = 3
/** Seconds to a frame of the model. */
const FRAME = 0.04
/** Words heard in the passage after which a like verse from somewhere else is a slip, not where the reader is. */
export const SETTLED = 8
/** Words from the reader's place that are still near it: an ayah read again, or passed over. */
export const NEARBY = 60

/** What the second listener knows of where the reader is in the passage. */
export type Place = {
  /** A word's place in the passage, or -1 outside it. */
  at: (key: string) => number
  /** The place of the last word it heard; -1 until it is sure where the reader is. */
  last: number
  /** How many words the passage has. */
  size: number
  heard: Set<number>
  /** It has failed: the engine is on its own. */
  failed: boolean
}

/**
 * The second listener's place in the worker: it hears the model's sound probabilities as the engine asks for them, so
 * the model runs once for both. `backend` goes to the engine in place of the real one.
 */
export function createEars(real: InferenceBackend, reference: unknown) {
  const ref = reference as Ref
  const tokens = ref.inventory.vocab
    .slice(1)
    .map((v) => v.char)
    .join('')
  const ayahs = new Map(ref.ayahs.map((x) => [`${x.s}:${x.a}`, x]))
  const vowel = createVowel()
  const locator = createLocator(ref.ayahs, tokens)
  const V = tokens.length + 1
  const BAR = tokens.indexOf('|') + 1
  let judge: Judge | null = null
  let place: Place | null = null
  /** The reader is somewhere the judge is not looking. */
  let elsewhere: ((f: Found) => void) | null = null
  type Heard = Parameters<Judge['push']>
  let kept: { at: number; from: number; heard: Heard }[] = []
  /** When in the listening run this session's sound began, its frames so far, and when each of the judge's frames was. */
  let base = 0
  let ran = 0
  let when: number[] = []
  const note = (from: number, h: Heard) => {
    for (let f = 0; f < Math.floor(h[0].length / V); f++) when.push(from + f * FRAME)
  }
  /** Frames heard in this listening run, and when the judge last knew where the reader was. */
  let clock = 0
  let known = 0
  let sounds: { id: number; at: number }[] = []
  let lastSound = 0
  /** Slips called, and when: those called while the reader was already elsewhere are taken back. */
  let called: { at: number; key: string; undo: () => void }[] = []
  /** Marks the word due as slipped on, and gives its key. */
  let slip: () => string = () => ''

  /** The sounds in a run of the model, each at its likeliest, and the place they give away if the judge has lost the reader. */
  function search(last: Float32Array) {
    const n = Math.floor(last.length / V)
    let fresh = false
    for (let f = 0; f < n; f++, clock++) {
      let m = 0
      for (let k = 1; k < V; k++) if (last[f * V + k] > last[f * V + m]) m = k
      if (m && m !== lastSound && m !== BAR) {
        sounds.push({ id: m, at: clock })
        fresh = true
      }
      lastSound = m
    }
    if (sounds.length > 80) sounds = sounds.slice(-40)
    if (!fresh || !elsewhere || !place) return
    const since = sounds.filter((x) => x.at > known)
    if (since.length < LOST) return
    const f = locator.find(since.map((x) => x.id))
    if (!f) return
    const i = place.at(toKey({ surah: f.s, ayah: f.a, word: f.w })!)
    if (i >= 0 && place.last >= 0 && (Math.abs(i - place.last) <= 3 || (i > place.last && i < place.last + NEARBY && since.length < BEHIND))) return
    // Well into the passage, a verse like the one due has led the reader off: that is the mistake to be told, and the
    // page stays. Gone along with only from the passage's end, or into a surah begun from its first ayah.
    const begins = f.a === 1 || (f.from.s === f.s && f.from.a === 1)
    const off = place.heard.size >= SETTLED && place.last < place.size - SURE && !begins && (i < 0 || Math.abs(i - place.last) > NEARBY)
    const due = off ? slip() : ''
    for (const c of called) if (c.at > since[0].at && c.key !== due) c.undo()
    called = []
    if (off) return
    kept = kept.filter((x) => x.at >= since[0].at - 12)
    judge = null
    elsewhere(f)
  }

  const run: Run = async (feeds) => {
    const out = await real.run(feeds)
    const last = out.log_probs?.data
    const early = out.inter1_log_probs?.data
    // A fault here must never stop the recognition itself.
    if (last instanceof Float32Array && early instanceof Float32Array)
      try {
        // Two 20 ms steps to a frame, three scores to a step: silence, speech, other sound.
        const deep = out[LAYER]?.data
        const state = out.speech_state?.data
        const heard: Heard = [last, early, state instanceof Float32Array ? (f) => state[f * 6] > state[f * 6 + 1] : undefined, deep instanceof Float32Array ? deep : undefined]
        const from = base + ran * FRAME
        ran += Math.floor(last.length / V)
        kept.push({ at: clock, from, heard })
        note(from, heard)
        if (kept.length > KEPT) kept.shift()
        judge?.push(...heard)
        search(last)
      } catch (err) {
        console.error('judge', err)
        judge = null
        if (place) place.failed = true
      }
    return out
  }
  return {
    backend: { name: real.name, run, release: () => real.release() } satisfies InferenceBackend,
    /**
     * Follow a passage from here on; `moved` is told each word the reader reaches, `away` where in the Quran they are when
     * it is not where the judge looks. `guessed`: the place was found by listening. `began`: seconds of the run before this session's sound. `session` keeps its findings' ids apart from another session's.
     */
    open(p: Passage, session: number, post: (e: ReciteEvent) => void, moved: (key: string) => void, away?: (f: Found) => void, guessed = false, began = 0): Place {
      base = began
      ran = 0
      when = []
      const words: JudgeWord[] = []
      const ofAyah = new Map<string, number>()
      for (let a = p.fromAyah; a <= p.toAyah; a++) {
        const x = ayahs.get(`${p.surah}:${a}`)
        if (!x) continue
        const forms = formsOf(x)
        ofAyah.set(`${p.surah}:${a}`, forms.length)
        forms.forEach((f, i) => words.push({ key: toKey({ surah: p.surah, ayah: a, word: i + 1 })!, forms: f }))
      }
      const index = new Map(words.map((w, i) => [w.key, i]))
      const mine: Place = { at: (k) => index.get(k) ?? -1, last: -1, size: words.length, heard: new Set(), failed: false }
      place = mine
      elsewhere = away ?? null
      known = clock
      called = []
      // Nothing is held against the reader at a place found by listening until SURE words were heard there.
      let held = guessed
      const early: { key: string; f: () => void }[] = []
      const say = (kind: 'omitted' | 'harakat' | 'wrong', status: 'confirmed' | 'resolved' | 'uncertain', key: string, frame: number, from?: number, more?: { expected?: string; observed?: string }) => {
        // Worked out now: by the time it is told the frames may be another session's.
        const span = from === undefined ? undefined : ([when[Math.max(0, from)] ?? base, (when[Math.min(frame, when.length - 1)] ?? base) + FRAME] as [number, number])
        tell(key, () => post({ type: 'mistake', id: `${session}-${kind}-${key}`, status, kind, key, confidence: 1, timeMs: frame * 40, ...more, span }))
      }
      let off = ''
      slip = () => {
        const { key } = words[mine.last + 1]
        if (off !== key) say('wrong', 'confirmed', (off = key), when.length - 1, when.length - 100)
        return key
      }
      const tell = (key: string, f: () => void) => (held ? void early.push({ key, f }) : f())
      judge = createJudge(words, tokens, (e) => {
        if (e.type === 'skipped' || e.type === 'wrong' || e.type === 'vowel') {
          const kind = e.type === 'skipped' ? 'omitted' : e.type === 'wrong' ? 'wrong' : 'harakat'
          called.push({ at: clock, key: e.key, undo: () => say(kind, 'uncertain', e.key, e.frame) })
        }
        // Back, and read: its own slips, if any, are told after this.
        if (e.type === 'said' && e.key === off) say('wrong', 'resolved', off, e.frame), (off = '')
        if (e.type === 'at') {
          mine.last = mine.at(e.key)
          known = clock
          return moved(e.key)
        }
        if (e.type === 'heard') {
          mine.heard.add(mine.at(e.key))
          if (held && mine.heard.size >= SURE) {
            // Slips before the first word heard there belong to the words that led to it.
            const from = Math.min(...mine.heard)
            const said = early.filter((x) => mine.at(x.key) > from)
            held = false
            for (const x of said) x.f()
          }
          post({ type: 'heard', key: e.key })
        } else if (e.type === 'said') post({ type: 'said', key: e.key, of: ofAyah.get(e.key.slice(0, e.key.lastIndexOf(':'))) ?? 0 })
        else if (e.type === 'skipped') say('omitted', 'confirmed', e.key, e.frame, e.from)
        else if (e.type === 'wrong') say('wrong', 'confirmed', e.key, e.frame, e.from)
        else if (e.type === 'vowel') say('harakat', 'confirmed', e.key, e.frame, e.from, { expected: e.expected, observed: e.observed })
        else {
          say('omitted', 'resolved', e.key, e.frame)
          say('harakat', 'resolved', e.key, e.frame)
          say('wrong', 'resolved', e.key, e.frame)
        }
      }, { vowel })
      return mine
    },
    /** The last ayah of a surah. */
    ayahsIn(s: number): number {
      let a = 1
      while (ayahs.has(`${s}:${a + 1}`)) a++
      return a
    },
    /** Gives the judge just opened the words that told where the reader had gone. */
    replay() {
      const j = judge
      if (j)
        for (const x of kept) {
          note(x.from, x.heard)
          j.push(...x.heard)
        }
    },
    /** A new listening run: nothing heard before belongs to it. */
    fresh() {
      kept = []
      sounds = []
      lastSound = 0
    },
    /** The session is about to close: silence from here on is the engine's filling. */
    closing: () => judge?.closing(),
    /** The session is over: decide what was still open. */
    close() {
      const j = judge
      judge = null
      j?.end()
    },
  }
}
export type Ears = ReturnType<typeof createEars>
