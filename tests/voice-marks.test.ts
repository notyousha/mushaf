import { describe, expect, it } from 'vitest'
import { awayFrom, voiceMarks } from '../src/v2/voiceMarks'
import type { VoiceMistake, VoicePos } from '../src/v2/useRecitation'

// Al-Mulk 1-4, shortened: three words to an ayah.
const keys = ['67:1:1', '67:1:2', '67:1:3', '67:2:1', '67:2:2', '67:2:3', '67:3:1', '67:3:2', '67:3:3', '67:4:1']
const slip = (kind: VoiceMistake['kind'], key: string): Record<string, VoiceMistake> => ({ a: { type: 'mistake', id: 'a', status: 'confirmed', kind, key, confidence: 1, timeMs: 0 } })
const at = (key: string, state: VoicePos['state'] = 'locked'): VoicePos => ({ type: 'position', key, expectedKey: null, state, confidence: 1, timeMs: 0, withdrawn: [] })

describe('what the voice marks on the page', () => {
  it('marks a whole skipped ayah, not only the first word the engine names', () => {
    // As the engine reported Al-Husary with ayah 2 cut out: skipped_passage at its first word, then 3:1 heard.
    const heard = new Set(['67:1:1', '67:1:2', '67:1:3', '67:2:1', '67:3:1'])
    const m = voiceMarks('recite', slip('skipped', '67:2:1'), null, heard, keys, false)
    expect(Object.keys(m)).toEqual(['67:2:1', '67:2:2', '67:2:3'])
  })
  it('marks words passed over without being heard, once the voice is two words past them', () => {
    // 1:3 and the whole of ayah 2 never heard; the voice is now at 3:2.
    const heard = new Set(['67:1:1', '67:1:2', '67:3:1', '67:3:2'])
    expect(voiceMarks('hifz', {}, null, heard, keys, false)).toEqual({ '67:1:3': 'mistake', '67:2:1': 'mistake', '67:2:2': 'mistake', '67:2:3': 'mistake' })
    // Only one word past the gap: not yet.
    expect(voiceMarks('hifz', {}, null, new Set(['67:1:1', '67:1:3']), keys, false)).toEqual({})
    // Nothing missed on a clean reading.
    expect(voiceMarks('hifz', {}, null, new Set(keys.slice(0, 6)), keys, false)).toEqual({})
  })
  it('shows a tashkeel slip in its own colour, and a wrong word over it', () => {
    expect(voiceMarks('recite', slip('harakat', '67:1:2'), null, new Set(), keys, false)).toEqual({ '67:1:2': 'harakat' })
    expect(voiceMarks('recite', slip('wrong', '67:1:2'), null, new Set(), keys, false)).toEqual({ '67:1:2': 'mistake' })
  })
  it('notices going to another surah, and marks the word where the page was left', () => {
    const p = { surah: 67, fromAyah: 1, toAyah: 30 }
    expect(awayFrom(p, at('114:2:2'))).toEqual({ s: 114, a: 2 })
    expect(awayFrom(p, at('67:5:1'))).toBeNull()
    expect(awayFrom(p, at('114:2:2', 'ambiguous'))).toBeNull()
    const m = voiceMarks('recite', {}, null, new Set(['67:1:1', '67:1:2', '67:1:3', '67:2:1']), keys, true)
    expect(m).toEqual({ '67:2:2': 'mistake' })
  })
})
