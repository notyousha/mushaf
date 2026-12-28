/**
 * Strict mode's comparison: the letters an ayah should sound with, against those the Muaalem model heard. Letters only:
 * vowels, length and the rules of tajweed are left alone. Pure, so that it can be measured outside the app.
 *
 * The model gives, for every 40 ms, how likely each sound is. A letter is doubted only when another was heard in its
 * place (or none) AND the model gave the due letter next to no chance anywhere near: a guess that could have gone either
 * way is not told.
 */
/** The model's own list of sounds (vocab.json, `phonemes`), by number; 0 is silence and 1 the end. */
export const SOUNDS = ['', '', 'ء', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ا', '\u06e6', '\u06e5', '\u064e', '\u064f', '\u0650', '\u06ea', 'ـ', '\u0672', '\u0687', '\u06ba', '\u06fe', '\u06dc', '\u0619']
export const SIZE = SOUNDS.length
export const FRAME_MS = 40
/** Scores are kept in a byte: minus the natural log of the chance, times this. */
export const FINE = 16
const LETTER = /[ءبتثجحخدذرزسشصضطظعغفقكلمنهوي\u06ba\u06fe]/
/** Hidden or merged nasals stand for either letter. */
const NASAL = 'من\u06ba\u06fe'
const same = (due: string, got: string) => due === got || (NASAL.includes(due) && NASAL.includes(got) && /[\u06ba\u06fe]/.test(due + got))

export type Doubt = { word: number; due: string; heard: string; /** Frames it was said in. */ from: number; to: number; /** How little the due letter was heard: nats. */ sure: number }
type Tok = { c: string; w: number; last: boolean }
type Got = { c: string; f: number }

/** The letters due, word by word; a doubled one is one. */
export function due(words: string[], first = 1): Tok[] {
  const out: Tok[] = []
  words.forEach((x, i) => {
    const l = [...x].filter((c) => LETTER.test(c))
    const at = out.length
    for (const c of l) if (out[out.length - 1]?.c !== c || !x.includes(c + c)) out.push({ c, w: first + i, last: false })
    if (out.length > at) out[out.length - 1].last = true
  })
  return out
}
/** The letters heard, with the frame each came at. */
export function heard(scores: Uint8Array): Got[] {
  const out: Got[] = []
  let was = -1
  let before = ''
  for (let f = 0; f * SIZE < scores.length; f++) {
    let best = 0
    for (let v = 1; v < SIZE; v++) if (scores[f * SIZE + v] < scores[f * SIZE + best]) best = v
    if (best === was) continue
    was = best
    if (best < 2) continue
    const c = SOUNDS[best]
    // A doubled letter comes twice, with silence between: one letter.
    if (LETTER.test(c) && before !== c) out.push({ c, f })
    before = c
  }
  return out
}

/** At most this share of an ayah's letters may differ: beyond it the reader was elsewhere, or the sound too poor. */
const LOST = 0.35
/** Frames looked at on either side of where the letter was due. */
const NEAR = 3

export function compare(words: string[], first: number, scores: Uint8Array, sure: number): Doubt[] {
  const d = due(words, first)
  const h = heard(scores)
  const n = d.length
  const m = h.length
  if (n < 3 || !m) return []
  // Aligned by the fewest changes; what was said before and after the words costs nothing.
  const W = m + 1
  const cost = new Float32Array((n + 1) * W)
  const way = new Uint8Array((n + 1) * W)
  for (let i = 1; i <= n; i++) {
    cost[i * W] = i
    way[i * W] = 2
    for (let j = 1; j <= m; j++) {
      const sub = cost[(i - 1) * W + j - 1] + (same(d[i - 1].c, h[j - 1].c) ? 0 : 1.1)
      const del = cost[(i - 1) * W + j] + 1
      const ins = cost[i * W + j - 1] + 1
      const k = i * W + j
      if (sub <= del && sub <= ins) (cost[k] = sub), (way[k] = 1)
      else if (del <= ins) (cost[k] = del), (way[k] = 2)
      else (cost[k] = ins), (way[k] = 3)
    }
  }
  let j = 0
  for (let x = 1; x <= m; x++) if (cost[n * W + x] <= cost[n * W + j]) j = x
  const at: (number | null)[] = Array(n).fill(null)
  for (let i = n; i > 0; ) {
    const k = way[i * W + j]
    if (k === 1) at[--i] = --j
    else if (k === 2) i--
    else j--
  }
  const right = at.filter((x, i) => x !== null && same(d[i].c, h[x].c)).length
  if (right < (1 - LOST) * n) return []
  // Cut off at either end, not left out.
  let a = 0
  let b = n
  while (a < n && at[a] === null) a++
  while (b > a && at[b - 1] === null) b--
  const frames = scores.length / SIZE
  const out: Doubt[] = []
  for (let i = a; i < b; i++) {
    const x = at[i]
    if (x !== null && same(d[i].c, h[x].c)) continue
    // Stopping on a word: its last letter may be softened, and the ta of a feminine ending is said as ha.
    if (d[i].last && x !== null && d[i].c === 'ت' && h[x].c === 'ه') continue
    let p = i - 1
    let q = i + 1
    while (p > a && at[p] === null) p--
    while (q < b - 1 && at[q] === null) q++
    const before = p >= a ? h[at[p]!].f : 0
    const after = q < b ? h[at[q]!].f : frames - 1
    const from = x === null ? before : Math.max(before, h[x].f - NEAR)
    const to = x === null ? after : Math.min(after, h[x].f + NEAR)
    const want = NASAL.includes(d[i].c) ? [d[i].c, '\u06ba', '\u06fe'] : [d[i].c]
    let least = 255
    for (let f = from; f <= to && f < frames; f++) for (const c of want) least = Math.min(least, scores[f * SIZE + SOUNDS.indexOf(c)])
    if (least / FINE < sure) continue
    out.push({ word: d[i].w, due: d[i].c, heard: x === null ? '' : h[x].c, from: before, to: after, sure: least / FINE })
  }
  return out
}
