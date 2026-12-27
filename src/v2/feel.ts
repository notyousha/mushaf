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

/**
 * A short tap on a button that never became a click: about one in twenty on the player's arrow, the finger down and up and nothing
 * after it (finger tests, 27 December). WebKit keeps the click back when the page changes under the finger, as the ayah being read
 * does. The button is clicked for it, and a click that comes late after all is not a second one.
 */
export function installTaps() {
  if (!isNativeShell()) return () => {}
  let down: { el: HTMLElement; x: number; y: number; t: number } | null = null
  let timer = 0
  // A finger that only stops a running page is no tap, and gets no click by right.
  let ran = -1e9
  const run = () => (ran = performance.now())
  let given: { el: HTMLElement; t: number } | null = null
  const press = (e: PointerEvent) => {
    clearTimeout(timer)
    const el = e.isPrimary && e.pointerType === 'touch' && performance.now() - ran > 200 ? (e.target as Element | null)?.closest?.<HTMLElement>('button, a[href]') : null
    down = el ? { el, x: e.clientX, y: e.clientY, t: e.timeStamp } : null
  }
  const lift = (e: PointerEvent) => {
    const d = down
    down = null
    if (!d || !e.isPrimary || !d.el.contains(e.target as Node) || e.timeStamp - d.t > 400 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return
    timer = window.setTimeout(() => {
      if (!d.el.isConnected || d.el.matches(':disabled')) return
      given = { el: d.el, t: performance.now() }
      d.el.click()
    }, 350)
  }
  const click = (e: MouseEvent) => {
    if (!e.isTrusted) return
    clearTimeout(timer)
    if (given && given.el.contains(e.target as Node) && performance.now() - given.t < 700) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    given = null
  }
  const drop = () => (down = null)
  addEventListener('scroll', run, true)
  addEventListener('pointerdown', press, true)
  addEventListener('pointerup', lift, true)
  addEventListener('pointercancel', drop, true)
  addEventListener('click', click, true)
  return () => {
    clearTimeout(timer)
    removeEventListener('scroll', run, true)
    removeEventListener('pointerdown', press, true)
    removeEventListener('pointerup', lift, true)
    removeEventListener('pointercancel', drop, true)
    removeEventListener('click', click, true)
  }
}
