import { describe, expect, it } from 'vitest'
import { withPalettes, type Palette } from '../src/v2/qfWindows'

/** A font of two tables, one of them CPAL with two palettes of three colours. */
function font() {
  const b = new Uint8Array(44 + 4 + 16 + 24)
  const v = new DataView(b.buffer)
  v.setUint32(0, 0x00010000)
  v.setUint16(4, 2)
  const row = (i: number, tag: string, at: number, n: number) => {
    ;[...tag].forEach((c, k) => (b[12 + i * 16 + k] = c.charCodeAt(0)))
    v.setUint32(12 + i * 16 + 8, at)
    v.setUint32(12 + i * 16 + 12, n)
  }
  row(0, 'CPAL', 48, 40)
  row(1, 'glyf', 44, 4)
  v.setUint32(44, 0xdeadbeef)
  ;[0, 3, 2, 6].forEach((x, i) => v.setUint16(48 + i * 2, x))
  v.setUint32(56, 16)
  v.setUint16(60, 0)
  v.setUint16(62, 3)
  for (let i = 0; i < 6; i++) v.setUint32(64 + i * 4, (i << 24) | 0xff)
  return b.buffer
}
/** Every palette, as a browser reads them. */
function read(f: ArrayBuffer) {
  const v = new DataView(f)
  const at = v.getUint32(12 + 8)
  const [size, n, first] = [v.getUint16(at + 2), v.getUint16(at + 4), at + v.getUint32(at + 8)]
  expect(at + v.getUint32(12 + 12)).toBe(f.byteLength)
  return Array.from({ length: n }, (_, p) => Array.from({ length: size }, (_, i) => v.getUint32(first + (v.getUint16(at + 12 + p * 2) + i) * 4) >>> 0))
}
const own = [[0xff, 0x010000ff, 0x020000ff], [0x030000ff, 0x040000ff, 0x050000ff]]

describe('the page fonts, where changing their colours in CSS ends the page', () => {
  // An odd and an even number of palettes lie differently in the file.
  it.each([1, 2, 3, 7])('keeps its own palettes and gains %i', (n) => {
    const extra: Palette[] = Array.from({ length: n }, () => ({ base: 1, colours: [[0, '#112233'], [2, '']] }))
    expect(read(withPalettes(font(), extra)!)).toEqual([...own, ...extra.map(() => [0x332211ff, 0x040000ff, 0])])
  })
  it('leaves every other byte of the font alone', () => {
    const [was, now] = [font(), withPalettes(font(), [{ base: 0, colours: [] }])!]
    expect(new Uint8Array(now, 28, 60)).toEqual(new Uint8Array(was, 28, 60))
  })
  it('is refused where the font is not as expected', () => {
    expect(withPalettes(font(), [{ base: 2, colours: [] }])).toBeNull()
    expect(withPalettes(font(), [{ base: 0, colours: [[3, '#000000']] }])).toBeNull()
  })
})
