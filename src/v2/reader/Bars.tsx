import { dragX } from '../spring'
import type { Phase } from './Ruler'
import { useEffect, useRef, useState, type ReactNode, type MutableRefObject } from 'react'
import { Glass } from '../glass'
import { t } from '../words'

/** Glass that takes the paper's side, light or dark, not the app's: every bar and button of the reader is made of it. */
export const RdGlass = ({ round, className = '', children, ...rest }: { round?: boolean; className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) => (
  <Glass radius={999} className={`rd-g${round ? ' rd-round' : ''} ${className}`} {...rest}>
    {children}
  </Glass>
)

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
export const Icon = {
  palette: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.300 0 1.900-.9 1.500-2-.5-1.500.4-2.700 2-2.700h1.800a3.200 3.200 0 0 0 3.200-3.300C20.500 7.300 16.700 3.500 12 3.500zM7.700 12.200h.01M9.700 8.200h.01M14.300 8.200h.01" />
    </svg>
  ),
  ain: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <path d="M15.500 5.200c-3-1.800-6.700-.6-6.700 2.100 0 2.200 2.300 3 5.200 2.600-4.300.6-7 2.700-7 5.400 0 3.700 5 5.400 10 3.400" />
    </svg>
  ),
  phone: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <rect x="7" y="3" width="10" height="18" rx="2.500" />
      <path d="M11 18h2" />
    </svg>
  ),
  gap: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <path d="M12 4v16M8.500 7.500 12 4l3.500 3.500M8.500 16.500 12 20l3.500-3.500" />
    </svg>
  ),
  marks: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <path d="M3.500 6.500 5.300 8.300 8.700 4.700M12.500 6.500H20.500M4 13h16.500M4 19h11" />
    </svg>
  ),
  book: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <path d="M6.500 3.500H19v13.500H6.500A1.900 1.900 0 0 0 4.600 19 1.900 1.900 0 0 0 6.500 20.700H19M4.600 19V5.400a1.900 1.900 0 0 1 1.900-1.900M9 8h6.300" />
    </svg>
  ),
  mind: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <circle cx="6.500" cy="13" r="3.700" />
      <circle cx="17.500" cy="13" r="3.700" />
      <path d="M10.200 12.200c1.100-.9 2.500-.9 3.600 0" />
    </svg>
  ),
  score: (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <circle cx="12" cy="9" r="5.300" />
      <path d="M8.600 13.300 7.300 20.500 12 18l4.700 2.500-1.300-7.200" />
    </svg>
  ),
  home: (
    <svg width="27" height="27" viewBox="0 0 24 24" {...line}>
      <path d="M2.800 11.800 12 4l9.200 7.800M16.800 7.600V4.600h2.200v5" />
      <path d="M5.200 10.600v8.200a1.500 1.500 0 0 0 1.500 1.500h10.600a1.500 1.500 0 0 0 1.500-1.500v-8.200" />
      <path d="M10 20v-4.600a.8.8 0 0 1 .8-.8h2.400a.8.8 0 0 1 .8.8V20z" fill="currentColor" />
    </svg>
  ),
  page: (
    <svg width="26" height="26" viewBox="0 0 24 24" {...line}>
      <path d="M12 6.4C10 4.9 7 4.4 3.4 4.8v13.4c3.6-.4 6.6.1 8.6 1.6 2-1.5 5-2 8.6-1.6V4.8C17 4.4 14 4.9 12 6.4z" />
      <path d="M12 6.400v13.4" />
    </svg>
  ),
  translation: (
    <svg width="31" height="31" viewBox="0 0 24 24" {...line}>
      <path d="M8.300 14.200 5.600 16.500v-2.300H4.200a2 2 0 0 1-2-2V5.600a2 2 0 0 1 2-2h7.400a2 2 0 0 1 2 2v.8" strokeWidth={1.6} />
      <path d="M5.400 11.400 7.700 6l2.100 4.600M6.300 9.500h2.900" strokeWidth={1.5} />
      <path d="M12 8.600h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1.200v2.600l-2.900-2.600H12a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z" fill="currentColor" stroke="none" />
      <path d="M13 12h6M16 10.600V12M18 12c-.5 2.200-2.300 3.900-4.700 4.700M14.200 12c.6 2.200 2.200 3.900 4.500 4.700" stroke="var(--paper)" strokeWidth={1.300} />
    </svg>
  ),
  words: (
    <svg width="27" height="27" viewBox="0 0 24 24" {...line}>
      <path d="M3.500 5.500h11M18 5.500h2.500M3.500 10h4M11 10h4M18.500 10h2M3.500 14.500h8M15 14.500h5.500M3.500 19h9" />
    </svg>
  ),
  eye: (
    <svg width="25" height="25" viewBox="0 0 24 24" {...line}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  sliders: (
    <svg width="27" height="27" viewBox="0 0 24 24" {...line}>
      <path d="M3 6h10.200M18.300 6H21M3 12h3.200M11.300 12H21M3 18h10.200M18.300 18H21" />
      <rect x="13.200" y="4.200" width="5.100" height="3.600" rx="1.800" />
      <rect x="6.200" y="10.200" width="5.100" height="3.600" rx="1.800" />
      <rect x="13.200" y="16.200" width="5.100" height="3.600" rx="1.800" />
    </svg>
  ),
  mic: (
    <svg width="21" height="21" viewBox="0 0 24 24" {...line} strokeWidth={2.1}>
      <rect x="8.8" y="3" width="6.4" height="11.5" rx="3.2" fill="currentColor" />
      <path d="M5.5 11.500a6.5 6.5 0 0 0 13 0M12 18v3" />
    </svg>
  ),
  close: (
    <svg width="19" height="19" viewBox="0 0 24 24" {...line} strokeWidth={2.3}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  ),
  back: (
    <svg className="chev-back" width="21" height="21" viewBox="0 0 24 24" {...line} strokeWidth={2.2}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </svg>
  ),
  on: (
    <svg width="17" height="17" viewBox="0 0 24 24" {...line} strokeWidth={2.3}>
      <path d="M9.5 5.5 16 12l-6.5 6.5" />
    </svg>
  ),
  list: (
    <svg width="22" height="22" viewBox="0 0 24 24" {...line}>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    </svg>
  ),
  surahs: (
    <svg width="22" height="22" viewBox="0 0 24 24" {...line}>
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </svg>
  ),
  mark: (on: boolean) => (
    <svg width="21" height="21" viewBox="0 0 24 24" {...line} fill={on ? 'currentColor' : 'none'}>
      <path d="M6.5 4h11v16l-5.5-4-5.5 4z" />
    </svg>
  ),
}

/** A number whose figures roll up as it grows and back down as it falls. The bar's button says it aloud. */
function Rolling({ n }: { n: string }) {
  const all = [...n]
  // Pages turned fast: the figures keep up instead of rolling through each other.
  const last = useRef({ n, at: 0, quick: false })
  if (last.current.n !== n) last.current = { n, at: performance.now(), quick: performance.now() - last.current.at < 700 }
  return (
    <i className={`roll${last.current.quick ? ' quick' : ''}`} aria-hidden="true">
      {all.map((c, i) =>
        // Counted from the end, so the units stay the units when a figure is gained or lost.
        /\d/.test(c) ? <span key={all.length - i} data-n={c} style={{ ['--n' as string]: c }} /> : <b key={all.length - i}>{c}</b>,
      )}
    </i>
  )
}

export type Where = { name: string; ar?: string; sub: ReactNode; n: ReactNode }

/** The one bar above the page: where the reader is. `aim` names the page a turn is on its way to, before the screen itself is drawn anew. A tap opens the picker of surahs, juz and pages. */
export function TopPill({ aim, open, still, warn, onClick, onSlide, ...here }: Where & { aim?: MutableRefObject<((to: Where) => void) | null>; open: boolean; still: boolean; warn?: boolean; onClick: () => void; onSlide: (dx: number, phase: Phase) => void }) {
  const [to, setTo] = useState<Where | null>(null)
  if (to && to.n === here.n) setTo(null)
  useEffect(() => {
    if (aim) aim.current = setTo
  }, [aim])
  // The page did not come after all (a slow line, two fingers): the bar says again where the reader is.
  useEffect(() => {
    if (!to) return
    const id = setTimeout(() => setTo(null), 1800)
    return () => clearTimeout(id)
  }, [to])
  // Pressed and slid, it opens the picker and moves along its ruler at once; let go, the page is there.
  const button = useRef<HTMLButtonElement>(null)
  const slide = useRef(onSlide)
  slide.current = onSlide
  useEffect(() => {
    const el = button.current!
    const off = dragX(el, { start: (p) => slide.current(p.dx, 'down'), move: (p) => slide.current(p.dx, 'move'), end: (p) => slide.current(p.dx, 'up') })
    // The same from the iPhone's own glass (src/native/glass.ts).
    const told = (e: Event) => {
      const { dx, phase } = (e as CustomEvent<{ dx: number; phase: Phase }>).detail
      slide.current(dx, phase)
    }
    el.addEventListener('rd-slide', told)
    return () => {
      off()
      el.removeEventListener('rd-slide', told)
    }
  }, [])
  const { name, ar, sub, n } = to ?? here
  return (
    <header className="rd-top">
      <RdGlass className="rd-pill">
        <button ref={button} className="rd-where" onClick={onClick} aria-expanded={open} aria-label={t('{name}, page {n}. Go to another surah, juz or page', { name, n: String(n) })}>
          <span>
            <b>
              <span key={ar ?? name} className="rd-new" {...(ar && { lang: 'ar', dir: 'rtl' })}>
                {ar ?? name}
              </span>
              {!still && (
                <svg className={open ? 'up' : ''} width="15" height="15" viewBox="0 0 24 24" {...line} strokeWidth={2.6}>
                  <path d="M5.5 9 12 15.5 18.5 9" />
                </svg>
              )}
            </b>
            <small className={warn ? 'has' : undefined} role="status">
              <span key={typeof sub === 'string' && !sub.includes('%') ? sub : ''} className="rd-new">
                {sub}
              </span>
            </small>
          </span>
          <Rolling n={String(n)} />
        </button>
      </RdGlass>
    </header>
  )
}
