import { useId } from 'react'
import { toggleTheme, useTheme } from './theme'

/**
 * Moon by night, sun by day. On a change the moon's bite slides away and the rays turn in (0.6 s), or back.
 * The tap sweeps the whole app (theme.ts); the choice of Automatic lives in Settings.
 */
export function ThemeButton({ className = 'h-icon press' }: { className?: string }) {
  const theme = useTheme()
  const id = useId()
  const light = theme === 'light'
  return (
    <button className={`${className} th-btn${light ? ' th-day' : ''}`} onClick={toggleTheme} aria-label={light ? 'Switch to dark' : 'Switch to light'}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <mask id={`th${id}`}>
          <rect width="24" height="24" fill="#fff" />
          <circle className="th-bite" cx="17" cy="7.5" r="6.4" fill="#000" />
        </mask>
        <circle className="th-core" cx="12" cy="12" r="8" fill="currentColor" mask={`url(#th${id})`} />
        <g className="th-rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="2.2" x2="12" y2="4.4" transform={`rotate(${a} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  )
}
