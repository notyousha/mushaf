import { useLayoutEffect, type RefObject } from 'react'
import { isNativeShell } from '../native/shell'

/** What arrives by itself under Makkah and Madinah. Lists with an arrival of their own (enter.css) are not here. */
const PANELS =
  '.hs-fill, .hs-bento > *, .hs-h2, .hr-h2, .hr-h2row, .hr-today-head, .hp-days, .hs-arches > li, .hr-shelf > li, .hr-table-wrap, .hr-card, .hr-fine, .hr-note, .hp-nights, .hp-kept > li, .hp-log, .hp-choose, .hs-due, .rg'
/** Apple's glass is laid where these stand (native/glass.ts): moved, it would be laid beside them. It comes up by itself. */
const GLASS = '[data-glass-host], .gr'

/**
 * Every panel slides in once, as it is first seen: on opening, on a change of mosque, when the feed brings it, or scrolled
 * to. It is never hidden by a style, so nothing stays unseen should this not run.
 */
export function useArrivals(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined' || !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const seen = new WeakSet<Element>()
    const come = (p: Element, k: number) =>
      p.animate([{ opacity: 0, translate: '0 26px' }, { opacity: 1, translate: '0 0' }], { duration: 620, delay: Math.min(k, 9) * 55, easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)', fill: 'backwards' })
    const io = new IntersectionObserver((list) => {
      let k = 0
      for (const e of list) {
        if (!e.isIntersecting) continue
        io.unobserve(e.target)
        come(e.target, k++)
      }
    })
    // Before the browser paints them: those in view start at once, not a frame after they were seen standing there.
    const find = (still: boolean) => {
      let k = 0
      for (const p of el.querySelectorAll(PANELS)) {
        if (seen.has(p)) continue
        seen.add(p)
        if (isNativeShell() && (p.matches(GLASS) || p.querySelector(GLASS))) continue
        const b = p.getBoundingClientRect()
        const here = b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth
        if (!here) io.observe(p)
        else if (!still) come(p, k++)
      }
    }
    // A screen come back to is as it was left (enter.css).
    find('back' in document.documentElement.dataset)
    const more = new MutationObserver(() => find(false))
    more.observe(el, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      more.disconnect()
    }
  }, [])
}
