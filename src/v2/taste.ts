/** Hold a reciter's photo to hear ten seconds of him; let go and it stops. A plain tap still opens his page. */
const HOLD = 420
const LONG = 10_000

export function installTaste() {
  let audio: HTMLAudioElement | null = null
  let timer = 0
  let end = 0
  let el: HTMLElement | null = null
  let from = { x: 0, y: 0 }
  let heard = false
  const stop = () => {
    clearTimeout(timer)
    clearTimeout(end)
    audio?.pause()
    el?.classList.remove('tasting')
    el = null
  }
  const down = (e: PointerEvent) => {
    stop()
    heard = false
    const at = (e.target as Element | null)?.closest?.<HTMLElement>('[data-taste]')
    if (!at || e.button) return
    el = at
    from = { x: e.clientX, y: e.clientY }
    timer = window.setTimeout(() => {
      heard = true
      audio ??= new Audio()
      audio.src = at.dataset.taste!
      at.classList.add('tasting')
      // A browser may refuse sound before the finger lifts: then nothing plays and nothing is shown.
      audio.play().catch(stop)
      end = window.setTimeout(stop, LONG)
    }, HOLD)
  }
  const move = (e: PointerEvent) => el && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10 && stop()
  // The click that follows a hold is not a tap.
  const click = (e: MouseEvent) => {
    if (!heard) return
    heard = false
    e.preventDefault()
    e.stopPropagation()
  }
  const menu = (e: Event) => (e.target as Element | null)?.closest?.('[data-taste]') && e.preventDefault()
  const on: [string, EventListener][] = [
    ['pointerdown', down as EventListener],
    ['pointermove', move as EventListener],
    ['pointerup', stop],
    ['pointercancel', stop],
    ['click', click as EventListener],
    ['contextmenu', menu],
  ]
  on.forEach(([n, f]) => addEventListener(n, f, true))
  return () => {
    stop()
    on.forEach(([n, f]) => removeEventListener(n, f, true))
  }
}
