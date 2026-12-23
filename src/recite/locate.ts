/**
 * Where in the whole Quran is the reader? The judge and the engine look inside the passage of the page shown; a reader
 * who recites something else was found only after the engine had insisted on it for eight words, ten seconds and more.
 * This holds the sounds heard last against every ayah at once: the fewest sounds changed, missing or put in (Myers'
 * bit-parallel search, one pass over the text), and a place is given only when nowhere else comes close.
 */
export type Spoken = { s: number; a: number; p: string; o: number[] }
export type Found = { s: number; a: number; w: number; /** The word the matched sounds begin at. */ from: { s: number; a: number; w: number } }

export const LOCATE = {
  /** How many of the last sounds are looked for, the longest first. */
  sizes: [31, 24, 18, 14, 11],
  /** The share of them that may differ. */
  off: 0.26,
  /** How many more must differ at the next best place. */
  margin: [3, 3, 3, 3, 3],
}

/** Said before any recitation, wherever it starts: the Basmala, and the Isti'adha, which 16:98 nearly spells out. */
const OPENING = (x: Spoken, i: number) => (x.s === 1 && x.a === 1) || (x.s === 27 && x.a === 30 && i >= x.o.length - 4) || (x.s === 16 && x.a === 98 && i >= x.o.length - 5)

export function createLocator(ayahs: Spoken[], tokens: string, options: Partial<typeof LOCATE> = {}) {
  const o = { ...LOCATE, ...options }
  const id = (c: string) => tokens.indexOf(c === 'ں' ? 'ن' : c) + 1
  const total = ayahs.reduce((n, x) => n + x.p.length, 0)
  const text = new Uint8Array(total)
  /** For each sound: its word, counted through the whole text. */
  const wordOf = new Int32Array(total)
  const words: { s: number; a: number; w: number }[] = []
  let n = 0
  for (const x of ayahs)
    x.o.forEach((from, i) => {
      if (OPENING(x, i)) {
        // A sound nobody makes, so nothing is matched across the hole.
        text[n] = 255
        wordOf[n++] = words.length
      } else
        for (const c of x.p.slice(from, x.o[i + 1] ?? x.p.length))
          if (c !== '|') {
            text[n] = id(c)
            wordOf[n++] = words.length
          }
      words.push({ s: x.s, a: x.a, w: i + 1 })
    })
  const dist = new Uint8Array(n)
  const sounds = (s: number, a: number, from: number, to?: number) => {
    const x = ayahs.find((y) => y.s === s && y.a === a)
    return x ? [...x.p.slice(x.o[from], to === undefined ? undefined : x.o[to])].filter((c) => c !== '|').map(id) : []
  }
  /** What is said before a recitation, wherever it starts: the Basmala, and the Isti'adha ("I seek refuge", 2:67, "in Allah from Satan", 16:98). */
  const openings = [sounds(1, 1, 0), [...sounds(2, 67, 14, 15), ...sounds(16, 98, 4)]].filter((x) => x.length > 6)

  /** What was said after the last of them, which gives no place away; null while one is under way. */
  function past(heard: number[]): number[] | null {
    let after = 0
    for (const said of openings) {
      const m = said.length
      // It may already have been half said when the listening began, so a match may start anywhere in it at the first sound.
      let row = new Array<number>(m + 1).fill(0)
      let end = -1
      let least = Infinity
      heard.forEach((h, j) => {
        const next = [0]
        for (let k = 1; k <= m; k++) next[k] = Math.min(row[k - 1] + (said[k - 1] === h ? 0 : 1), row[k] + 1, next[k - 1] + 1)
        row = next
        if (row[m] <= Math.min(m, j + 1) * (j + 1 < m ? 0.2 : 0.3) && (row[m] <= least || j - end > m / 2)) (least = row[m]), (end = j)
      })
      if (end < heard.length - 1) for (let k = 6; k < m; k++) if (heard.length > 5 && row[k] <= Math.min(k, heard.length) * 0.17) return null
      after = Math.max(after, end + 1)
    }
    return heard.slice(after)
  }

  function look(heard: number[], m: number, margin: number): Found | null {
    const peq = new Int32Array(256)
    const p = heard.slice(-m)
    for (let i = 0; i < m; i++) peq[p[i]] |= 1 << i
    const high = 1 << (m - 1)
    let pv = -1
    let mv = 0
    let score = m
    let best = m
    let at = -1
    for (let j = 0; j < n; j++) {
      const eq = peq[text[j]]
      const xv = eq | mv
      const xh = (((eq & pv) + pv) ^ pv) | eq
      let ph = mv | ~(xh | pv)
      let mh = pv & xh
      if (ph & high) score++
      else if (mh & high) score--
      ph <<= 1
      mh <<= 1
      pv = mh | ~(xv | ph)
      mv = ph & xv
      dist[j] = score
      if (score < best) (best = score), (at = j)
    }
    if (at < 0 || best > m * o.off) return null
    // The end is where the last sound is, which the fewest changes may put a sound or two early.
    for (let j = 0; j < n; j++) if (dist[j] < best + margin && Math.abs(j - at) > m / 2) return null
    const from = words[wordOf[Math.max(0, at - m + 1)]]
    return { ...words[wordOf[at]], from }
  }

  return {
    /** The place of the last sounds heard (token ids, newest last), or null while they could be from two places or from none. */
    find(heard: number[]): Found | null {
      const h = past(heard.map((k) => (tokens[k - 1] === 'ں' ? id('ن') : k)))
      if (!h) return null
      for (let i = 0; i < o.sizes.length; i++) {
        if (h.length < o.sizes[i]) continue
        const f = look(h, o.sizes[i], o.margin[i])
        if (f) return f
      }
      return null
    },
  }
}
export type Locator = ReturnType<typeof createLocator>
