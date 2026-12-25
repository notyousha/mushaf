import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { LINE_EM, ReadingPage } from './ReadingPage'

/**
 * The app's own print of a page, whole on the screen: the lines of the Madinah mushaf in a free typeface, all on the
 * device. It stands in for the printed page when that cannot be had, which until 24 December left only large ayahs.
 */
export function OwnPage({ n, side, ...props }: Omit<ComponentProps<typeof ReadingPage>, 'base'> & { n: number; /** How many turns away, for a page waiting beside the one shown (pageTurn.ts). */ side?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [base, setBase] = useState(0)
  useLayoutEffect(() => {
    const room = box.current?.parentElement
    if (!room) return
    const fit = () => setBase(Math.max(9, Math.floor(Math.min((room.clientHeight - 8) / (15.7 * LINE_EM), room.clientWidth / 18, 34) * 10) / 10))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(room)
    return () => ro.disconnect()
  }, [])
  return (
    <div className={`own${side ? ' pg-side' : ''}`} data-n={n} data-side={side} aria-hidden={side ? true : undefined} ref={box}>
      {base > 0 && <ReadingPage {...props} base={base} />}
    </div>
  )
}
