import { useEffect, useState } from 'react'

/** Where the bar stands after a scroll: `from` is where this direction of travel began. */
export function tightAfter(was: boolean, from: number, y: number): boolean {
  if (y < 40) return false
  return y - from > 48 ? true : from - y > 48 ? false : was
}

/** Whether the tab bar has drawn itself in: scrolling down draws it in, scrolling up, the top or another screen opens it. */
export function useTight(on: boolean, screen: string) {
  const [tight, setTight] = useState(false)
  useEffect(() => {
    setTight(false)
    if (!on) return
    let last = scrollY
    let from = last
    let down = false
    const f = () => {
      const y = scrollY
      if (y === last) return
      if (y > last !== down) {
        down = y > last
        from = last
      }
      last = y
      setTight((was) => tightAfter(was, from, y))
    }
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [on, screen])
  return [tight && on, setTight] as const
}
