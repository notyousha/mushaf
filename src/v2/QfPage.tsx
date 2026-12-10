import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  onFail: () => void
}

/**
 * One printed page, whole on the screen: fifteen lines spread over the height available, the type sized
 * so the longest line fills the width, every line justified as printed. Never scrolls.
 */
export const QfPage = memo(function QfPage({ ed, n, tajweed, tone, ink, bg, current = null, ayahNow = null, onFail }: Props) {
  const [data, setData] = useState<{ page: Page; bism: QfWord[] } | null>(null)
  const [fs, setFs] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const widest = useRef(0)
  // Lines well short of the widest (a surah's last line, the opening pages) sit centred, as printed.
  const [short, setShort] = useState<number[]>([])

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

  const fam = (p: number) => ({
    fontFamily: `'${familyOf(ed, p)}'`,
    fontPalette: ed === 'v4' ? paletteOf(p, tajweed, tone, ink, bg) : undefined,
  })
  const word = (w: QfWord, i: number) => (
    <span
      key={i}
      data-k={w.k}
      data-t={w.t || undefined}
      aria-hidden="true"
      className={w.k && w.k === current ? 'qf-now' : w.k && ayahNow && w.k.startsWith(`${ayahNow}:`) ? 'qf-ayah' : undefined}
    >
      {w.g}
    </span>
  )

  if (!data) return <div className="qf qf-loading" ref={box} aria-label="Loading the page" role="status" />
  const rows = data.page.rows
  return (
    <div
      ref={box}
      className={`qf qf-${ed}${fs ? '' : ' qf-measure'}${rows.length < 15 ? ' qf-short' : ''}`}
      style={{ fontSize: fs || 100, color: ink }}
      dir="rtl"
      lang="ar"
    >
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
