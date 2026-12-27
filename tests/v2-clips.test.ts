import { expect, it } from 'vitest'
import { withSlip, type VoiceMistake } from '../src/v2/useRecitation'

const slip = (n: number, clip = true) => ({ type: 'mistake', id: `s${n}`, status: 'confirmed', kind: 'wrong', key: `2:1:${n}`, confidence: 1, timeMs: 0, clip: clip ? new Int16Array(1) : undefined }) as VoiceMistake

it('keeps every mark, and the sound of the twenty newest', () => {
  let m: Record<string, VoiceMistake> = {}
  for (let n = 0; n < 25; n++) m = withSlip(m, slip(n))
  expect(Object.keys(m)).toHaveLength(25)
  expect(Object.values(m).filter((x) => x.clip).map((x) => x.id)).toEqual(Array.from({ length: 20 }, (_, i) => `s${i + 5}`))
  expect(withSlip(m, slip(24, false)).s24.clip).toBeDefined()
})
