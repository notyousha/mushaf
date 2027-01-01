import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { hizbOfPage, juzOfPage } from '../mushaf/divisions'
import type { Layout } from '../mushaf/data'
import { loadTranslation, translationById, type TranslationText } from '../mushaf/translations'
import { bringTo, heardBy, movedAt } from './Cursor'
import { stay } from './stay'
import { indoAsked, indoOf, indoPage, scriptNow } from './qf'
import { Verses, versesOf, type Tint } from './Verses'
import { t } from './words'

const LAST = 604
const clamp = (n: number) => Math.min(LAST, Math.max(1, n))

/**
 * The Quran and its meaning, one long page: each ayah in large type with its translation beneath, and the printed page's
 * number where each page ends. Pages join above and below as the reader nears them.
 * Without a meaning it is the ayahs alone, as the zoomed page. Far pages leave their height behind and nothing else.
 * shortcut: pages of words (`draw`) all stay, since theirs arrive late and would jump; give them this too if a phone slows.
 */
export const TranslationView = memo(function TranslationView({
  layout,
  page,
  jump,
  bring = 0,
  size,
  meaning,
  current,
  ayahNow,
  onPage,
  onMenu,
  heading,
  draw,
  taj = null,
}: {
  layout: Layout
  /** The page to be at: follows the reader's own scrolling, or sends them somewhere. */
  page: number
  /** Changes when the reader asks for a page by name, even the one they are on. */
  jump: number
  /** Changes when the page is to go to the word being recited, wherever the reader has scrolled to. */
  bring?: number
  size: number
  meaning: string
  current: string | null
  ayahNow: string | null
  onPage: (page: number) => void
  onMenu: (s: number, a: number, low: boolean) => void
  heading: (surah: number) => ReactNode
  /** Draws a page itself (word by word), in place of ayahs with their translation. */
  draw?: (page: number, current: string | null, ayahNow: string | null) => ReactNode
  taj?: Tint | null
}) {
  const root = useRef<HTMLDivElement>(null)
  const [span, setSpan] = useState<[number, number]>([page, page])
  const ends = useRef(span)
  ends.current = span
  // The page the reader has scrolled to themselves, and whether the last move was theirs.
  const mine = useRef(0)
  const hand = useRef(false)
  const goTo = useRef<number | null>(page)
  // The height before pages joined above, so the ayah being read does not move.
  const before = useRef<number | null>(null)
  // How tall each page's ayahs were when last drawn: what stands in for them once they are far off.
  const tall = useRef(new Map<number, number>())
  const back = useRef(new Set<number>())
  const far = (p: number) => !draw && Math.abs(p - page) > 5 && !!tall.current.get(p)
  const box = () => root.current?.parentElement as HTMLElement
  /** Where a page's top belongs: below the glass bar the text runs under. */
  const topOf = (b: HTMLElement) => b.getBoundingClientRect().top + (parseFloat(getComputedStyle(b).paddingTop) || 0)
  const following = useRef<string | null>(null)
  following.current = current ?? (ayahNow ? `${ayahNow}:1` : null)

  const lastJump = useRef(jump)
  useEffect(() => {
    const asked = lastJump.current !== jump
    lastJump.current = jump
    if (!asked && (page === mine.current || goTo.current === page)) return
    hand.current = false
    mine.current = page
    // The recitation moved on to a page already here: Verses brings its word into view, without a jump.
    if (!asked && following.current && page >= span[0] && page <= span[1]) return
    goTo.current = page
    setSpan([clamp(page - 1), clamp(page + 1)])
  }, [page, jump])
  useLayoutEffect(() => {
    const b = box()
    // A page drawn again may have another height than it left behind (the type size changed since).
    let grew = 0
    if (!draw)
      root.current?.querySelectorAll<HTMLElement>('[data-page]').forEach((el) => {
        const p = Number(el.dataset.page)
        const h = el.lastElementChild!.getBoundingClientRect().top - el.getBoundingClientRect().top
        if (el.dataset.far === undefined && back.current.delete(p) && p < page) grew += h - (tall.current.get(p) ?? h)
        if (el.dataset.far !== undefined) back.current.add(p)
        else tall.current.set(p, h)
      })
    if (goTo.current !== null) {
      const el = root.current?.querySelector<HTMLElement>(`[data-page="${goTo.current}"]`)
      if (!el) return
      b.scrollTop += el.getBoundingClientRect().top - topOf(b)
      mine.current = goTo.current
      goTo.current = null
    } else if (before.current !== null) b.scrollTop += b.scrollHeight - before.current
    else if (grew) b.scrollTop += grew
    before.current = null
  })

  useEffect(() => {
    if (!bring) return
    hand.current = false
    const b = box()
    movedAt.delete(b)
    const word = following.current && root.current?.querySelector<HTMLElement>(`[data-k="${following.current}"]`)
    // On a page not drawn here, the page itself changes, and its words bring themselves into view.
    if (word) bringTo(b, word.getBoundingClientRect().top - b.getBoundingClientRect().top - b.clientHeight * 0.32)
  }, [bring])

  // Another view of the page: it opens at the ayah being recited, wherever the reader had scrolled to in the last one.
  // It opens with its own page alone, so it is there at once; the pages below and above join when that one is on the screen.
  useEffect(() => {
    const ids = [
      setTimeout(() => startTransition(() => setSpan(([x, y]) => [x, clamp(Math.max(y, page + 1))])), 260),
      setTimeout(
        () =>
          setSpan(([x, y]) => {
            if (x < page || x === 1) return [x, y]
            before.current = box().scrollHeight
            return [clamp(x - 1), y]
          }),
        520,
      ),
    ]
    return () => ids.forEach(clearTimeout)
  }, [])
  const wordy = !!draw
  useLayoutEffect(() => {
    hand.current = false
  }, [wordy])

  // The translation, the words and the font arrive after the first paint and stretch what is above, and pages join above:
  // until the reader moves, hold the page, or the word being recited.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(() => {
      if (hand.current || !mine.current) return
      const b = box()
      // Come from another view: at the ayah the reader was on there (stay.ts).
      if (stay(b)) return
      const word = following.current && root.current?.querySelector<HTMLElement>(`[data-k="${following.current}"]`)
      if (word) {
        const [r, o] = [word.getBoundingClientRect(), b.getBoundingClientRect()]
        if (r.top < o.top + o.height * 0.18 || r.bottom > o.top + o.height * 0.7) b.scrollTop += r.top - o.top - o.height * 0.32
        return
      }
      const el = root.current?.querySelector<HTMLElement>(`[data-page="${mine.current}"]`)
      if (el) b.scrollTop += el.getBoundingClientRect().top - topOf(b)
    })
    o.observe(root.current!)
    return () => o.disconnect()
  }, [])

  const at = useRef(onPage)
  at.current = onPage
  useEffect(() => {
    const b = box()
    let raf = 0
    const touched = () => {
      hand.current = true
      movedAt.set(b, performance.now())
    }
    /** In IndoPak a page joins once its words are here: written anew after it had joined above, it would move the ayah being read. */
    const here = (...pages: number[]) => {
      const wait = !indoOf(scriptNow()) ? [] : pages.map(clamp).filter((p) => !indoAsked(p))
      if (wait.length) void Promise.all(wait.map(indoPage)).then(() => live && on())
      return !wait.length
    }
    let live = true
    const look = () => {
      raf = 0
      const top = b.getBoundingClientRect().top
      if (b.scrollHeight - b.scrollTop - b.clientHeight < 1800) {
        if (here(ends.current[1] + 1)) setSpan(([x, y]) => (y < LAST ? [x, y + 1] : [x, y]))
      } else if (b.scrollTop < 700 && here(ends.current[0] - 1, ends.current[0] - 2))
        setSpan(([x, y]) => {
          if (x === 1) return [x, y]
          before.current = b.scrollHeight
          return [clamp(x - 2), y]
        })
      if (!hand.current) return
      let p = 0
      root.current?.querySelectorAll<HTMLElement>('[data-page]').forEach((el) => {
        if (el.getBoundingClientRect().top - top < b.clientHeight * 0.35) p = Number(el.dataset.page)
      })
      if (p && p !== mine.current) {
        mine.current = p
        at.current(p)
      }
    }
    const on = () => (raf ||= requestAnimationFrame(look))
    b.addEventListener('scroll', on, { passive: true })
    const by = ['wheel', 'touchmove', 'keydown'] as const
    by.forEach((k) => b.addEventListener(k, touched, { passive: true }))
    return () => {
      live = false
      cancelAnimationFrame(raf)
      b.removeEventListener('scroll', on)
      by.forEach((k) => b.removeEventListener(k, touched))
    }
  }, [])

  const [text, setText] = useState<TranslationText | null>(null)
  const [missing, setMissing] = useState(false)
  const load = useCallback(() => {
    let live = true
    setMissing(false)
    if (!meaning) return
    void loadTranslation(meaning).then((x) => {
      if (!live) return
      setText(x)
      setMissing(!x)
    })
    return () => {
      live = false
    }
  }, [meaning])
  useEffect(load, [load])
  useEffect(() => {
    if (!missing) return
    addEventListener('online', load)
    return () => removeEventListener('online', load)
  }, [missing, load])

  const who = meaning ? translationById(meaning) : undefined
  // Only the page being recited hears about each word; the others hear once that it is behind or ahead of them.
  const heard = (p: number) => {
    const keys = layout.pages[p - 1].flatMap((l) => l.w.flatMap(([, k]) => k ?? []))
    return heardBy(keys[0], keys[keys.length - 1], current)
  }
  const pages = useMemo(() => Array.from({ length: span[1] - span[0] + 1 }, (_, i) => span[0] + i), [span])
  return (
    <div className="tv" ref={root} tabIndex={-1}>
      {missing && (
        <p className="tv-missing" role="alert">
          {t('This translation is not on the device yet. Connect once and it stays.')}{' '}
          <button className="press" onClick={load}>
            {t('Try again')}
          </button>
        </p>
      )}
      {pages.map((p) => (
        <div key={p} data-page={p} data-far={far(p) ? '' : undefined} className="tv-page">
          {far(p) ? <div style={{ height: tall.current.get(p) }} /> : draw ? draw(p, heard(p), ayahNow) : <PageAyahs
            layout={layout}
            page={p}
            size={size}
            meaning={meaning}
            text={text}
            current={heard(p)}
            ayahNow={ayahNow}
            onMenu={onMenu}
            heading={heading}
            by={who?.name}
            taj={taj}
          />}
          <p className="tv-foot">
            <b>{t('Page {n}', { n: p })}</b>
            <span>
              {t('Juz {n}', { n: juzOfPage(p) })} · {t('Hizb {n}', { n: hizbOfPage(p) })}
            </span>
          </p>
        </div>
      ))}
    </div>
  )
})

const PageAyahs = memo(
  function PageAyahs({ layout, page, current, ayahNow, ...rest }: { layout: Layout; page: number; size: number; meaning: string; text: TranslationText | null; current: string | null; ayahNow: string | null; onMenu: (s: number, a: number, low: boolean) => void; heading: (n: number) => ReactNode; taj?: Tint | null; by?: string }) {
    const ayahs = useMemo(() => versesOf(layout.pages[page - 1]), [layout, page])
    const here = (k: string | null) => (k && ayahs.some((x) => k === `${x.s}:${x.a}` || k.startsWith(`${x.s}:${x.a}:`)) ? k : null)
    return <Verses ayahs={ayahs} current={current} ayahNow={here(ayahNow)} {...rest} />
  },
)
