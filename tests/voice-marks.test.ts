import { describe, expect, it } from 'vitest'
import { awayFrom, voiceMarks, passedOver } from '../src/v2/voiceMarks'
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
  it('does not mark what was only not heard: a reader may start lower down, then go back up', () => {
    expect(voiceMarks('hifz', {}, null, new Set(['67:3:1', '67:3:2', '67:1:1', '67:1:2']), keys, false)).toEqual({})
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

it('says which words Hifz has gone past unheard, and none when the reader goes back', () => {
  const page = [41, 42, 43].flatMap((a) => [1, 2, 3, 4, 5].map((w) => `24:${a}:${w}`))
  const words = (a: number, n: number) => page.filter((k) => k.startsWith(`24:${a}:`)).slice(0, n)
  // 24:41 and 24:43 open alike: three words taken for 41, and then 43.
  const leapt = new Set([...words(41, 3), ...words(43, 4)])
  expect(passedOver(page, leapt)).toEqual(['24:41:4', '24:41:5', ...words(42, 5)])
  // One word further on is no proof yet.
  expect(passedOver(page, new Set([...words(41, 3), '24:43:1']))).toEqual([])
  expect(passedOver(page, new Set([...words(43, 4), ...words(41, 3)]))).toEqual([])
  expect(passedOver(page, new Set())).toEqual([])
})
