import { useDialogFocus } from '../dialogFocus'
import { warmPage } from '../qf'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject } from 'react'
import { flushSync } from 'react-dom'
import { haptic } from '../../native/shell'
import { juz, juzOfPage, surahOfPage, surahPage } from '../../mushaf/divisions'
import { Lens, LensOn } from '../Lens'
import { thumbOf, useThumbs } from '../thumbs'
import { QfPage } from '../QfPage'
import { meta } from '../screens/common'
import { t } from '../words'
import { Icon, RdGlass } from './Bars'
import { Ruler, type By, type Hand } from './Ruler'

type Stop = { page: number; label: string; note: string }
const none = () => {}
const indexOf = (by: By, page: number, surah: number) => (by === 'surah' ? surah : by === 'juz' ? juzOfPage(page) : page) - 1

/** Every surah, juz or page as a row of the pages themselves: slide through them, or along the ruler beneath, and tap one to open it. */
export function Picker({ page, ink, bg, dim, marked, closing, hand, onMark, onList, onGo, onGone }: { page: number; ink: string; bg: string; dim: boolean; marked: number[]; closing: boolean; hand: MutableRefObject<Hand>; onMark: (page: number) => void; onList: () => void; onGo: (p: number) => void; onGone: () => void }) {
  const [by, setBy] = useState<By>('surah')
  const stops = useMemo<Stop[]>(
    () =>
      by === 'surah'
        ? Array.from({ length: 114 }, (_, i) => ({ page: surahPage(i + 1), label: meta(i + 1).nameEn, note: String(i + 1) }))
        : by === 'juz'
          ? juz.map((j) => ({ page: j.page, label: t('Juz {n}', { n: j.n }), note: meta(Number(j.start.split(':')[0])).nameEn }))
          : Array.from({ length: 604 }, (_, i) => ({ page: i + 1, label: String(i + 1), note: '' })),
    [by],
  )
  const here = indexOf(by, page, surahOfPage(page))
  const [at, setAt] = useState(here)
  /** Where the row last came to rest: only there are pages drawn, never while it is moving. */
  const [rest, setRest] = useState(here)
  const resting = useRef(0)
  const row = useRef<HTMLDivElement>(null)
  const thumbs = useThumbs()
  const frame = useRef(0)
  /** The one last felt under the thumb. */
  const seen = useRef(here)
  /** Where the row stands, between two of them as it moves: the ruler is drawn from it. */
  const pos = useRef(here)
  const wake = useRef<() => void>(none)
  /** One page and the gap after it, as bars.css has them for this screen. */
  const step = () => {
    const all = row.current?.children
    return all && all.length > 1 ? Math.abs((all[0] as HTMLElement).offsetLeft - (all[1] as HTMLElement).offsetLeft) || 1 : 1
  }
  /** The one in the middle. The row reads from the right, as the book does, so its scroll runs below nought. */
  const middle = () => {
    const el = row.current
    if (!el) return
    pos.current = Math.min(stops.length - 1, Math.max(0, Math.abs(el.scrollLeft) / step()))
    wake.current()
    const to = Math.round(pos.current)
    if (to !== seen.current) haptic('selection')
    seen.current = to
    setAt(to)
  }
  const stand = (i: number) => {
    if (row.current) row.current.scrollLeft = -i * step()
  }
  /** From surahs to pages and back it stays at the place looked at; of two surahs on one page, at the one that was chosen. */
  const last = useRef(surahOfPage(page))
  const turnTo = (k: By) => {
    const p = stops[seen.current].page
    if (by === 'surah') last.current = seen.current + 1
    else if (surahPage(last.current) !== p) last.current = surahOfPage(p)
    const i = indexOf(k, p, last.current)
    seen.current = pos.current = i
    setAt(i)
    setRest(i)
    setBy(k)
  }
  useLayoutEffect(() => stand(seen.current), [by])
  useEffect(() => {
    const again = () => stand(seen.current)
    addEventListener('resize', again)
    return () => {
      removeEventListener('resize', again)
      cancelAnimationFrame(frame.current)
      clearTimeout(resting.current)
    }
  }, [])
  const latest = useRef(onGo)
  latest.current = onGo
  const go = useCallback((page: number) => latest.current(page), [])
  const box = useRef<HTMLDivElement | null>(null)
  useDialogFocus(box)
  const now = stops[Math.min(at, stops.length - 1)]
  // Only those near the middle are built: all 604 pages at once held the switch to them up. The room of the rest is kept either side.
  const lo = Math.max(0, (Math.floor(at / 16) - 2) * 16)
  const shown = stops.slice(lo, lo + 80).map((x, k) => ({ x, i: lo + k }))
  const isMarked = marked.includes(now.page)
  const dots = useMemo(() => marked.map((p) => indexOf(by, p, surahOfPage(p))), [by, marked.join()])
  // The page the row rests on is fetched while it is looked at, so choosing it turns to it at once.
  useEffect(() => {
    const id = setTimeout(() => warmPage(now.page), 180)
    return () => clearTimeout(id)
  }, [now.page])
  return (
    <div ref={box} className={`rd-pick${closing ? ' closing' : ''}`} role="dialog" aria-label={t('Go to')} onAnimationEnd={(e) => closing && e.target === e.currentTarget && onGone()} onKeyDown={(e) => e.key === 'Escape' && onGo(page)} onClick={(e) => e.target === e.currentTarget && onGo(page)}>
      <div className="rd-pick-head">
        <div>
          <h2>{by === 'surah' ? now.label : meta(surahOfPage(now.page)).nameEn}</h2>
          <p>
            {t('Juz {n}', { n: juzOfPage(now.page) })} · {now.page}
          </p>
        </div>
        <RdGlass round>
          <button onClick={() => onMark(now.page)} aria-pressed={isMarked} aria-label={isMarked ? t('Remove bookmark') : t('Bookmark this page')}>
            {Icon.mark(isMarked)}
          </button>
        </RdGlass>
        <RdGlass round>
          <button onClick={onList} aria-label={t('Search the list, or open a bookmark')}>
            {Icon.list}
          </button>
        </RdGlass>
      </div>
      <div
        className="rd-row-pages"
        dir="rtl"
        ref={row}
        style={{ '--before': lo, '--after': stops.length - lo - shown.length } as CSSProperties}
        onScroll={() => {
          cancelAnimationFrame(frame.current)
          frame.current = requestAnimationFrame(middle)
          clearTimeout(resting.current)
          resting.current = window.setTimeout(() => setRest(seen.current), 160)
        }}
      >
        {shown.map(({ x, i }) => (
          <Leap key={`${by}-${i}`} x={x} on={i === at} here={i === here} sharp={i === at && i === rest} drawn={thumbs ? Math.abs(i - at) <= 14 : Math.abs(i - rest) <= 3} thumbs={thumbs} go={go} ink={ink} bg={bg} dim={dim} />
        ))}
      </div>
      <Ruler
        by={by}
        pos={pos}
        here={here}
        marks={dots}
        value={now.label}
        hand={hand}
        wake={wake}
        onMove={(i) => {
          // Snapping would pull it back from between two pages.
          if (row.current) row.current.style.scrollSnapType = 'none'
          stand(i)
          // Built before it may snap again: with nothing there it would snap back to where it was.
          flushSync(middle)
        }}
        onRest={() => {
          if (row.current) row.current.style.scrollSnapType = ''
        }}
        onGo={(i) => onGo(stops[i].page)}
      />
      <RdGlass className="rd-by">
        <div data-glass-host="" role="tablist" aria-label={t('Go to')}>
          <Lens value={by} />
          {(['juz', 'surah', 'page'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={by === k} className={by === k ? 'on' : ''} onClick={() => turnTo(k)}>
              {by === k && <LensOn />}
              {t(k === 'juz' ? 'Juz' : k === 'surah' ? 'Surah' : 'Page')}
            </button>
          ))}
        </div>
      </RdGlass>
      <button className="rd-open" onClick={() => onGo(now.page)}>
        {t('Open page {n}', { n: now.page })}
      </button>
    </div>
  )
}

/** One place in the row. Sliding past it changes only the two whose turn it is, not all hundred and fourteen. */
const Leap = memo(function Leap({ x, on, here, sharp, drawn, thumbs, go, ink, bg, dim }: { x: Stop; on: boolean; here: boolean; sharp: boolean; drawn: boolean; thumbs: boolean; go: (page: number) => void; ink: string; bg: string; dim: boolean }) {
  return (
    <button className={on ? 'on' : ''} onClick={() => go(x.page)} aria-label={`${x.label}, ${t('Page {n}', { n: x.page })}`} aria-current={here ? 'page' : undefined}>
      <span className="rd-leaf" aria-hidden="true">
        {drawn && thumbs && <i className="rd-thumb" style={{ backgroundColor: ink, WebkitMaskImage: `url(${thumbOf(x.page)})`, maskImage: `url(${thumbOf(x.page)})` }} />}
        {/* Where the row rests the page itself takes the place of its small picture, as sharp as in the book. */}
        {(sharp || (drawn && !thumbs)) && <Leaf n={x.page} wait={on ? 60 : 260} ink={ink} bg={bg} dim={dim} />}
      </span>
      <b dir="auto">{x.label}</b>
      <small dir="auto">{x.note}</small>
    </button>
  )
})

/** A page drawn small, once the row has rested on it a moment: a flick through sixty does not fetch sixty. */
function Leaf({ n, wait, ink, bg, dim }: { n: number; wait: number; ink: string; bg: string; dim: boolean }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setReady(true), wait)
    return () => clearTimeout(id)
  }, [])
  return ready ? <QfPage ed="v4" n={n} tajweed={false} tone={dim ? 'dark' : 'light'} ink={ink} bg={bg} onFail={none} /> : null
}
