import type { Mark } from './ReadingPage'
import type { Passage, VoiceMistake, VoicePos } from './useRecitation'

/** The marks of a slip, which a tap on the word explains. */
export const STANDS: ReadonlySet<Mark | undefined> = new Set<Mark>(['mistake', 'harakat', 'saved', 'maybe'])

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
  // A word merely not heard is not marked here: the second listener (judge.ts) calls those left out, and a reader who
  // goes back to an earlier ayah has skipped nothing between.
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

/**
 * Hifz: the words the reader has gone past without their being heard, from the first word heard here to where three in a
 * row were last heard. Two ayahs that open alike (24:41 and 24:43) can move the place on by ayahs; what lies between would
 * stay hidden for good. `heard` is in the order the words were heard, so going back to an earlier ayah passes nothing.
 */
export function passedOver(keys: string[], heard: Set<string>): string[] {
  const place = new Map(keys.map((k, i) => [k, i]))
  const said = [...heard].flatMap((k) => place.get(k) ?? [])
  let to = 0
  for (let i = 2; i < said.length; i++) if (said[i] === said[i - 1] + 1 && said[i] === said[i - 2] + 2) to = said[i]
  return keys.slice(Math.min(...said, to), to).filter((k) => !heard.has(k))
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
