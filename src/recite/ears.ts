import type { InferenceBackend } from '@tilawa/core'
import { createVowel, LAYER } from './vowel'
import { createJudge, formsOf, type Judge, type JudgeWord } from './judge'
import { toKey } from './keys'
import type { ReciteEvent } from './events'
import type { Passage } from './follow'

type Ref = { ayahs: Parameters<typeof formsOf>[0][]; inventory: { vocab: { char: string }[] } }
type Run = InferenceBackend['run']

/** What the second listener knows of where the reader is in the passage. */
export type Place = {
  /** A word's place in the passage, or -1 outside it. */
  at: (key: string) => number
  /** The place of the last word it heard; -1 until it is sure where the reader is. */
  last: number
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
  let judge: Judge | null = null
  let place: Place | null = null
  const run: Run = async (feeds) => {
    const out = await real.run(feeds)
    const last = out.log_probs?.data
    const early = out.inter1_log_probs?.data
    // A fault here must never stop the recognition itself.
    if (judge && last instanceof Float32Array && early instanceof Float32Array)
      try {
        // Two 20 ms steps to a frame, three scores to a step: silence, speech, other sound.
        const deep = out[LAYER]?.data
        const state = out.speech_state?.data
        judge.push(last, early, state instanceof Float32Array ? (f) => state[f * 6] > state[f * 6 + 1] : undefined, deep instanceof Float32Array ? deep : undefined)
      } catch (err) {
        console.error('judge', err)
        judge = null
        if (place) place.failed = true
      }
    return out
  }
  return {
    backend: { name: real.name, run, release: () => real.release() } satisfies InferenceBackend,
    /** Follow a passage from here on; `moved` is told each word the reader reaches. `session` keeps its findings' ids apart from another session's. */
    open(p: Passage, session: number, post: (e: ReciteEvent) => void, moved: (key: string) => void): Place {
      const words: JudgeWord[] = []
      for (let a = p.fromAyah; a <= p.toAyah; a++) {
        const x = ayahs.get(`${p.surah}:${a}`)
        if (x) formsOf(x).forEach((forms, i) => words.push({ key: toKey({ surah: p.surah, ayah: a, word: i + 1 })!, forms }))
      }
      const index = new Map(words.map((w, i) => [w.key, i]))
      const mine: Place = { at: (k) => index.get(k) ?? -1, last: -1, heard: new Set(), failed: false }
      place = mine
      const say = (kind: 'omitted' | 'harakat' | 'wrong', status: 'confirmed' | 'resolved', key: string, frame: number, expected?: string, observed?: string) =>
        post({ type: 'mistake', id: `${session}-${kind}-${key}`, status, kind, key, confidence: 1, timeMs: frame * 40, expected, observed })
      judge = createJudge(words, tokens, (e) => {
        if (e.type === 'at') {
          mine.last = mine.at(e.key)
          return moved(e.key)
        }
        if (e.type === 'heard') {
          mine.heard.add(mine.at(e.key))
          post({ type: 'heard', key: e.key })
        } else if (e.type === 'skipped') say('omitted', 'confirmed', e.key, e.frame)
        else if (e.type === 'wrong') say('wrong', 'confirmed', e.key, e.frame)
        else if (e.type === 'vowel') say('harakat', 'confirmed', e.key, e.frame, e.expected, e.observed)
        else {
          say('omitted', 'resolved', e.key, e.frame)
          say('harakat', 'resolved', e.key, e.frame)
          say('wrong', 'resolved', e.key, e.frame)
        }
      }, { vowel })
      return mine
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
