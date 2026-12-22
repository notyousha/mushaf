import type { Mark } from './ReadingPage'
import type { Passage, VoiceMistake, VoicePos } from './useRecitation'

/** Reciting from another surah, or from before the page's passage: the engine follows you there but never flags it. */
export function awayFrom(passage: Passage | null, pos: VoicePos | null): { s: number; a: number } | null {
  const k = pos?.state === 'locked' ? pos.key : null
  if (!k || !passage) return null
  const [s, a] = k.split(':').map(Number)
  return s !== passage.surah || a < passage.fromAyah ? { s, a } : null
}

/** What the voice marks on the page's words (in page order, `keys`). */
export function voiceMarks(mode: 'recite' | 'hifz', mistakes: Record<string, VoiceMistake>, pos: VoicePos | null, heard: Set<string>, keys: string[], away: boolean): Record<string, Mark> {
  const m: Record<string, Mark> = {}
  for (const x of Object.values(mistakes)) {
    if (x.kind === 'harakat') {
      m[x.key] ??= 'harakat'
      continue
    }
    m[x.key] = 'mistake'
    // A skipped passage is reported at its first word only: mark every word up to where the voice picked up again.
    if (x.kind !== 'skipped') continue
    const i = keys.indexOf(x.key)
    for (let j = i + 1; i >= 0 && j < keys.length && !heard.has(keys[j]); j++) m[keys[j]] = 'mistake'
  }
  // Passed over without a word heard: anything the voice went by, two heard words behind it, is missed. On a clean
  // Al-Husary Al-Mulk 1-5 the engine was heard on every word in order (10 Dec 2026), so a gap is a real skip, even
  // when the engine itself never confirms one. Two behind, as the engine's own omissionDue waits, so a word the
  // tracker withdraws and re-places does not flash red.
  const seen = keys.map((k) => heard.has(k))
  const first = seen.indexOf(true)
  const last = seen.lastIndexOf(true)
  let behind = 0
  for (let j = last; j > first; j--) {
    if (seen[j] && ++behind < 2) continue
    if (behind >= 2 && !seen[j]) m[keys[j]] ??= 'mistake'
  }
  // Gone somewhere else: mark the word after the last one heard here, where the reading should go on.
  if (away) {
    let last = -1
    keys.forEach((k, i) => heard.has(k) && (last = i))
    const k = keys[last + 1]
    if (k) m[k] = 'mistake'
  }
  if (pos?.key && (pos.state === 'ambiguous' || pos.state === 'lost') && !m[pos.key]) m[pos.key] = 'unsure'
  // The faint next-word cue, only with the text visible: in hifz it would give the hidden word away.
  if (mode === 'recite' && pos?.state === 'locked' && pos.expectedKey && pos.expectedKey !== pos.key && !m[pos.expectedKey]) m[pos.expectedKey] = 'next'
  return m
}

const VOWEL: Record<string, string> = { a: 'fatha', i: 'kasra', u: 'damma' }
/** The one short vowel that differs between the sounds expected and heard, in words. Empty when it is not that simple. */
export function vowelSlip(expected?: string, observed?: string): string {
  if (!expected || !observed || expected.length !== observed.length) return ''
  const at = [...expected].flatMap((c, i) => (c === observed[i] ? [] : [i]))
  const was = VOWEL[expected[at[0]]]
  const is = VOWEL[observed[at[0]]]
  return at.length === 1 && was && is ? `Heard a ${is} where a ${was} is written.` : ''
}
