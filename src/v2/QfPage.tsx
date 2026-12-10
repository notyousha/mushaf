import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { bismillahOf, familyOf, loadQf, namesFont, paletteOf, type Edition, type QfPage as Page, type QfWord } from './qf'

/** Read by screen readers, out of the line's flow so it never moves a word. */
const SPOKEN = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } as const

type Props = {
  ed: Edition
  n: number
  tajweed: boolean
  tone: 'light' | 'dark' | 'sepia'
  ink: string
  bg: string
  current?: string | null
  ayahNow?: string | null
  /** Where the reading began on this page: words from here to the bubble take the read colour, the rest grey (as ReadingPage). */
  trail?: string | null
  onFail: () => void
}

/**
 * One printed page, whole on the screen: fifteen lines spread over the height available, the type sized
 * so the longest line fills the width, every line justified as printed. Never scrolls.
 */
export const QfPage = memo(function QfPage({ ed, n, tajweed, tone, ink, bg, current = null, ayahNow = null, trail = null, onFail }: Props) {
  const [data, setData] = useState<{ page: Page; bism: QfWord[] } | null>(null)
  const [fs, setFs] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const widest = useRef(0)
  // Lines well short of the widest (a surah's last line, the opening pages) sit centred, as printed.
  const [short, setShort] = useState<number[]>([])
  const [bubble, setBubble] = useState<{ x: number; y: number; w: number; h: number; jump: number; jumped: boolean } | null>(null)
  // The read colour of the Classic page, here as a palette: the V4 letters are colour glyphs that CSS colour cannot reach.
  const readInk = tone === 'dark' ? '#b7b8f4' : '#3140b0'
  const order = useMemo(
    () => new Map((data?.page.rows ?? []).flatMap((r) => (r.kind === 'words' ? r.words : [])).filter((w) => w.k).map((w, i) => [w.k!, i])),
    [data],
  )
  const from = trail && current ? order.get(trail) : undefined
  const to = current ? order.get(current) : undefined

  useEffect(() => {
    let live = true
    setData(null)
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
      if (page.rows.some((r) => r.kind === 'name')) loads.push(document.fonts.load(`40px '${namesFont()}'`, '001'))
      const faces = await Promise.all(loads)
      if (faces.some((f) => !f.length)) throw new Error('font did not load')
      if (live) setData({ page, bism })
    })().catch(() => live && onFail())
    return () => {
      live = false
    }
  }, [ed, n, onFail])

  // Measure each line at 100px once, then size the type to the box; again whenever the box changes size.
  useLayoutEffect(() => {
    const el = box.current
    if (!data || !el) return
    if (!widest.current) {
      const ws = [...el.querySelectorAll<HTMLElement>('.qf-line[data-row]')].map((l) => [Number(l.dataset.row), l.scrollWidth])
      widest.current = Math.max(1, ...ws.map((x) => x[1]))
      setShort(ws.filter((x) => x[1] < widest.current * 0.72).map((x) => x[0]))
    }
    const fit = () => {
      const rowH = el.clientHeight / 15
      setFs(Math.min((el.clientWidth * 100) / widest.current, rowH / 1.55))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [data])

  // The same glass bubble as the Classic page, sized from the word's ink and centred on it.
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
    const r = el.getBoundingClientRect()
    const b = root.getBoundingClientRect()
    const h = Math.round(Math.max(up + down, size * 1.1) + 10)
    const w = Math.round(Math.max(ink, r.width) + 16)
    const x = Math.round(r.left - b.left + r.width / 2 - w / 2)
    const y = Math.round(r.top - b.top + baseline - (up - down) / 2 - h / 2)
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
    return (
      <span
        key={i}
        data-k={w.k}
        data-t={w.t || undefined}
        aria-hidden="true"
        className={ahead ? 'qf-ahead' : undefined}
        style={read ? (ed === 'v4' ? { fontPalette: paletteOf(n, tajweed, tone, readInk, bg) } : { color: readInk }) : undefined}
      >
        {w.g}
      </span>
    )
  }

  if (!data) return <div className="qf qf-loading" ref={box} aria-label="Loading the page" role="status" />
  const rows = data.page.rows
  return (
    <div
      ref={box}
      className={`qf rp-quick qf-${ed}${fs ? '' : ' qf-measure'}${rows.length < 15 ? ' qf-short' : ''}`}
      style={{ fontSize: fs || 100, color: ink }}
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
            <div key={i} className="qf-row rp-header qf-name">
              <span style={{ fontFamily: `'${namesFont()}'` }} aria-label={`Surah ${r.surah}`}>
                {String(r.surah).padStart(3, '0')}
              </span>
            </div>
          )
        if (r.kind === 'bismillah')
          return (
            <div key={i} className="qf-row qf-line qf-centre" style={fam(1)} aria-hidden="true">
              {data.bism.map((w, j) => (
                <span key={j}>{w.g}</span>
              ))}
            </div>
          )
        const text = r.words.map((w) => w.t).filter(Boolean).join(' ')
        return (
          <div key={i} data-row={i} className={`qf-row qf-line${short.includes(i) ? ' qf-centre' : ''}`} style={fam(n)}>
            <span style={SPOKEN}>{text}</span>
            {r.words.map(word)}
          </div>
        )
      })}
    </div>
  )
})
