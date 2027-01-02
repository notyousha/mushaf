import { useLayoutEffect, useRef } from 'react'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/**
 * The pale key of a switch. It slides, swells and clears to glass on its way, and is pale again as it lands. Only `transform`,
 * `scale` and `opacity` move, which the phone's compositor runs by itself: whatever the page rebuilds meanwhile cannot hold it.
 */
export function Thumb({ at, className }: { at: number; className: string }) {
  const el = useRef<HTMLElement>(null)
  const was = useRef(at)
  useLayoutEffect(() => {
    if (was.current === at) return
    was.current = at
    const i = el.current
    if (!i?.animate || still()) return
    const how = { duration: 380, easing: 'ease-in-out' }
    i.animate({ scale: ['1', '1.14 1.3', '1'] }, how)
    i.firstElementChild!.animate({ opacity: [1, 0.1, 0.1, 1] }, how)
    i.lastElementChild!.animate({ opacity: [0, 1, 1, 0] }, how)
  }, [at])
  return (
    <i ref={el} className={`thumb ${className}`} aria-hidden="true">
      <s />
      <s />
    </i>
  )
}
