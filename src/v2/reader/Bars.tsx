import type { ReactNode } from 'react'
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
    <svg width="25" height="25" viewBox="0 0 24 24" {...line}>
      <path d="M4 10.6 12 4l8 6.6V19a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 19z" />
      <path d="M9.6 20v-5.4h4.8V20" />
    </svg>
  ),
  page: (
    <svg width="26" height="26" viewBox="0 0 24 24" {...line}>
      <path d="M12 6.4C10 4.9 7 4.4 3.4 4.8v13.4c3.6-.4 6.6.1 8.6 1.6 2-1.5 5-2 8.6-1.6V4.8C17 4.4 14 4.9 12 6.4z" />
      <path d="M12 6.400v13.4" />
    </svg>
  ),
  translation: (
    <svg width="26" height="26" viewBox="0 0 24 24" {...line}>
      <path d="M20 5H9M20 9.500H5" />
      <path d="M4 14.500h11M4 19h7" opacity="0.6" />
    </svg>
  ),
  words: (
    <svg width="26" height="26" viewBox="0 0 24 24" {...line}>
      <rect x="3.5" y="4.5" width="7.2" height="8.4" rx="1.8" />
      <rect x="13.3" y="4.5" width="7.2" height="8.4" rx="1.8" />
      <path d="M4.8 17.500h4.600M14.6 17.500h4.6" opacity="0.6" />
    </svg>
  ),
  eye: (
    <svg width="25" height="25" viewBox="0 0 24 24" {...line}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  sliders: (
    <svg width="25" height="25" viewBox="0 0 24 24" {...line}>
      <path d="M4 8h8M18 8h2M4 16h2M12 16h8" />
      <circle cx="15" cy="8" r="2.6" />
      <circle cx="9" cy="16" r="2.6" />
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
    <svg width="21" height="21" viewBox="0 0 24 24" {...line} strokeWidth={2.2}>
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
  mark: (on: boolean) => (
    <svg width="21" height="21" viewBox="0 0 24 24" {...line} fill={on ? 'currentColor' : 'none'}>
      <path d="M6.5 4h11v16l-5.5-4-5.5 4z" />
    </svg>
  ),
}

/** The one bar above the page: where the reader is. A tap opens the picker of surahs, juz and pages. */
export function TopPill({ name, sub, n, open, still, warn, onClick }: { name: string; sub: ReactNode; n: ReactNode; open: boolean; still: boolean; warn?: boolean; onClick: () => void }) {
  return (
    <header className="rd-top">
      <RdGlass className="rd-pill">
        <button className="rd-where" onClick={onClick} aria-expanded={open} aria-label={t('{name}, page {n}. Go to another surah, juz or page', { name, n: String(n) })}>
          <span>
            <b>
              {name}
              {!still && (
                <svg className={open ? 'up' : ''} width="15" height="15" viewBox="0 0 24 24" {...line} strokeWidth={2.6}>
                  <path d="M5.5 9 12 15.5 18.5 9" />
                </svg>
              )}
            </b>
            <small className={warn ? 'has' : undefined} role="status">
              {sub}
            </small>
          </span>
          <i>{n}</i>
        </button>
      </RdGlass>
    </header>
  )
}
