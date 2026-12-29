import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { haptic } from '../native/shell'

/**
 * The tab bar of the owner's prototype: a plain bar, solid icons, and a name and a glow for the open tab only.
 * The iPhone app has Apple's own bar in its place (ios/), with these same icons.
 */

export type Tab = { id: keyof typeof ICON; label: string; href: string }

const ICON: Record<'home' | 'mushaf' | 'listen' | 'recite' | 'me', ReactNode> = {
  home: <path d="M4 10.500 12 4l8 6.500V19a1.500 1.500 0 0 1-1.500 1.500h-4V15h-5v5.500h-4A1.500 1.500 0 0 1 4 19z" fill="currentColor" />,
  mushaf: <path d="M12 6.500C10 4.700 6.500 4.300 3 5v13.500c3.500-.7 7-.3 9 1.500 2-1.800 5.500-2.200 9-1.500V5c-3.500-.7-7-.3-9 1.500zM12 6.500V20" />,
  listen: (
    <>
      <path d="M4 17.500V12a8 8 0 0 1 16 0v5.500" />
      <path d="M4.200 14.500h2.300v5.500h-.8a1.500 1.500 0 0 1-1.500-1.500zM19.800 14.500h-2.300v5.500h.8a1.500 1.500 0 0 0 1.500-1.500z" fill="currentColor" />
    </>
  ),
  recite: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6" />
    </>
  ),
  me: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="9.700" r="2.600" fill="currentColor" />
      <path d="M6.500 18.500c1-2.700 3-4 5.500-4s4.500 1.300 5.500 4" fill="currentColor" />
    </>
  ),
}

export const TabIcon = ({ id }: { id: Tab['id'] }) => (
  <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICON[id]}
  </svg>
)

const tabAt = (e: Element | null) => e?.closest<HTMLAnchorElement>('.sh-dock .dock-tab') ?? null

export function TabBar({ tabs, active, away }: { tabs: Tab[]; active: number; away: boolean }) {
  // A finger that slides along the bar opens the tab it leaves from.
  const slid = (e: PointerEvent) => {
    const to = tabAt(document.elementFromPoint(e.clientX, e.clientY))
    if (e.pointerType !== 'touch' || !to || to === tabAt(e.target as Element)) return
    haptic('selection')
    location.hash = to.hash
  }
  return (
    <nav
      className={`sh-dock tb${away ? ' away' : ''}`}
      role="tablist"
      aria-label="Sections"
      onPointerUp={slid}
      // A finger held on the bar is not asking for the link's menu; a right click still is.
      onContextMenu={(e: MouseEvent) => (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch' && e.preventDefault()}
    >
      {tabs.map((t, k) => (
        <a key={t.id} role="tab" aria-selected={k === active} className={`dock-tab${k === active ? ' on' : ''}`} href={t.href} draggable={false}>
          <TabIcon id={t.id} />
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  )
}
