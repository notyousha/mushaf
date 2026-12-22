import type { Engine, EngineEvent, TilawaSession } from '@tilawa/core'
import { toKey } from './keys'
import type { ReciteEvent } from './events'
import type { Ears } from './ears'

export type Passage = { surah: number; fromAyah: number; toAyah: number }

const KIND = { wrong_word: 'wrong', omitted_word: 'omitted', added_word: 'added', skipped_passage: 'skipped', short_vowel: 'harakat', missing_shadda: 'harakat' } as const
/*
 * Tashkeel: the engine's Pronunciation Mode, limited to a changed short vowel and a dropped shadda. Off by
 * default in the engine; on a clean Al-Husary Al-Mulk 1-5 it raised nothing (checked 10 Dec 2026), and a
 * judgment on unclear audio ends `uncertain`, which is never shown.
 */
const POLICY = { pronunciation: { classes: ['short_vowel', 'missing_shadda'] } } as const

/** Audio heard while one surah's session closes and the next opens: kept and given to the next, never dropped. */
const HOLD_MAX_S = 20

/**
 * One listening run on one microphone, following one surah at a time. The worker owns the model and the
 * microphone port; this owns the engine sessions, so tests can drive it with the real engine in Node.
 *
 * A page can hold several surahs (604 holds three). Moving on closes one session and opens the next without
 * closing the microphone. The audio that arrives while the old session drains (its `end()` decides every open
 * mistake, which takes a moment) is held and pushed into the new session first, so the next surah's opening
 * words are heard. Commands run one after another, so a stop or a new start during a switch is never undone by it.
 */
export function createFollower(engine: Engine, post: (e: ReciteEvent) => void, holdMaxS = HOLD_MAX_S, ears?: Ears) {
  let session: TilawaSession | null = null
  /** Bumped by every start and stop: a switch that began in an earlier run must not open a session in this one. */
  let run = 0
  /** Counts sessions, so a mistake's id stays unique when one listening run follows several surahs. */
  let gen = 0
  let held: { pcm: Float32Array; rate: number }[] | null = null
  let heldS = 0
  let target: Passage | null = null
  let queue = Promise.resolve()
  const serial = <T>(f: () => Promise<T>) => {
    const p = queue.then(f)
    queue = p.then(
      () => {},
      () => {},
    )
    return p
  }
  let audioMs = 0
  let computeMs = 0
  let lastStats = 0

  function relay(e: EngineEvent, g: number) {
    if (e.type === 'position') {
      const top = e.observed[e.observed.length - 1]
      post({
        type: 'position',
        key: toKey(top?.word),
        expectedKey: toKey(e.expected),
        state: e.state,
        confidence: top?.confidence ?? 0,
        timeMs: e.timeMs,
        withdrawn: (e.withdrawn ?? []).map((w) => toKey(w)!),
      })
    } else if (e.type === 'checker') {
      const kind = KIND[e.errorClass as keyof typeof KIND]
      // "suspected" is the engine's working state, not for display; it becomes "due" when a word is still owed.
      if (!kind || (e.state === 'suspected' && !e.due)) return
      post({ type: 'mistake', id: `${g}-${e.id}`, status: e.state === 'suspected' ? 'due' : (e.state as 'confirmed' | 'resolved' | 'uncertain'), kind, key: toKey(e.location)!, confidence: e.confidence, timeMs: e.timeMs, expected: e.expected, observed: e.observed })
    }
  }

  function open(p: Passage) {
    const s = engine.startMemorization({ surah: p.surah, fromAyah: p.fromAyah, toAyah: p.toAyah }, POLICY)
    const g = ++gen
    // A session being closed may still settle mistakes, which are worth keeping; its positions would pull the bubble back.
    s.subscribe((e) => (e.type !== 'position' || session === s) && relay(e, g))
    ears?.open(p, g, post)
    session = s
    return s
  }

  function feed(s: TilawaSession, pcm: Float32Array, rate: number) {
    const t = performance.now()
    s.pushAudio(pcm, rate).then(
      () => {
        computeMs += performance.now() - t
        if (performance.now() - lastStats > 1000) {
          lastStats = performance.now()
          post({ type: 'stats', audioMs, computeMs })
        }
      },
      (err: unknown) => {
        // A session being closed rejects what is still queued; only the live one's failure is an error.
        if (session === s) post({ type: 'error', stage: 'inference', message: String(err) })
      },
    )
  }

  /** Opens the session for the latest target and gives it the audio held meanwhile. */
  function resume() {
    const s = open(target!)
    const h = held ?? []
    held = null
    for (const a of h) feed(s, a.pcm, a.rate)
  }

  async function close(s: TilawaSession) {
    await s.end().catch(() => {})
    ears?.close()
    s.dispose()
  }

  return {
    /** Audio from the microphone, in order. Calls need not wait for each other. */
    push(pcm: Float32Array, rate: number) {
      audioMs += (pcm.length / rate) * 1000
      if (session) return feed(session, pcm, rate)
      if (held && heldS < holdMaxS) {
        held.push({ pcm, rate })
        heldS += pcm.length / rate
      }
    },

    start(p: Passage) {
      const r = ++run
      const old = session
      session = null
      held = []
      heldS = 0
      target = p
      audioMs = computeMs = 0
      return serial(async () => {
        if (old) await close(old)
        if (r === run) resume()
      })
    },

    /** The same microphone, another surah. A second call during a switch replaces the first's surah. */
    retarget(p: Passage) {
      if (held) {
        target = p
        return queue
      }
      if (!session) return Promise.resolve()
      const r = run
      // Hold from this moment, not from when the queue reaches us: the reader is already reciting the next surah.
      const old = session
      session = null
      held = []
      heldS = 0
      target = p
      return serial(async () => {
        await close(old)
        if (r === run) resume()
      })
    },

    stop() {
      run++
      const s = session
      session = null
      held = null
      return serial(async () => {
        if (s) await close(s)
        post({ type: 'ended' })
      })
    },

    /** Resolves once every queued command and every push to the live session has run (tests). */
    async idle() {
      await queue
      await session?.idle()
    },
  }
}

export type Follower = ReturnType<typeof createFollower>
