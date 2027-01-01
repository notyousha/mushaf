import { createResampler } from './resample'
import type { Engine, EngineEvent, TilawaSession } from '@tilawa/core'
import { toKey } from './keys'
import type { ReciteEvent } from './events'
import { NEARBY, SETTLED, type Ears, type Place } from './ears'
import type { Found } from './locate'
import { createVoice } from './voice'

export type Passage = { surah: number; fromAyah: number; toAyah: number }

const KIND = { wrong_word: 'wrong', omitted_word: 'omitted', added_word: 'added', skipped_passage: 'skipped' } as const
/*
 * Tashkeel is the second listener's (judge.ts). The engine's own Pronunciation Mode is off: on clean recitations of
 * page 604 by Al-Afasy, Al-Husary and As-Sudais it marked 113:1:1, 114:1:4, 114:3:2 and 112:1:3, words read rightly
 * (22 Dec 2026, recite.yml). A dropped shadda is therefore not marked at all.
 */

/** Audio heard while one surah's session closes and the next opens: kept and given to the next, never dropped. */
const HOLD_MAX_S = 20

/**
 * The engine shows the first place that fits what it hears, and "O you who believe" fits many. So where the second
 * listener works, the engine is believed near the place that one has found (it waits for the words that tell places
 * apart), and elsewhere only after this many different words in a row there with the second listener hearing nothing.
 */
const STRAY = 8
/** The same for a place inside the passage, where the second listener should have found the reader itself. */
const STRAY_INSIDE = 16
/** Words behind and ahead of the second listener's last word that count as near. */
const NEAR = [12, 4]
/** The engine silent this long (ms), the second listener's word is shown even when it is only a word or two on. */
const QUIET = 600

/**
 * One listening run on one microphone, following one surah at a time. The worker owns the model and the
 * microphone port; this owns the engine sessions, so tests can drive it with the real engine in Node.
 *
 * A page can hold several surahs (604 holds three). Moving on closes one session and opens the next without
 * closing the microphone. The audio that arrives while the old session drains (its `end()` decides every open
 * mistake, which takes a moment) is held and pushed into the new session first, so the next surah's opening
 * words are heard. Commands run one after another, so a stop or a new start during a switch is never undone by it.
 */
export function createFollower(engine: Engine, tell: (e: ReciteEvent) => void, holdMaxS = HOLD_MAX_S, ears?: Ears, firstGen = 0) {
  /** A slip goes out with the reader's own voice round it. */
  const post = (e: ReciteEvent) => {
    if (e.type !== 'mistake' || !e.span) return tell(e)
    const { span, ...rest } = e
    tell(e.status === 'confirmed' ? { ...rest, clip: voice.cut(...span) } : rest)
  }
  let session: TilawaSession | null = null
  /** Bumped by every start and stop: a switch that began in an earlier run must not open a session in this one. */
  let run = 0
  /** Counts sessions, so a mistake's id stays unique when one listening run follows several surahs. */
  let gen = firstGen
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
  /** One microphone's sound, in one piece, whatever session hears it. */
  let heardAt = 0
  const voice = createVoice()
  let to16k = createResampler(16000)
  let audioMs = 0
  let computeMs = 0
  let lastStats = 0

  /** Whether the engine's word is where the second listener has the reader, or has been insisted on for long enough. */
  function trusted(key: string | null, place: Place | undefined, stray: Set<string>): boolean {
    if (!place || place.failed || !key) return true
    const i = place.at(key)
    if (i >= 0 && place.last >= 0 && i >= place.last - NEAR[0] && i <= place.last + NEAR[1]) return true
    // Settled in the passage, a like verse far off in it is a slip (ears.ts): the page does not go there.
    if (place.heard.size >= SETTLED && (i < 0 || Math.abs(i - place.last) > NEARBY)) return false
    stray.add(key)
    return stray.size >= (i >= 0 ? STRAY_INSIDE : STRAY)
  }

  function relay(e: EngineEvent, g: number, place: Place | undefined, stray: Set<string>, began: number) {
    if (e.type === 'position') {
      const top = e.observed[e.observed.length - 1]
      if (!trusted(toKey(top?.word), place, stray)) return
      post({
        type: 'position',
        key: toKey(top?.word),
        expectedKey: toKey(e.expected),
        state: e.state,
        confidence: top?.confidence ?? 0,
        timeMs: e.timeMs,
        // Never a word the second listener heard for itself.
        withdrawn: (e.withdrawn ?? []).map((w) => toKey(w)!).filter((k) => !place?.heard.has(place.at(k))),
      })
    } else if (e.type === 'checker') {
      const kind = KIND[e.errorClass as keyof typeof KIND]
      // "suspected" is the engine's working state, not for display; it becomes "due" when a word is still owed.
      if (!kind || (e.state === 'suspected' && !e.due)) return
      if (place && !place.failed && e.state !== 'resolved' && e.state !== 'uncertain') {
        // Words left out are the second listener's to call: the engine's come from having taken the wrong place.
        if (kind === 'omitted' || kind === 'skipped') return
        const i = place.at(toKey(e.location)!)
        if (place.last < 0 || i < place.last - NEAR[0] || i > place.last + NEAR[1]) return
      }
      post({ type: 'mistake', id: `${g}-${e.id}`, status: e.state === 'suspected' ? 'due' : (e.state as 'confirmed' | 'resolved' | 'uncertain'), kind, key: toKey(e.location)!, confidence: e.confidence, timeMs: e.timeMs, expected: e.expected, observed: e.observed, span: [began + e.timeMs / 1000 - 6, began + e.timeMs / 1000] })
    }
  }

  /**
   * The reader is at another place of the Quran than the one followed: follow them there at once. The passage begins a
   * little before, for a reader who goes back a few ayahs, and runs to the surah's end.
   */
  function goTo(f: Found) {
    const p = { surah: f.s, fromAyah: Math.max(1, Math.min(f.a, f.from.s === f.s ? f.from.a : 1) - 2), toAyah: ears!.ayahsIn(f.s) }
    post({ type: 'moved', surah: f.s, key: toKey({ surah: f.s, ayah: f.a, word: f.w })!, toAyah: p.toAyah })
    void retarget(p, true)
  }

  function open(p: Passage, replay = false) {
    const s = engine.startMemorization({ surah: p.surah, fromAyah: p.fromAyah, toAyah: p.toAyah })
    // What is held is this session's too, and it hears that first.
    const began = voice.now() - heldS
    heldS = 0
    const g = ++gen
    // A session being closed may still settle mistakes, which are worth keeping; its positions would pull the bubble back.
    const stray = new Set<string>()
    let shown = -Infinity
    let spoke = 0
    const place = ears?.open(p, g, post, (key) => {
      if (!place || session !== s) return
      stray.clear()
      // The engine is somewhere else, or behind: the word just heard is where the reader is.
      if (Math.abs(place.last - shown) > NEAR[1] || (place.last > shown && performance.now() - spoke > QUIET)) {
        shown = place.last
        post({ type: 'position', key, expectedKey: null, state: 'locked', confidence: 1, timeMs: 0, withdrawn: [] })
      }
    }, (f) => session === s && goTo(f), replay, began)
    s.subscribe((e) => {
      if (e.type === 'position' && session !== s) return
      const key = e.type === 'position' ? toKey(e.observed[e.observed.length - 1]?.word) : null
      if (key && place && trusted(key, place, stray)) {
        shown = place.at(key)
        spoke = performance.now()
      }
      relay(e, g, place, stray, began)
    })
    session = s
    if (replay) ears?.replay()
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
  function resume(replay = false) {
    const s = open(target!, replay)
    const h = held ?? []
    held = null
    for (const a of h) feed(s, a.pcm, a.rate)
  }

  async function close(s: TilawaSession) {
    ears?.closing()
    await s.end().catch(() => {})
    ears?.close()
    s.dispose()
  }

  /** The same microphone, another passage. A second call during a switch replaces the first's. */
  function retarget(p: Passage, replay = false) {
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
      if (r === run) resume(replay)
    })
  }

  return {
    /** Audio from the microphone, in order. Calls need not wait for each other. */
    push(raw: Float32Array, from: number) {
      audioMs += (raw.length / from) * 1000
      if (from !== heardAt) to16k = createResampler((heardAt = from))
      const pcm = to16k(raw)
      const rate = Number.isInteger(from) ? 16000 : from
      if (!pcm.length) return
      if (session) {
        if (rate === 16000) voice.push(pcm)
        return feed(session, pcm, rate)
      }
      if (held && heldS < holdMaxS) {
        if (rate === 16000) voice.push(pcm)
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
      voice.clear()
      heardAt = 0
      return serial(async () => {
        if (old) await close(old)
        ears?.fresh()
        if (r === run) resume()
      })
    },

    retarget: (p: Passage) => retarget(p),

    stop() {
      const r = ++run
      const s = session
      session = null
      held = null
      return serial(async () => {
        if (s) await close(s)
        // Unless another run has begun: what is in hand is that one's.
        if (r === run) voice.clear()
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
