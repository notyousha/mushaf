import { useEffect, useRef } from 'react'
import { haptic } from '../native/shell'
import { calm, clamp, dragX, frames, spring, throwTo } from './spring'

/**
 * The tab bar: flat, with one raised piece of glass that carries the open tab. It springs to a tab that is tapped and can be
 * dragged along the bar, each tab felt as it passes; letting go opens the one beneath it. In the iPhone app Apple's own tab
 * bar stands in its place.
 */
export type DockTab = { label: string; href: string; d: string }

/** Tabs navigate by href; pass onPick to handle the choice yourself (the lab's demo dock does). */
export function Dock({ tabs, active, onPick, className = 'sh-dock' }: { tabs: DockTab[]; active: number; onPick?: (i: number) => void; className?: string }) {
  const bar = useRef<HTMLElement>(null)
  const gem = useRef<HTMLElement>(null)
  const send = useRef<(i: number) => void>(() => {})
  useEffect(() => {
    const el = bar.current!
    const g = gem.current!
    const all = [...el.querySelectorAll<HTMLElement>('.dock-tab')]
    const x = spring(active, calm() ? 0.001 : 0.36, 0.8)
    let from = 0
    let felt = active
    /** The bar runs down the side on a wide screen, and the other way round in Arabic: the tabs themselves say where. */
    const mid = (i: number) => [all[i].offsetLeft + all[i].offsetWidth / 2, all[i].offsetTop + all[i].offsetHeight / 2]
    const draw = () => {
      if (!el.offsetWidth) return
      const at = clamp(x.x, 0, all.length - 1)
      const i = Math.min(all.length - 2, Math.floor(at))
      const [a, b] = [mid(i), mid(i + 1)]
      const squeeze = clamp(Math.abs(x.v) * 0.012, 0, 0.14)
      g.style.transform = `translate(${a[0] + (b[0] - a[0]) * (at - i) - 47}px, ${a[1] + (b[1] - a[1]) * (at - i) - 43}px) scale(${1 + squeeze}, ${1 - squeeze * 0.7})`
      all.forEach((t, k) => t.style.setProperty('--near', clamp(1 - Math.abs(k - x.x) * 1.5, 0, 1).toFixed(3)))
    }
    const loop = frames((dt) => {
      x.step(dt)
      draw()
      return !x.rests()
    })
    send.current = (i) => {
      felt = i
      x.to = i
      loop.wake()
    }
    const way = () => Math.sign(mid(1)[0] - mid(0)[0])
    const step = () => Math.abs(mid(1)[0] - mid(0)[0])
    const off = dragX(el, {
      start: () => {
        from = x.x
        loop.stop()
      },
      move: (p) => {
        if (!way()) return
        x.set(clamp(from + (way() * p.dx) / step(), -0.08, all.length - 0.92))
        const now = Math.round(x.x)
        if (now !== felt) haptic('selection')
        felt = now
        draw()
      },
      end: (p) => {
        if (!way()) return loop.wake()
        const i = clamp(Math.round(x.x + (way() * throwTo(p.vx) * 0.15) / step()), 0, all.length - 1)
        x.v = (way() * p.vx) / step()
        send.current(i)
        all[i].click()
      },
    })
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : null
    seen?.observe(el)
    draw()
    return () => {
      off()
      seen?.disconnect()
      loop.stop()
    }
  }, [tabs.length])
  useEffect(() => send.current(active), [active])

  return (
    <nav
      ref={bar}
      className={className}
      role="tablist"
      aria-label="Sections"
      // A finger held on a tab is not asking for the link's menu; a right click still is.
      onContextMenu={(e) => (e.nativeEvent as PointerEvent).pointerType === 'touch' && e.preventDefault()}
      style={{ ['--tabs' as string]: tabs.length }}
    >
      <i className="dock-gem" ref={gem} aria-hidden="true" />
      {tabs.map((t, k) => (
        <a key={t.label} role="tab" aria-selected={k === active} className={`dock-tab${k === active ? ' on' : ''}`} href={t.href} draggable={false} onClick={onPick ? (e) => (e.preventDefault(), onPick(k)) : undefined}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={t.d} />
          </svg>
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  )
}
