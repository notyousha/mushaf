import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react'

/** A chunk that will not load (offline, an old build) costs the effect, never the page. */
const quiet = <P,>(load: () => Promise<{ default: ComponentType<P> }>) => lazy(() => load().catch(() => ({ default: (() => null) as ComponentType<P> })))
const GlassLens = quiet<{ value: string | number }>(() => import('./liquid/glass-lens'))
const ScrubGlass = quiet<object>(() => import('./liquid/scrub-lens'))

/** Glass waits until the page has settled, and stays away where motion or see-through surfaces are not wanted. */
function useGlassReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (typeof matchMedia === 'undefined' || matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more)').matches) return
    const id = setTimeout(() => setReady(true), 700)
    return () => clearTimeout(id)
  }, [])
  return ready
}

/**
 * The lens that travels between the options of a switch, bending the words it passes. First child of the container
 * (`data-glass-host`); the chosen option holds a <LensOn />, which is the plain look when there is no glass.
 */
export function Lens({ value }: { value: string | number }) {
  return useGlassReady() ? (
    <Suspense fallback={null}>
      <GlassLens value={value} />
    </Suspense>
  ) : null
}
export const LensOn = () => <span className="lens-on" data-glass-highlight="" aria-hidden="true" />

export function ScrubLens() {
  return useGlassReady() ? (
    <Suspense fallback={null}>
      <ScrubGlass />
    </Suspense>
  ) : null
}
