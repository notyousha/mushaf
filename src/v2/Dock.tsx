import { useEffect, useLayoutEffect, useRef } from 'react'
import { Glass } from './glass'
import { LENS, stepSpring } from './motion'

/**
 * The glass tab bar, moving the way iOS 26's does:
 *  - tapping a tab lifts the lens (it swells a little and turns clear) and
 *    springs it across with Apple's reposition spring, damping 1, response
 *    0.4 s, so it never passes the tab it is heading for;
 *  - while it travels it stretches only along the direction of travel, in
 *    proportion to its speed, and settles back to solid when it arrives;
 *  - the lens can be dragged along the bar; on release it carries the
 *    finger's speed to the tab nearest where the flick was heading.
 * Driven from requestAnimationFrame so it can be grabbed mid-flight.
 */

export type DockTab = { label: string; href: string; d: string }

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// Apple's momentum projection (Designing Fluid Interfaces sample code).
const project = (v: number, rate = 0.99) => ((v / 1000) * rate) / (1 - rate)

/** Tabs navigate by href; pass onPick to handle the choice yourself (the lab's demo dock does). */
export function Dock({ tabs, active, onPick, className = 'sh-dock' }: { tabs: DockTab[]; active: number; onPick?: (i: number) => void; className?: string }) {
  const bar = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const st = useRef({ x: 0, v: 0, target: 0, w: 0, lift: 0, held: false, raf: 0, ready: false, rtl: false, vertical: false })
  const drag = useRef<{ id: number; x0: number; lens0: number; moved: boolean; hist: { x: number; t: number }[] } | null>(null)
  const swallowClick = useRef(false)

  const paint = () => {
    const s = st.current
    const el = lens.current
    if (!el) return
    const speed = Math.min(Math.abs(s.v) / (s.w * 9 || 1), 1)
    const lift = Math.max(s.lift, speed)
    // Swell evenly, then stretch along the travel only: wider, a touch shorter.
    const sx = 1 + 0.1 * lift + 0.12 * speed
    const sy = 1 + 0.1 * lift - 0.06 * speed
    // The whole lens stays on the bar, swell included: no pull, throw or bounce takes the glass past the ends.
    const give = Math.max(0, (s.w * (sx - 1)) / 2 - 4)
    const x = Math.max(give, Math.min((tabs.length - 1) * s.w - give, s.x))
    // On iPhone Duo's side bar the lens travels down the bar: the stretch follows the travel there too.
    el.style.transform = s.vertical ? `translateY(${x}px) scale(${sy}, ${sx})` : `translateX(${x}px) scale(${sx}, ${sy})`
    el.style.setProperty('--lift', lift.toFixed(3))
  }

  const run = () => {
    const s = st.current
    if (s.raf) return
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30)
      last = now
      if (!s.held) {
        const n = stepSpring({ x: s.x, v: s.v }, s.target, LENS, dt)
        s.x = n.x
        s.v = n.v
        s.lift += (0 - s.lift) * Math.min(1, dt * 9)
      } else {
        s.lift += (1 - s.lift) * Math.min(1, dt * 18)
      }
      paint()
      const done = !s.held && Math.abs(s.x - s.target) < 0.3 && Math.abs(s.v) < 4 && s.lift < 0.01
      if (done) {
        s.x = s.target
        s.v = 0
        s.lift = 0
        paint()
        s.raf = 0
        return
      }
      s.raf = requestAnimationFrame(frame)
    }
    s.raf = requestAnimationFrame(frame)
  }

  const measure = () => {
    const b = bar.current
    if (!b) return
    // A bar taller than it is wide is the side bar (iPhone Duo, phones on their side): it stays on the
    // same side in right-to-left languages, aligned with the hardware (HIG, designing-for-iphone-duo).
    st.current.vertical = b.clientHeight > b.clientWidth
    st.current.w = ((st.current.vertical ? b.clientHeight : b.clientWidth) - 12) / tabs.length
    st.current.rtl = !st.current.vertical && getComputedStyle(b).direction === 'rtl'
  }
  // The lens moves in left-to-right pixels; in Arabic and Urdu the first tab sits at the right end.
  const slot = (i: number) => (st.current.rtl ? tabs.length - 1 - i : i)

  useLayoutEffect(() => {
    measure()
    const s = st.current
    s.target = slot(active) * s.w
    if (!s.ready || reduced()) {
      s.x = s.target
      s.ready = true
      paint()
      return
    }
    if (!s.held) run()
  }, [active, tabs.length])

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      measure()
      const s = st.current
      s.target = slot(active) * s.w
      if (!s.raf) {
        s.x = s.target
        paint()
      }
    })
    if (bar.current) ro.observe(bar.current)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(st.current.raf)
      st.current.raf = 0
    }
  }, [active])

  const indexAt = (x: number) => Math.max(0, Math.min(tabs.length - 1, Math.round(x / (st.current.w || 1))))
  const along = (e: { clientX: number; clientY: number }) => (st.current.vertical ? e.clientY : e.clientX)
  const localX = (e: React.PointerEvent) => along(e) - (st.current.vertical ? bar.current!.getBoundingClientRect().top : bar.current!.getBoundingClientRect().left) - 6

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || reduced()) return
    const s = st.current
    const onLens = Math.abs(localX(e) - (s.x + s.w / 2)) < s.w / 2
    drag.current = { id: e.pointerId, x0: along(e), lens0: s.x, moved: false, hist: [{ x: along(e), t: e.timeStamp }] }
    // Feedback on touch-down, not on release: the lens lifts under a finger that lands on it.
    if (onLens) {
      s.held = true
      run()
    }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = along(e) - d.x0
    if (!d.moved && Math.abs(dx) < 10) return
    if (!d.moved) {
      d.moved = true
      bar.current!.setPointerCapture(e.pointerId)
    }
    const s = st.current
    s.held = true
    const max = (tabs.length - 1) * s.w
    s.x = Math.max(0, Math.min(max, d.lens0 + dx))
    d.hist.push({ x: along(e), t: e.timeStamp })
    if (d.hist.length > 5) d.hist.shift()
    run()
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    const s = st.current
    s.held = false
    if (!d || !d.moved) {
      run()
      return
    }
    const a = d.hist[0]
    const b = d.hist[d.hist.length - 1]
    const v = b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0
    s.v = v
    const at = indexAt(s.x + project(v))
    const i = slot(at)
    s.target = at * s.w
    swallowClick.current = true
    run()
    if (i !== active) (onPick ? onPick(i) : (location.hash = tabs[i].href))
  }

  return (
    <Glass
      radius={999}
      className={className}
      role="tablist"
      aria-label="Sections"
      elRef={bar}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onClickCapture={(e: React.MouseEvent) => {
        if (swallowClick.current) {
          swallowClick.current = false
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      style={{ ['--tabs' as string]: tabs.length }}
    >
      <div ref={lens} className="dock-lens" aria-hidden="true" />
      {tabs.map((t, k) => (
        <a key={t.label} role="tab" aria-selected={k === active} className={`dock-tab${k === active ? ' on' : ''}`} href={t.href} draggable={false} onClick={onPick ? (e) => (e.preventDefault(), onPick(k)) : undefined}>
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={t.d} />
          </svg>
          <span>{t.label}</span>
        </a>
      ))}
    </Glass>
  )
}
