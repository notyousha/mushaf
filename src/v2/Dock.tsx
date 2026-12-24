import type { ReactNode } from 'react'
import { Glass } from './glass'
import { Lens, LensOn } from './Lens'

/**
 * The glass tab bar. The lens is the one every switch has (Lens.tsx): it lifts off the open tab, bends the icons it
 * passes and settles; it can be dragged along the bar, and letting go opens the tab beneath it.
 */

/** `face` stands in the place of the icon and its word. */
export type DockTab = { label: string; href: string; d: string; face?: ReactNode }

/** Tabs navigate by href; pass onPick to handle the choice yourself (the lab's demo dock does). */
export function Dock({ tabs, active, onPick, className = 'sh-dock' }: { tabs: DockTab[]; active: number; onPick?: (i: number) => void; className?: string }) {
  return (
    <Glass
      radius={999}
      className={className}
      data-glass-host=""
      data-glass-calm=""
      role="tablist"
      aria-label="Sections"
      // A finger holding the glass open is not asking for the link's menu; a right click still is.
      onContextMenu={(e: React.MouseEvent) => (e.nativeEvent as PointerEvent).pointerType === 'touch' && e.preventDefault()}
      style={{ ['--tabs' as string]: tabs.length }}
    >
      <Lens value={active} />
      {tabs.map((t, k) => (
        <a key={t.label} role="tab" aria-label={t.face ? t.label : undefined} aria-selected={k === active} className={`dock-tab${k === active ? ' on' : ''}`} href={t.href} draggable={false} onClick={onPick ? (e) => (e.preventDefault(), onPick(k)) : undefined}>
          {k === active && <LensOn />}
          {t.face ?? (
            <>
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={t.d} />
              </svg>
              <span>{t.label}</span>
            </>
          )}
        </a>
      ))}
    </Glass>
  )
}
