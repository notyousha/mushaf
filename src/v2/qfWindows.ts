/**
 * Chrome, Edge and the rest of Chromium on Windows end the whole page ("Aw, Snap!") some time after a colour font whose
 * colours were changed with two or more `override-colors` is let go: Skia frees the list of them as if it held one
 * (github.com/brave/brave-browser/issues/59300, seen here in Chrome and Edge 159, December 2026). A few pages of the
 * mushaf turned are enough. There, and only there, the colours are written into the font's own palettes, in memory, and
 * a word names its palette with no override. The letters are not touched.
 */
export const paletteCrash = typeof navigator !== 'undefined' && /^Win/.test(navigator.platform ?? '') && /Chrome\//.test(navigator.userAgent)

/** A palette of the font's own, with some of its colours changed: entry number to '#rrggbb', or '' for nothing drawn. */
export type Palette = { base: number; colours: [number, string][] }

/** The font with these palettes after its own (CPAL table, OpenType 1.9). Null when it is not a colour font as expected. */
export function withPalettes(font: ArrayBuffer, extra: Palette[]): ArrayBuffer | null {
  const v = new DataView(font)
  const tables = v.getUint16(4)
  let entry = -1
  for (let i = 0; i < tables; i++) if (v.getUint32(12 + i * 16) === 0x4350414c) entry = 12 + i * 16
  if (entry < 0) return null
  const at = v.getUint32(entry + 8)
  const size = v.getUint16(at + 2)
  const own = v.getUint16(at + 4)
  const colours = at + v.getUint32(at + 8)
  const all = own + extra.length
  if (extra.some((p) => p.base >= own || p.colours.some(([i]) => i >= size)) || all * size > 0xffff) return null
  // Kept on a multiple of four, as every table is: the sum below is taken four bytes at a time.
  const head = (12 + all * 2 + 3) & ~3
  const length = head + all * size * 4
  const start = (font.byteLength + 3) & ~3
  const out = new Uint8Array(start + length)
  out.set(new Uint8Array(font))
  const o = new DataView(out.buffer)
  // Version 0: how many colours a palette has, how many palettes, how many colours in all, and where they begin.
  o.setUint16(start + 2, size)
  o.setUint16(start + 4, all)
  o.setUint16(start + 6, all * size)
  o.setUint32(start + 8, head)
  for (let p = 0; p < all; p++) {
    o.setUint16(start + 12 + p * 2, p * size)
    const from = colours + v.getUint16(at + 12 + (p < own ? p : extra[p - own].base) * 2) * 4
    const to = start + head + p * size * 4
    for (let i = 0; i < size; i++) o.setUint32(to + i * 4, v.getUint32(from + i * 4))
    // Stored blue, green, red, alpha.
    for (const [i, c] of p < own ? [] : extra[p - own].colours) {
      const n = c ? parseInt(c.slice(1), 16) : 0
      o.setUint32(to + i * 4, c ? (((n & 0xff) << 24) | ((n & 0xff00) << 8) | ((n >> 8) & 0xff00) | 0xff) >>> 0 : 0)
    }
  }
  let sum = 0
  for (let i = 0; i < length; i += 4) sum = (sum + o.getUint32(start + i)) >>> 0
  o.setUint32(entry + 4, sum)
  o.setUint32(entry + 8, start)
  o.setUint32(entry + 12, length)
  return out.buffer
}

const wanted: Palette[] = []
const numbers = new Map<string, number>()
const files = new Map<string, Promise<void>>()
const loaded = new Map<string, { file: ArrayBuffer; face: FontFace; has: number }>()

/** Puts the font in the page with every palette asked for so far. A face made from bytes is there at once: no blank page. */
function put(family: string, file: ArrayBuffer) {
  const was = loaded.get(family)
  // Colours that cannot be written leave the font as it came: its letters are right, and its own colours readable.
  let made: ArrayBuffer | null = null
  try {
    made = withPalettes(file, wanted)
  } catch {
    // Not laid out as expected.
  }
  const face = new FontFace(family, made ?? file)
  document.fonts.add(face)
  if (was) document.fonts.delete(was.face)
  loaded.set(family, { file, face, has: wanted.length })
  return face.load()
}

/** Loads a page's font from its uncompressed file, which is the one that can be written in. */
export function loadFace(family: string, url: string): Promise<void> {
  let p = files.get(family)
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`font: HTTP ${r.status}`)
        return r.arrayBuffer()
      })
      .then((b) => put(family, b))
      .then(() => {})
    p.catch(() => files.delete(family))
    files.set(family, p)
  }
  return p
}

/** The number of this palette in the fonts, `own` being how many they come with. */
export function paletteNumber(family: string, own: number, p: Palette): number {
  const id = JSON.stringify(p)
  let n = numbers.get(id)
  if (n === undefined) {
    n = own + wanted.length
    numbers.set(id, n)
    wanted.push(p)
  }
  const f = loaded.get(family)
  if (f && f.has <= n - own) void put(family, f.file).catch(() => {})
  return n
}
