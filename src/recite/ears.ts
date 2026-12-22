import type { InferenceBackend } from '@tilawa/core'
import { createJudge, formsOf, type Judge, type JudgeWord } from './judge'
import { toKey } from './keys'
import type { ReciteEvent } from './events'
import type { Passage } from './follow'

type Ref = { ayahs: Parameters<typeof formsOf>[0][]; inventory: { vocab: { char: string }[] } }
type Run = InferenceBackend['run']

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
  let judge: Judge | null = null
  const run: Run = async (feeds) => {
    const out = await real.run(feeds)
    const last = out.log_probs?.data
    const early = out.inter1_log_probs?.data
    // A fault here must never stop the recognition itself.
    if (judge && last instanceof Float32Array && early instanceof Float32Array)
      try {
        judge.push(last, early)
      } catch (err) {
        console.error('judge', err)
        judge = null
      }
    return out
  }
  return {
    backend: { name: real.name, run, release: () => real.release() } satisfies InferenceBackend,
    /** Follow a passage from here on. `session` keeps its findings' ids apart from another session's. */
    open(p: Passage, session: number, post: (e: ReciteEvent) => void) {
      const words: JudgeWord[] = []
      for (let a = p.fromAyah; a <= p.toAyah; a++) {
        const x = ayahs.get(`${p.surah}:${a}`)
        if (x) formsOf(x).forEach((forms, i) => words.push({ key: toKey({ surah: p.surah, ayah: a, word: i + 1 })!, forms }))
      }
      const say = (kind: 'omitted' | 'harakat', status: 'confirmed' | 'resolved', key: string, frame: number, expected?: string, observed?: string) =>
        post({ type: 'mistake', id: `${session}-${kind}-${key}`, status, kind, key, confidence: 1, timeMs: frame * 40, expected, observed })
      judge = createJudge(words, tokens, (e) => {
        if (e.type === 'heard') post({ type: 'heard', key: e.key })
        else if (e.type === 'skipped') say('omitted', 'confirmed', e.key, e.frame)
        else if (e.type === 'vowel') say('harakat', 'confirmed', e.key, e.frame, e.expected, e.observed)
        else {
          say('omitted', 'resolved', e.key, e.frame)
          say('harakat', 'resolved', e.key, e.frame)
        }
      })
    },
    /** The session is over: decide what was still open. */
    close() {
      const j = judge
      judge = null
      j?.end()
    },
  }
}
export type Ears = ReturnType<typeof createEars>
