import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Mark } from './ReadingPage'
import { bismillahOf, familyOf, loadQf, namesFont, paletteOf, type Edition, type QfPage as Page, type QfWord } from './qf'
import './reading.css'

/** Read by screen readers, out of the line's flow so it never moves a word. */
const SPOKEN = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } as const

type Props = {
  ed: Edition
  n: number
  tajweed: boolean
  /** While the reader recites: the words said show their tajweed colours, even where the page is plain. */
  reciting?: boolean
  tone: 'light' | 'dark' | 'sepia'
  ink: string
  bg: string
  current?: string | null
  ayahNow?: string | null
  /** Where the reading began on this page: words from here to the bubble take the read colour, the rest grey (as ReadingPage). */
  trail?: string | null
  /** Recite and Hifz: marked words, the words shown (null: all), and a tap on a word. */
  marks?: Record<string, Mark>
  shown?: Set<string> | null
  onWord?: (key: string) => void
  onFail: () => void
  /** The surah's name in its ornate band; false: plain. */
  band?: boolean
  /** Waiting out of sight beside the page shown (pageTurn.ts): 1 the next, -1 the previous. */
  side?: 1 | -1
}

const NO_MARKS: Record<string, Mark> = {}
/* The mark colours of tokens.css (light and gold paper) and shell.css .pg-dim (dark), as palette colours:
   CSS colour cannot reach the V4 colour glyphs. Keep in step with those tokens. */
export const MARK_INK: Record<'light' | 'dark', Record<Exclude<Mark, 'next'>, string>> = {
  light: { mistake: '#c62828', harakat: '#8a6400', tajweed: '#b86a00', unsure: '#9a938a' },
  dark: { mistake: '#ff6f61', harakat: '#ffd23f', tajweed: '#f2a43a', unsure: '#8f8b84' },
}

/** What the words already read are inked with. */
export const readInkOf = (tone: 'light' | 'dark' | 'sepia') => (tone === 'dark' ? '#b7b8f4' : '#3140b0')

/**
 * One printed page, whole on the screen: fifteen lines spread over the height available, the type sized
 * so the longest line fills the width, every line justified as printed. Never scrolls.
 */
export const QfPage = memo(function QfPage({ ed, n, tajweed, reciting = false, tone, ink, bg, current = null, ayahNow = null, trail = null, marks = NO_MARKS, shown = null, onWord, onFail, side, band = true }: Props) {
  const [data, setData] = useState<{ page: Page; bism: QfWord[] } | null>(null)
  const [failed, setFailed] = useState(false)
  // Said once it is the page shown: a neighbour that cannot load says nothing, and one brought in does not load again.
  useEffect(() => {
    if (failed && !side) onFail()
  }, [failed, side, onFail])
  const [fs, setFs] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const widest = useRef(0)
  // Lines well short of the widest (a surah's last line, the opening pages) sit centred, as printed.
  const [short, setShort] = useState<number[]>([])
  const [bubble, setBubble] = useState<{ x: number; y: number; w: number; h: number; jump: number; jumped: boolean } | null>(null)
  // The read colour, as a palette: the V4 letters are colour glyphs that CSS colour cannot reach.
  const readInk = readInkOf(tone)
  const order = useMemo(
    () => new Map((data?.page.rows ?? []).flatMap((r) => (r.kind === 'words' ? r.words : [])).filter((w) => w.k).map((w, i) => [w.k!, i])),
    [data],
  )
  const from = trail && current ? order.get(trail) : undefined
  const to = current ? order.get(current) : undefined

  useEffect(() => {
    let live = true
    setData(null)
    setFailed(false)
    setFs(0)
    widest.current = 0
    setShort([])
    void (async () => {
      const page = await loadQf(ed, n)
      const needs = page.rows.some((r) => r.kind === 'bismillah')
      const bism = needs ? await bismillahOf(ed) : []
      const sample = (ws: QfWord[]) => ws.map((w) => w.g).join('')
      const loads = [document.fonts.load(`40px '${familyOf(ed, n)}'`, sample(page.rows.flatMap((r) => (r.kind === 'words' ? r.words : []))))]
      if (needs) loads.push(document.fonts.load(`40px '${familyOf(ed, 1)}'`, sample(bism)))
      if (page.rows.some((r) => r.kind === 'name')) loads.push(document.fonts.load(`40px '${namesFont()}'`, 'surah001'))
      const faces = await Promise.all(loads)
      if (faces.some((f) => !f.length)) throw new Error('font did not load')
      if (live) setData({ page, bism })
    })().catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [ed, n])

  // Measure each line at 100px, then size the type to the box; again whenever the box or a word changes size. A word
  // does when its font arrives late: Safari drops the loaded page fonts for a moment each time a style sheet is added
  // (another tab's, or a palette), and a page measured then was drawn at a third of its width (owner, 22 December).
  useLayoutEffect(() => {
    const el = box.current
    if (!data || !el) return
    const lines = [...el.querySelectorAll<HTMLElement>('.qf-line[data-row]')]
    const fit = () => {
      const had = [el.className, el.style.fontSize]
      el.classList.add('qf-measure')
      el.style.fontSize = '100px'
      const ws = lines.map((l) => [Number(l.dataset.row), l.scrollWidth])
      ;[el.className, el.style.fontSize] = had
      widest.current = Math.max(1, ...ws.map((x) => x[1]))
      const next = ws.filter((x) => x[1] < widest.current * 0.72).map((x) => x[0])
      setShort((s) => (s.join() === next.join() ? s : next))
      const rowH = el.clientHeight / 15
      setFs(Math.min((el.clientWidth * 100) / widest.current, rowH / 1.55))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    for (const l of lines) if (l.lastElementChild) ro.observe(l.lastElementChild)
    return () => ro.disconnect()
  }, [data])

  // The glass bubble, sized from the word's ink and centred on it.
  useLayoutEffect(() => {
    const root = box.current
    const el = current && fs && root ? root.querySelector<HTMLElement>(`[data-k="${current}"]`) : null
    if (!el || !root) return setBubble(null)
    const ctx = document.createElement('canvas').getContext('2d')
    const size = parseFloat(getComputedStyle(el).fontSize)
    let up = size * 0.5
    let down = size * 0.3
    let ink = el.offsetWidth
    let baseline = el.offsetHeight * 0.7
    if (ctx) {
      ctx.font = `${size}px '${familyOf(ed, n)}'`
      const m = ctx.measureText(el.textContent ?? '')
      const fa = m.fontBoundingBoxAscent || size * 1.1
      const fd = m.fontBoundingBoxDescent || size * 0.6
      baseline = (el.offsetHeight - (fa + fd)) / 2 + fa
      up = m.actualBoundingBoxAscent
      down = m.actualBoundingBoxDescent
      ink = (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || 0)
    }
    // Layout offsets, not the on-screen box: in Hifz a word being revealed is still lowered and shrunk by its
    // rising transition (.rp-hidden), and measuring that put the bubble below the line (owner, 10 Dec).
    let left = 0
    let top = 0
    for (let p: HTMLElement | null = el; p && p !== root; p = p.offsetParent as HTMLElement | null) {
      left += p.offsetLeft
      top += p.offsetTop
    }
    const h = Math.round(Math.max(up + down, size * 1.1) + 10)
    const w = Math.round(Math.max(ink, el.offsetWidth) + 16)
    const x = Math.round(left + el.offsetWidth / 2 - w / 2)
    const y = Math.round(top + baseline - (up - down) / 2 - h / 2)
    setBubble((p) => {
      const jumped = !!p && Math.abs(p.y - y) > size
      return { x, y, w, h, jump: jumped ? p!.jump + 1 : (p?.jump ?? 0), jumped }
    })
  }, [current, fs, data, ed, n])

  const fam = (p: number) => ({
    fontFamily: `'${familyOf(ed, p)}'`,
    fontPalette: ed === 'v4' ? paletteOf(p, tajweed, tone, ink, bg) : undefined,
  })
  const word = (w: QfWord, i: number) => {
    const at = w.k ? order.get(w.k) : undefined
    const now = !!w.k && w.k === current
    const read = (at !== undefined && from !== undefined && to !== undefined && at >= from && at < to) || (!!w.k && !!ayahNow && !current && w.k.startsWith(`${ayahNow}:`))
    const ahead = !now && !read && from !== undefined && to !== undefined
    const mark = w.k ? marks[w.k] : undefined
    const hidden = !!shown && !!w.k && !shown.has(w.k)
    const markInk = mark && mark !== 'next' ? MARK_INK[tone === 'dark' ? 'dark' : 'light'][mark] : null
    const tint = markInk ?? (read ? readInk : reciting && now ? ink : null)
    return (
      <span
        key={i}
        data-k={w.k}
        data-t={w.t || undefined}
        aria-hidden="true"
        className={`qf-w${ahead ? ' qf-ahead' : ''}${mark ? ` rp-${mark}` : ''}${shown && w.k ? (hidden ? ' rp-hidden' : ' rp-shown') : ''}${onWord && w.k ? ' qf-tap' : ''}`}
        // A mark inks every letter, tajweed colours included; the read colour leaves the tajweed colours.
        style={tint ? (ed === 'v4' ? { fontPalette: paletteOf(n, (tajweed || reciting) && !markInk, tone, tint, bg, reciting) } : { color: tint }) : undefined}
        onClick={onWord && w.k ? () => onWord(w.k!) : undefined}
      >
        {w.g}
      </span>
    )
  }

  if (!data) return <div className={`qf qf-loading${side ? ' pg-side' : ''}`} data-n={n} data-side={side} ref={box} aria-label={side ? undefined : 'Loading the page'} aria-hidden={side ? true : undefined} role={side ? undefined : 'status'} />
  const rows = data.page.rows
  return (
    <div
      ref={box}
      className={`qf rp-quick qf-${ed}${fs ? '' : ' qf-measure'}${rows.length < 15 ? ' qf-short' : ''}${side ? ' pg-side' : ''}`}
      data-n={n}
      data-side={side}
      aria-hidden={side ? true : undefined}
      // --qf-w: the lines' printed width at this size. Where the height sets the type (a phone on its side)
      // the rows keep it and centre, instead of the words spreading across the screen. The box itself keeps
      // its size, so this never feeds back into the measuring above.
      style={{ fontSize: fs || 100, color: ink, ['--qf-w' as string]: fs ? `${Math.ceil((widest.current * fs) / 100) + 2}px` : undefined }}
      dir="rtl"
      lang="ar"
    >
      <div
        key={bubble?.jump ?? 0}
        className={`bubble${bubble?.jumped ? ' jump' : ''}`}
        aria-hidden="true"
        style={bubble ? { opacity: 1, width: bubble.w, height: bubble.h, transform: `translate(${bubble.x}px, ${bubble.y}px)` } : { opacity: 0 }}
      />
      {rows.map((r, i) => {
        if (r.kind === 'blank') return <div key={i} className="qf-row" />
        if (r.kind === 'name')
          return (
            <div key={i} className={`qf-row rp-header qf-name${band ? '' : ' plain'}`}>
              {/* The font's own drawings: the word surah, and this one's name. */}
              <span style={{ fontFamily: `'${namesFont()}'` }} role="img" aria-label={`Surah ${r.surah}`}>
                <i>surah</i>
                <i>{String(r.surah).padStart(3, '0')}</i>
              </span>
            </div>
          )
        if (r.kind === 'bismillah')
          return (
            <div key={i} className="qf-row qf-line qf-bism" style={fam(1)} aria-hidden="true">
              {data.bism.map((w, j) => (
                <span key={j}>{w.g}</span>
              ))}
            </div>
          )
        // Hifz: a screen reader hears only what is uncovered.
        const text = r.words.filter((w) => !shown || !w.k || shown.has(w.k)).map((w) => w.t).filter(Boolean).join(' ')
        return (
          <div key={i} data-row={i} data-now={r.words.some((w) => w.k && (w.k === current || (ayahNow && w.k.startsWith(`${ayahNow}:`)))) || undefined} className={`qf-row qf-line${short.includes(i) ? ' qf-centre' : ''}${shown ? ' qf-ruled' : ''}`} style={fam(n)}>
            <span style={SPOKEN}>{text}</span>
            {r.words.map(word)}
          </div>
        )
      })}
    </div>
  )
})
