import { describe, expect, it } from 'vitest'
import { rowsOf, type QfWord } from '../src/v2/qf'

const w = (k: string): QfWord => ({ k, g: 'x', t: 'x' })

describe('rowsOf: empty lines are heading slots', () => {
  it('name then bismillah above a surah, nothing for At-Tawbah but its name', () => {
    const lines = new Map([
      [1, [w('8:75:1')]],
      [3, [w('9:1:1')]],
      [6, [w('10:1:1')]],
    ])
    const kinds = rowsOf(lines, 6).map((r) => (r.kind === 'name' ? `name${r.surah}` : r.kind))
    expect(kinds).toEqual(['words', 'name9', 'words', 'name10', 'bismillah', 'words'])
  })
  it('a slot at the foot names the surah overleaf, and none after An-Nas', () => {
    expect(rowsOf(new Map([[1, [w('2:286:1')]]]), 2)[1]).toEqual({ kind: 'name', surah: 3 })
    expect(rowsOf(new Map([[1, [w('114:6:1')]]]), 2)[1]).toEqual({ kind: 'blank' })
  })
})
