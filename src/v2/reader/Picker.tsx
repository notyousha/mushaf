import { useDialogFocus } from '../dialogFocus'
import { warmPage } from '../qf'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { haptic } from '../../native/shell'
import { juz, juzOfPage, surahOfPage, surahPage } from '../../mushaf/divisions'
import { Lens, LensOn } from '../Lens'
import { thumbOf, useThumbs } from '../thumbs'
import { QfPage } from '../QfPage'
import { meta } from '../screens/common'
import { t } from '../words'
import { Icon, RdGlass } from './Bars'

type By = 'juz' | 'surah' | 'page'
type Stop = { page: number; label: string; note: string }
const none = () => {}

/** Every surah, juz or page as a row of the pages themselves: slide through them, tap one to open it. */
export function Picker({ page, ink, bg, dim, marked, closing, onMark, onList, onGo, onGone }: { page: number; ink: string; bg: string; dim: boolean; marked: boolean; closing: boolean; onMark: () => void; onList: () => void; onGo: (p: number) => void; onGone: () => void }) {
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
  const here = by === 'surah' ? surahOfPage(page) - 1 : by === 'juz' ? juzOfPage(page) - 1 : page - 1
  const [at, setAt] = useState(here)
  /** Where the row last came to rest: only there are pages drawn, never while it is moving. */
  const [rest, setRest] = useState(here)
  const resting = useRef(0)
  const row = useRef<HTMLDivElement>(null)
  const thumbs = useThumbs()
  const frame = useRef(0)
  /** The one last felt under the thumb. */
  const seen = useRef(here)
  /** The one in the middle. The row reads from the right, as the book does, so its scroll runs below nought. */
  const middle = () => {
    const el = row.current
    if (!el) return
    const to = Math.min(stops.length - 1, Math.max(0, Math.round(Math.abs(el.scrollLeft) / STEP)))
    if (to !== seen.current) haptic('selection')
    seen.current = to
    setAt(to)
  }
  useEffect(() => {
    setAt(here)
    setRest(here)
    seen.current = here
    const el = row.current
    if (el) el.scrollLeft = -here * STEP
  }, [by])
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      clearTimeout(resting.current)
    },
    [],
  )
  const latest = useRef(onGo)
  latest.current = onGo
  const go = useCallback((page: number) => latest.current(page), [])
  const box = useRef<HTMLDivElement | null>(null)
  useDialogFocus(box)
  const now = stops[Math.min(at, stops.length - 1)]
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
          <button onClick={onMark} aria-pressed={marked} aria-label={marked ? t('Remove bookmark') : t('Bookmark this page')}>
            {Icon.mark(marked)}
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
        onScroll={() => {
          cancelAnimationFrame(frame.current)
          frame.current = requestAnimationFrame(middle)
          clearTimeout(resting.current)
          resting.current = window.setTimeout(() => setRest(seen.current), 160)
        }}
      >
        {stops.map((x, i) => (
          <Leap key={`${by}-${i}`} x={x} on={i === at} here={i === here} drawn={thumbs ? Math.abs(i - at) <= 14 : Math.abs(i - rest) <= 3} thumbs={thumbs} go={go} ink={ink} bg={bg} dim={dim} />
        ))}
      </div>
      <RdGlass className="rd-by">
        <div data-glass-host="" role="tablist" aria-label={t('Go to')}>
          <Lens value={by} />
          {(['juz', 'surah', 'page'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={by === k} className={by === k ? 'on' : ''} onClick={() => setBy(k)}>
              {by === k && <LensOn />}
              {t(k === 'juz' ? 'Juz' : k === 'surah' ? 'Surah' : 'Page')}
            </button>
          ))}
        </div>
      </RdGlass>
    </div>
  )
}
/** One page and the gap after it, as drawn in reader/bars.css. */
const STEP = 106

/** One place in the row. Sliding past it changes only the two whose turn it is, not all hundred and fourteen. */
const Leap = memo(function Leap({ x, on, here, drawn, thumbs, go, ink, bg, dim }: { x: Stop; on: boolean; here: boolean; drawn: boolean; thumbs: boolean; go: (page: number) => void; ink: string; bg: string; dim: boolean }) {
  return (
    <button className={on ? 'on' : ''} onClick={() => go(x.page)} aria-label={`${x.label}, ${t('Page {n}', { n: x.page })}`} aria-current={here ? 'page' : undefined}>
      <span className="rd-leaf" aria-hidden="true">
        {drawn &&
          (thumbs ? (
            <i className="rd-thumb" style={{ backgroundColor: ink, WebkitMaskImage: `url(${thumbOf(x.page)})`, maskImage: `url(${thumbOf(x.page)})` }} />
          ) : (
            <Leaf n={x.page} wait={on ? 60 : 260} ink={ink} bg={bg} dim={dim} />
          ))}
      </span>
      <b dir="auto">{x.label}</b>
      <small dir="auto">{x.note}</small>
    </button>
  )
})

/** Until the pictures are there: a page drawn small, once the row has rested on it a moment: a flick through sixty does not fetch sixty. */
function Leaf({ n, wait, ink, bg, dim }: { n: number; wait: number; ink: string; bg: string; dim: boolean }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setReady(true), wait)
    return () => clearTimeout(id)
  }, [])
  return ready ? <QfPage ed="v4" n={n} tajweed={false} tone={dim ? 'dark' : 'light'} ink={ink} bg={bg} onFail={none} /> : null
}
