import { haptic, isNativeShell } from '../native/shell'

const PRESS = 'button, a[href], select, [role="tab"], [role="switch"], [role="radio"], input[type="checkbox"], input[type="radio"]'

/** Past this many steps a slider is continuous (a recording's seconds) and would buzz all the way along. */
const DETENTS = 120

/** The touch of the whole app, from one place: a tick for every control pressed and every step a slider passes. */
export function installFeel() {
  const click = (e: Event) => {
    const el = (e.target as Element | null)?.closest?.(PRESS)
    if (!el || el.matches('[data-tick], [data-tick] *')) return
    // Safari has already played its own tick for a real switch.
    if (el.matches('input[switch]') && !navigator.vibrate && !isNativeShell()) return
    // There the tick is a tap on a hidden switch, which can close the menu a select is opening.
    if (el.matches('select') && !navigator.vibrate && !isNativeShell()) return
    haptic('selection')
  }
  const slide = (e: Event) => {
    const r = e.target as HTMLInputElement
    if (r.type === 'range' && (+r.max - +r.min) / (+r.step || 1) <= DETENTS) haptic('selection')
  }
  document.addEventListener('click', click, true)
  document.addEventListener('input', slide, true)
  return () => {
    document.removeEventListener('click', click, true)
    document.removeEventListener('input', slide, true)
  }
}
