/**
 * A second listener beside the engine. The engine's tracker paints a skipped word as heard (tilawa issues #68 and #79)
 * and hears few vowel slips, so this reads the model's own sound probabilities, frame by frame, and asks two questions
 * the engine does not: was this word there at all, and was that the vowel written?
 *
 * It lines the audio up with the passage (Viterbi over the words' phonemes) with three freedoms a reader takes: a word
 * may be left out, an earlier place may be read again, and anything may be said between words. Leaving words out has a
 * price, so it happens only when the audio plainly lacks them. Measured on real recitations: docs/rebuild/RECITE_JUDGE.md.
 */
export type JudgeWord = {
  /** Our own word key, "s:a:w". */
  key: string
  /** The ways the word may rightly sound: joined on, stopped at, started from. One character per phoneme. */
  forms: string[]
}
export type JudgeEvent =
  | { type: 'heard'; key: string; frame: number }
  /** Where the reader is now, new word or an old one read again. */
  | { type: 'at'; key: string; frame: number }
  | { type: 'skipped'; key: string; frame: number }
  /** Another word was said in its place. */
  | { type: 'wrong'; key: string; frame: number }
  /** A word reported skipped, or slipped on, that was gone back to and read well. */
  | { type: 'read'; key: string; frame: number }
  | { type: 'vowel'; key: string; frame: number; expected: string; observed: string; sure: number }

export const JUDGE = {
  skip: 9,
  skipMore: 1.2,
  back: 14,
  /** Price per frame of sound that belongs to no word. */
  noise: 1.6,
  /** Words read past a gap before it is called. */
  after: 1,
  /** A gap of more words than this waits for `proof` words heard in order after it. */
  leap: 2,
  proof: 3,
  /** The most a leap can cost, however far: a reader may turn to another ayah altogether. */
  far: 30,
  /** Price of starting at the head of an ayah other than the first, and in the middle of one. */
  startAyah: 3,
  startInside: 9,
  /** Words heard before a place whose words are repeated elsewhere is taken without further proof. */
  patience: 14,
  /** How much better the place must explain the sound than any other place does. */
  margin: 5,
  /** The same for showing the place before a word has ended, from the sounds so far. */
  spot: 6,
  /**
   * How sure a changed vowel is, from how much better it explains the sound than the written one does, by the model's
   * last layer and by an early one; over 0 is called. The last layer alone, when it is plain; or the early one, when
   * the last does not object (it smooths a slip towards the words it learnt).
   */
  sure: (last: number, early: number) => Math.max(last - 1.6, Math.min(last + 1.5, early - 5)),
  /**
   * How sure another word was said: from how badly the word fits the last layer (per sound), how far the early layer's
   * hearing is from it (as a share of the word, and in all), and the last layer's; over 0 is called. Fitted on words
   * read rightly by nine reciters and by learners, against words swapped for others (RECITE_JUDGE.md).
   */
  wrong: (fit: number, share: number, early: number, late: number) => 0.61 * fit + 6.2 * share + 0.26 * early + 1.73 * late - 6.95,
  debugWord: undefined as undefined | ((key: string, x: number[]) => void),
  /** For the bench: every word asked about, called or not. */
  debug: undefined as undefined | ((key: string, form: string, seen: string, x: number, y: number) => void),
}
export type JudgeOptions = typeof JUDGE

const VOWELS = 'aiu'
const NONE = -1e9
/** Words before and after the best one that are kept in play. */
const BEHIND = 60
const AHEAD = 100
/** Before the first place is found, this much of the passage is listened for at once: the page and the next. */
const OPENING = 420

type Chain = { word: number; ids: Int8Array; /** score and start frame per state: 2k is the blank before phone k, 2k+1 the phone */ s: Float64Array; at: Int32Array }
type Row = { from: number; /** start frame of the word ending here, best exit's end frame, and where an entry came from */ endStart: Int32Array; exitEnd: Int32Array; src: Int32Array }
export type Piece = { w: number; a: number; b: number }

export function createJudge(words: JudgeWord[], tokens: string, emit: (e: JudgeEvent) => void, options: Partial<JudgeOptions> = {}) {
  const o = { ...JUDGE, ...options }
  const V = tokens.length + 1
  const id = (c: string) => tokens.indexOf(c) + 1
  const W = words.length
  const chains: Chain[][] = words.map((w, word) =>
    w.forms.map((f) => {
      const ids = Int8Array.from([...f], id)
      return { word, ids, s: new Float64Array(ids.length * 2).fill(NONE), at: new Int32Array(ids.length * 2) }
    }),
  )
  const BAR = id('|')
  let end = new Float64Array(W).fill(NONE)
  let endStart = new Int32Array(W)
  const gap = new Float64Array(W).fill(NONE)
  const gapEnd = new Int32Array(W)
  /** Sound before the first word. */
  let lead = 0
  let t = 0
  let best = 0
  /** Frames kept for the vowel question and the way back: from `base` on. */
  let base = 0
  let rows: Row[] = []
  let frames: Float32Array[] = []
  let earlies: Float32Array[] = []
  const heard = new Set<number>()
  const missed = new Set<number>()
  const judged = new Set<number>()
  const slipped = new Set<number>()
  let done: Piece | null = null
  /** Whether the reader's place has been found; until then they may be at any word. */
  let placed = false
  let atFrame = -1
  let wasLo = 0
  let wasHi = -1
  const heads = words.map((w) => w.key.endsWith(':1'))
  const sounds = words.map((w) => new Set(w.forms))
  const alike = (a: number, b: number) => words[a].forms.some((f) => sounds[b].has(f))
  /** Whether the words read from ps[i] on could as well be somewhere else in the passage. */
  function elsewhere(ps: Piece[], i: number): boolean {
    const p = ps[i]
    const after = ps.slice(i, i + o.patience)
    if (after.length === o.patience) return false
    for (let v = wasLo; v <= wasHi; v++) if (v !== p.w && after.every((q) => v + q.w - p.w >= 0 && v + q.w - p.w < W && alike(q.w, v + q.w - p.w))) return true
    return false
  }
  const range = () => (placed ? [Math.max(0, best - BEHIND), Math.min(W - 1, best + AHEAD)] : [0, Math.min(W - 1, OPENING)])

  const exitScore = new Float64Array(W)
  const exitEnd = new Int32Array(W)
  const enter = new Float64Array(W)
  const src = new Int32Array(W)

  function step(lp: Float32Array) {
    const [lo, hi] = range()
    // A word that left the window keeps no old score to come back with.
    for (let w = wasLo; w <= wasHi; w++)
      if (w < lo || w > hi) {
        gap[w] = end[w] = NONE
        for (const c of chains[w]) c.s.fill(NONE)
      }
    wasLo = lo
    wasHi = hi
    let top = NONE
    for (let k = 0; k < V; k++) if (lp[k] > top) top = lp[k]
    const quiet = Math.max(lp[0], lp[BAR], top - o.noise)
    // Ways out of each word, as of the frame before: straight from its last sound, or after a gap.
    let later = NONE
    let laterAt = -1
    for (let w = lo; w <= hi; w++) {
      const g = gap[w] > end[w]
      exitScore[w] = g ? gap[w] : end[w]
      exitEnd[w] = g ? gapEnd[w] : t - 1
    }
    for (let w = hi; w >= lo; w--) {
      if (exitScore[w] > later) (later = exitScore[w]), (laterAt = w)
      enter[w] = later - o.back
      src[w] = laterAt
    }
    let run = lead - o.skip + o.skipMore
    let runAt = -1
    let far = NONE
    let farAt = -1
    for (let w = lo; w <= hi; w++) {
      // Leaving out: the best exit two or more words back.
      if (w - 2 >= lo && exitScore[w - 2] - o.skip > run - o.skipMore) (run = exitScore[w - 2] - o.skip), (runAt = w - 2)
      else run -= o.skipMore
      if (w && run > enter[w]) (enter[w] = run), (src[w] = runAt)
      if (w - 2 >= lo && exitScore[w - 2] - o.far > far) (far = exitScore[w - 2] - o.far), (farAt = w - 2)
      if (far > enter[w]) (enter[w] = far), (src[w] = farAt)
      const open = placed ? NONE : lead - (heads[w] ? o.startAyah : o.startInside)
      if (w && open > enter[w]) (enter[w] = open), (src[w] = -1)
      const next = w ? (w - 1 >= lo ? exitScore[w - 1] : NONE) : lead
      if (next > enter[w]) (enter[w] = next), (src[w] = w - 1)
    }
    if (lead > NONE / 2) lead += quiet
    const nextEnd = new Float64Array(W).fill(NONE)
    const nextStart = new Int32Array(W)
    let bestScore = lead
    let bestWord = lo
    for (let w = lo; w <= hi; w++) {
      const g = Math.max(gap[w], end[w])
      gapEnd[w] = gap[w] > end[w] ? gapEnd[w] : t - 1
      gap[w] = g > NONE / 2 ? g + quiet : NONE
      if (gap[w] > bestScore) (bestScore = gap[w]), (bestWord = w)
      for (const c of chains[w]) {
        const { s, at, ids } = c
        for (let k = ids.length - 1; k >= 0; k--) {
          const p = 2 * k + 1
          // The phone: itself, the blank before it, the phone before it (never the same one), or a way in.
          let v = s[p]
          let a = at[p]
          if (s[p - 1] > v) (v = s[p - 1]), (a = at[p - 1])
          const prev = k ? (ids[k - 1] !== ids[k] ? s[p - 2] : NONE) : enter[w]
          if (prev > v) (v = prev), (a = k ? at[p - 2] : t)
          // The blank before it: itself, or the phone before (or a way in).
          let b = s[p - 1]
          let ba = at[p - 1]
          const into = k ? s[p - 2] : enter[w]
          if (into > b) (b = into), (ba = k ? at[p - 2] : t)
          s[p] = v > NONE / 2 ? v + lp[ids[k]] : NONE
          at[p] = a
          s[p - 1] = b > NONE / 2 ? b + lp[0] : NONE
          at[p - 1] = ba
          if (s[p] > bestScore) (bestScore = s[p]), (bestWord = w)
        }
        const last = s.length - 1
        if (s[last] > nextEnd[w]) (nextEnd[w] = s[last]), (nextStart[w] = at[last])
      }
    }
    rows.push({ from: lo, endStart: nextStart.slice(lo, hi + 1), exitEnd: exitEnd.slice(lo, hi + 1), src: src.slice(lo, hi + 1) })
    end = nextEnd
    endStart = nextStart
    best = bestWord
    t++
  }

  /** The best reading of the audio so far, as words with their frames, back to the last settled one. */
  function path(final: boolean): Piece[] {
    let w = -1
    let b = 0
    let top = lead
    // The word in progress is left out: only words that have ended are read back.
    for (let i = wasLo; i <= wasHi; i++) {
      if (gap[i] > top) (top = gap[i]), (w = i), (b = gapEnd[i])
      if (end[i] > top) (top = end[i]), (w = i), (b = t - 1)
    }
    let inside = -1
    if (!final)
      for (let i = wasLo; i <= wasHi; i++)
        for (const c of chains[i]) for (let k = 0; k < c.s.length; k++) if (c.s[k] > top) (top = c.s[k]), (w = i), (inside = c.at[k])
    const out: Piece[] = []
    if (inside >= base) {
      const r = rows[inside - base]
      const s = r.src[w - r.from]
      if (s < 0) return out
      b = r.exitEnd[s - r.from]
      w = s
    } else if (inside >= 0) return out
    while (w >= 0 && b >= base) {
      const r = rows[b - base]
      const a = r.endStart[w - r.from]
      out.push({ w, a, b })
      if (a < base) break
      const q = rows[a - base]
      const s = q.src[w - q.from]
      if (s < 0) break
      b = q.exitEnd[s - q.from]
      w = s
    }
    return out.reverse()
  }

  /** How well a run of phonemes explains frames a to b, summed over every timing. */
  function fits(layer: Float32Array[], ids: number[], a: number, b: number): number {
    const n = ids.length * 2 + 1
    let s = new Float64Array(n).fill(NONE)
    s[0] = 0
    let first = true
    for (let f = a; f <= b; f++) {
      const lp = layer[f - base]
      const q = new Float64Array(n).fill(NONE)
      for (let k = 0; k < n; k++) {
        let v = first ? (k < 2 ? 0 : NONE) : s[k]
        if (!first && k) v = add(v, s[k - 1])
        if (!first && k > 1 && k % 2 && ids[(k - 1) / 2] !== ids[(k - 3) / 2]) v = add(v, s[k - 2])
        if (v > NONE / 2) q[k] = v + lp[k % 2 ? ids[(k - 1) / 2] : 0]
      }
      s = q
      first = false
    }
    return add(s[n - 1], s[n - 2])
  }

  /** What a layer heard in frames a to b, freely: its likeliest sound frame by frame. */
  function said(layer: Float32Array[], a: number, b: number): string {
    let out = ''
    let last = 0
    for (let f = a; f <= b; f++) {
      const lp = layer[f - base]
      let m = 0
      for (let k = 1; k < V; k++) if (lp[k] > lp[m]) m = k
      if (m && m !== last && m !== BAR) out += tokens[m - 1]
      last = m
    }
    return out
  }

  /**
   * Whether another word was said in this one's place. The model's last layer leans to the text it learnt and may write
   * the right word over a wrong one; an early layer is rougher but says what it heard. So both are asked: how badly the
   * word fits the sound, and how far what each layer heard, up to the neighbours, is from it.
   */
  function another(p: Piece, before: Piece | undefined, after: Piece | undefined): boolean {
    const a = Math.max(base, p.a - 1, before ? before.b + 1 : base)
    const b = Math.min(t - 1, p.b + 2, after ? after.a - 1 : t - 1)
    if (b - a < 2) return false
    const from = Math.max(base, before ? before.b + 1 : a - 4)
    const to = Math.min(t - 1, after ? after.a - 1 : b + 4)
    const ask = (layer: Float32Array[]) => {
      let right = NONE
      let form = ''
      for (const f of words[p.w].forms) {
        const s = fits(layer, [...f].map(id), a, b)
        if (s > right) (right = s), (form = f)
      }
      return { right, form, off: distance(form, said(layer, from, to)) }
    }
    const late = ask(frames)
    const early = ask(earlies)
    let free = 0
    for (let f = a; f <= b; f++) free += Math.max(...frames[f - base])
    const x = [(free - late.right) / late.form.length, early.off / weigh(late.form), early.off, late.off]
    o.debugWord?.(words[p.w].key, x)
    return o.wrong(x[0], x[1], x[2], x[3]) > 0
  }

  function vowels(p: Piece, before: Piece | undefined, after: Piece | undefined) {
    const w = words[p.w]
    // A little of the silence either side, never a neighbour's sound.
    const a = Math.max(base, p.a - 1, before ? before.b + 1 : base)
    const b = Math.min(t - 1, p.b + 2, after ? after.a - 1 : t - 1)
    if (b - a < 2) return
    const ask = (layer: Float32Array[]) => {
      let right = NONE
      let form = ''
      for (const f of w.forms) {
        const s = fits(layer, [...f].map(id), a, b)
        if (s > right) (right = s), (form = f)
      }
      return { right, form }
    }
    const late = ask(frames)
    const early = ask(earlies)
    let sure = NONE
    let seen = ''
    let form = ''
    let xy = [0, 0]
    for (const base of new Set([late.form, early.form]))
      for (const f of slips(base)) {
        if (w.forms.includes(f)) continue
        const ids = [...f].map(id)
        const x = fits(frames, ids, a, b) - late.right
        const y = fits(earlies, ids, a, b) - early.right
        const s = o.sure(x, y)
        if (s > sure) (sure = s), (seen = f), (form = base), (xy = [x, y])
      }
    o.debug?.(w.key, form, seen, xy[0], xy[1])
    if (sure > 0) {
      slipped.add(p.w)
      emit({ type: 'vowel', key: w.key, frame: p.b, expected: form, observed: seen, sure })
    } else if (slipped.delete(p.w)) emit({ type: 'read', key: w.key, frame: p.b })
  }

  /** Whether some place outside words a to b explains the sound so far nearly as well as the best one does. */
  function rivalled(a: number, b: number, margin: number): boolean {
    let top = NONE
    let other = NONE
    for (let w = wasLo; w <= wasHi; w++) {
      let v = Math.max(gap[w], end[w])
      for (const c of chains[w]) for (const x of c.s) if (x > v) v = x
      if (v > top) top = v
      if ((w < a || w > b) && v > other) other = v
    }
    return other > top - margin
  }

  /** The word being said now, once the sounds so far fit nowhere else in the passage and are not mere noise; or -1. */
  function spot(ps: Piece[]): number {
    let top = NONE
    let at = -1
    for (let w = wasLo; w <= wasHi; w++) for (const c of chains[w]) for (const x of c.s) if (x > top) (top = x), (at = w)
    for (let w = wasLo; w <= wasHi; w++) if (Math.max(end[w], gap[w]) > top) (top = Math.max(end[w], gap[w])), (at = w)
    // Whole words found in two places differ only by how the voice came in: the next sounds must say more.
    const margin = ps.length && elsewhere(ps, 0) ? 2 * o.spot : o.spot
    return at >= 0 && top - lead > o.spot && !rivalled(Math.min(ps[0]?.w ?? at, at), at + 1, margin) ? at : -1
  }

  function settle(final: boolean) {
    const ps = path(final)
    if (done) {
      const i = ps.findIndex((p) => p.w === done!.w && Math.abs(p.b - done!.b) < 12)
      if (i > 0) ps.splice(0, i)
    }
    let kept = 0
    let now: Piece | null = null
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i]
      const enough = final || ps.length - 1 - i >= o.after
      if (!enough) break
      const prev = i ? ps[i - 1] : done
      const from = prev ? prev.w + 1 : p.w <= 3 && !heads[p.w] ? 0 : p.w
      const gone = p.w - from
      // A long leap needs more proof: other words, or talk, can sound like one word further on, so the next ones must
      // be heard in order too. Until they are, this and all after it wait.
      // So does a gap before the first word heard: the Basmala said before a surah can sound like its second word.
      // And the Quran repeats itself ("O you who believe" opens many an ayah): where the first words heard are found
      // elsewhere in the passage too, nothing is said until the words that tell the places apart.
      const turned = !prev || gone > o.leap || p.w < prev.w - 6
      const run = gone > o.leap || (gone > 0 && !prev) ? o.proof : 0
      let follows = 0
      while (follows < run && ps[i + follows + 1]?.w === p.w + follows + 1) follows++
      if (follows < run) break
      if (turned && !final && (rivalled(p.w, ps[ps.length - 1].w + 3, o.margin) || (elsewhere(ps, i) && rivalled(p.w, ps[ps.length - 1].w + 3, 2 * o.spot)))) break
      if (!placed) {
        placed = true
        lead = NONE
      }
      if (gone > 0 && !(prev && prev.w >= p.w))
        for (let m = from; m < p.w; m++)
          if (!heard.has(m) && !missed.has(m)) {
            missed.add(m)
            emit({ type: 'skipped', key: words[m].key, frame: p.b })
          }
      if (missed.delete(p.w)) emit({ type: 'read', key: words[p.w].key, frame: p.b })
      if (!heard.has(p.w)) {
        heard.add(p.w)
        emit({ type: 'heard', key: words[p.w].key, frame: p.b })
      }
      // A word standing alone may be someone else's: its vowels are judged only beside a neighbour from the passage.
      // Nor is the first word of all: the Basmala, or breath, before it can be taken for it (Al-Afasy's 113:1:1).
      const beside = ps[i - 1]?.w === p.w - 1 || ps[i + 1]?.w === p.w + 1
      if (beside && !judged.has(p.a) && i) {
        judged.add(p.a)
        if (another(p, ps[i - 1], ps[i + 1])) {
          slipped.add(p.w)
          emit({ type: 'wrong', key: words[p.w].key, frame: p.b })
        } else vowels(p, ps[i - 1], ps[i + 1])
      }
      kept = i
      now = p
    }
    if (!placed && !final) {
      const w = spot(ps)
      if (w >= 0) emit({ type: 'at', key: words[w].key, frame: t - 1 })
    }
    if (now && now.b > atFrame) {
      atFrame = now.b
      emit({ type: 'at', key: words[now.w].key, frame: now.b })
    }
    // What is settled is let go, with a margin for a reading that changes its mind.
    const old = ps[kept - 6]
    if (old && old.a - base > 50) {
      const cut = old.a - base
      rows = rows.slice(cut)
      frames = frames.slice(cut)
      earlies = earlies.slice(cut)
      base = old.a
    }
    if (ps[kept] && ps.length - 1 - kept >= 0 && kept > 0) done = ps[Math.max(0, kept - 1)]
  }

  return {
    /** Frames of the model's two layers of log probabilities, V to a frame. */
    push(last: Float32Array, early: Float32Array) {
      const n = Math.floor(last.length / V)
      for (let f = 0; f < n; f++) {
        const lp = new Float32Array(V)
        for (let k = 0; k < V; k++) lp[k] = Math.max(-14, last[f * V + k])
        frames.push(lp)
        earlies.push(early.slice(f * V, (f + 1) * V))
        step(lp)
      }
      settle(false)
    },
    end: () => settle(true),
    path: () => path(true),
  }
}
export type Judge = ReturnType<typeof createJudge>

const add = (a: number, b: number) => (a > b ? a + Math.log1p(Math.exp(b - a)) : b > NONE / 2 ? b + Math.log1p(Math.exp(a - b)) : a)

/** Consonants learners bring close, which count for less than two unlike ones. */
const CLOSE = ['سص', 'تط', 'دض', 'ذظ', 'كق', 'هح', 'زذ', 'ثس', 'ءع', 'ضظ']
const VOWELLED = 'aiuAIU'
const weight = (c: string) => (VOWELLED.includes(c) ? 0.4 : 1)
const weigh = (s: string) => [...s].reduce((n, c) => n + weight(c), 0)
/** How far a word is from the nearest stretch of what was heard: sounds missing, put in or changed. */
export function distance(word: string, heard: string): number {
  const a = word.replace(/ں/g, 'ن')
  const b = heard.replace(/ں/g, 'ن')
  const swap = (x: string, y: string) =>
    x === y ? 0 : VOWELLED.includes(x) && VOWELLED.includes(y) ? 0.5 : CLOSE.some((c) => c.includes(x) && c.includes(y)) ? 0.7 : 1
  let d: number[] = new Array(b.length + 1).fill(0)
  for (const x of a) {
    const q = [d[0] + weight(x)]
    for (let j = 0; j < b.length; j++) q.push(Math.min(d[j + 1] + weight(x), q[j] + weight(b[j]), d[j] + swap(x, b[j])))
    d = q
  }
  return Math.min(...d)
}

/** The word with one short vowel changed, or one inside it dropped. */
export function slips(form: string): string[] {
  const out: string[] = []
  for (let i = 0; i < form.length; i++) {
    if (!VOWELS.includes(form[i])) continue
    for (const v of VOWELS) if (v !== form[i]) out.push(form.slice(0, i) + v + form.slice(i + 1))
  }
  return out
}

type RefAyah = { s: number; a: number; w: string[]; p: string; o: number[]; waqf: string[][]; iso: string[][]; we?: string }
/** Every right way to say each word of an ayah, from the engine's reference. */
export function formsOf(x: RefAyah): string[][] {
  return x.w.map((_, i) => {
    const joined = x.p.slice(x.o[i], x.o[i + 1] ?? x.p.length).replace(/\|/g, '')
    const set = new Set([joined, ...(x.waqf[i] ?? [])])
    if (i === x.w.length - 1 && x.we) set.add(x.we.replace(/\|/g, ''))
    // Started from: the joined endings with the hamza a fresh start gives.
    const start = /^ء[aiu]/.exec(x.iso[i]?.[0] ?? '')?.[0]
    if (start) for (const f of [...set]) if (!f.startsWith('ء')) set.add(start + f)
    for (const f of x.iso[i] ?? []) set.add(f)
    return [...set].map((f) => f.replace(/\|/g, '')).filter(Boolean)
  })
}
