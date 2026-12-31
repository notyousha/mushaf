/** Springs and drags for what follows a finger: Home's surah box, the tab bar and the recording pill. */
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export type Spring = { x: number; v: number; to: number; step: (dt: number) => number; set: (x: number) => void; rests: () => boolean }
/** `resp` is roughly how long it takes, in seconds; `damp` 1 never passes its mark. It carries its speed when sent somewhere new. */
export function spring(x = 0, resp = 0.38, damp = 1): Spring {
  const s: Spring = {
    x,
    v: 0,
    to: x,
    step(dt) {
      const w = (2 * Math.PI) / resp
      const n = Math.max(1, Math.ceil(dt / 0.004))
      const h = dt / n
      for (let i = 0; i < n; i++) {
        s.v += (-w * w * (s.x - s.to) - 2 * damp * w * s.v) * h
        s.x += s.v * h
      }
      if (s.rests()) s.set(s.to)
      return s.x
    },
    set(v) {
      s.x = s.to = v
      s.v = 0
    },
    rests: () => Math.abs(s.x - s.to) < 0.0005 && Math.abs(s.v) < 0.005,
  }
  return s
}

/** Runs `frame` on every screen refresh until it answers false; `wake` starts it again. */
export function frames(frame: (dt: number, now: number) => boolean) {
  let raf = 0
  let last = 0
  const run = (now: number) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    last = now
    raf = frame(dt, now / 1000) ? requestAnimationFrame(run) : ((last = 0), 0)
  }
  return {
    wake: () => {
      raf ||= requestAnimationFrame(run)
    },
    stop: () => {
      cancelAnimationFrame(raf)
      raf = last = 0
    },
  }
}

/** How far a throw carries on, in px, as a scroll view's does. */
export const throwTo = (v: number) => v * 0.099

export type Pull = { x: number; dx: number; vx: number }
/** Sideways drags on `el`; up and down stay the page's. The click that follows a drag is swallowed. */
export function dragX(el: HTMLElement, on: { start?: (p: Pull) => void; move: (p: Pull) => void; end: (p: Pull) => void }) {
  let id = -1
  let from = 0
  let top = 0
  let moved = false
  let seen: [number, number][] = []
  const pull = (e: PointerEvent): Pull => {
    const [a, b] = [seen[0], seen[seen.length - 1]]
    return { x: e.clientX - el.getBoundingClientRect().left, dx: e.clientX - from, vx: ((b[1] - a[1]) / Math.max(8, b[0] - a[0])) * 1000 }
  }
  const down = (e: PointerEvent) => {
    // A glass switch on it is dragged for itself.
    if (e.button || !e.isPrimary || (e.target as Element).closest?.('[data-glass-host]')) return
    id = e.pointerId
    from = e.clientX
    top = e.clientY
    moved = false
    seen = [[e.timeStamp, e.clientX]]
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    seen = [...seen.slice(-5), [e.timeStamp, e.clientX]]
    if (!moved && Math.abs(e.clientX - from) > Math.max(8, Math.abs(e.clientY - top))) {
      moved = true
      el.setPointerCapture(id)
      on.start?.(pull(e))
    }
    if (moved) on.move(pull(e))
  }
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    id = -1
    // Taken from us, as when the page scrolls after all: it was never let go, so it neither flies on nor counts as a swipe.
    if (moved) on.end(e.type === 'pointercancel' ? { ...pull(e), dx: 0, vx: 0 } : pull(e))
  }
  const click = (e: MouseEvent) => {
    if (!moved || !e.detail) return
    moved = false
    e.preventDefault()
    e.stopPropagation()
  }
  const still = (e: Event) => e.preventDefault()
  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  el.addEventListener('click', click, true)
  el.addEventListener('dragstart', still)
  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
    el.removeEventListener('click', click, true)
    el.removeEventListener('dragstart', still)
  }
}
