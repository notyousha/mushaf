import './opening.css'
import { haptic } from '../native/shell'
import { MARK_LINES } from './markLines'
import { calm, clamp, mix } from './spring'
import { veilEdge } from './theme'

/**
 * The opening, once per launch (the owner's pick, 30 December 2026): the logo's outline is drawn, the logo itself comes up on it,
 * and its line breaks into the rows round the Kaaba, or into Madinah. It ends on Home, whose own picture has drawn it all
 * along (above.ts), so nothing is swapped at the end. 1.75 s, no sound; a touch ends it and does nothing else. Anywhere but on
 * Home, and with Reduce Motion, the logo stands a moment and fades.
 *
 * The veil lies over the app while it loads, outside the app's tree, on the ground index.html paints.
 */
const KEY = 'v2-opened'
const LONG = 1.75
const ramp = (a: number, b: number, x: number) => clamp((x - a) / (b - a), 0, 1)
const both = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
const quint = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)

function first() {
  try {
    // Not under automation (the CI screenshots), which would capture the opening instead of the page.
    const yes = !navigator.webdriver && !sessionStorage.getItem(KEY)
    sessionStorage.setItem(KEY, '1')
    return yes
  } catch {
    return false
  }
}

let veil: HTMLElement | null = null
let mark: HTMLImageElement | null = null
let late = 0
/** Home's picture has taken the opening over. */
let taken = false
/** Touched while the app still loaded: Home comes without it. */
let unwanted = false
const early = () => (unwanted = true)

const lift = () => {
  if (!veil || veil.classList.contains('going')) return
  veil.classList.add('going')
  dispatchEvent(new Event('opening-done'))
}
function close() {
  clearTimeout(late)
  removeEventListener('pointerdown', early, true)
  lift()
  veil?.remove()
  mark?.remove()
  veil = mark = null
  delete document.documentElement.dataset.opening
  veilEdge(false)
}

/** Call once, as the app's code arrives and before it draws. */
export function playOpening() {
  if (!first()) return
  veil = document.createElement('div')
  veil.className = 'op'
  veil.setAttribute('aria-hidden', 'true')
  mark = Object.assign(new Image(), { src: `${import.meta.env.BASE_URL}mauiza-mark.webp`, alt: '', className: 'op-mark' })
  mark.setAttribute('aria-hidden', 'true')
  document.body.append(veil, mark)
  veilEdge(true)
  addEventListener('pointerdown', early, true)
  const home = /^(#\/2\/?)?$/.test(location.hash)
  if (home && !calm()) document.documentElement.dataset.opening = ''
  // Not on Home, or Home never came: the logo alone, then the app.
  late = window.setTimeout(
    () => {
      if (taken || !veil) return
      delete document.documentElement.dataset.opening
      mark!.classList.add('alone')
      late = window.setTimeout(() => {
        lift()
        for (const x of [veil!, mark!]) x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' })
        late = window.setTimeout(close, 300)
      }, 700)
    },
    home && !calm() ? 3500 : 0,
  )
}

export type Opening = {
  /** Moves on by `dt` seconds: what Home's picture draws now, or null once it is over. `x`, `y`: the logo's middle, `half` its half width. */
  step: (dt: number, from: { x: number; y: number; k: number; h: number }) => { lines: number[][]; trace: number; e: number; y: number; go: boolean } | null
}
/** Home's picture asks for the opening as it is first drawn: null when there is none to play. */
export function takeOpening(canvas: HTMLCanvasElement): Opening | null {
  if (!veil || taken || document.documentElement.dataset.opening === undefined) return null
  taken = true
  if (unwanted) {
    close()
    return null
  }
  clearTimeout(late)
  let t = 0
  let begun = false
  let ready = false
  const picture = mark!
  // Without its picture, after a moment, it goes on with the line alone.
  void Promise.race([picture.decode?.().catch(() => {}), new Promise((r) => setTimeout(r, 900))]).then(() => (ready = true))
  let over = false
  const end = () => {
    if (over) return
    over = true
    for (const s of ['mask', 'webkitMask'] as const) canvas.style[s] = ''
    removeEventListener('pointerdown', touch, true)
    close()
  }
  let ate = -Infinity
  const touch = (e: Event) => {
    e.stopPropagation()
    ate = e.timeStamp
    end()
  }
  addEventListener('pointerdown', touch, true)
  // The click of the touch that ended it.
  const eat = (e: Event) => {
    removeEventListener('click', eat, true)
    if (e.timeStamp - ate > 700) return
    e.stopPropagation()
    e.preventDefault()
  }
  addEventListener('click', eat, true)
  const felt: [number, 'light' | 'medium'][] = [[0.95, 'light'], [1.65, 'medium']]
  return {
    step(dt, at) {
      if (over) return null
      if (ready) t += dt
      if (ready && !begun) {
        begun = true
        veil!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' })
        picture.animate([{ opacity: 0 }, { opacity: 1, offset: 0.42 }, { opacity: 1, offset: 0.76 }, { opacity: 0 }], { duration: 740, delay: 280, fill: 'both' })
      }
      if (t >= LONG) {
        end()
        return null
      }
      if (felt.length && t > felt[0][0]) haptic(felt.shift()![1])
      // Home's own parts come up after the scene, from the top down.
      if (t > 1.2 && document.documentElement.dataset.opening === '') {
        document.documentElement.dataset.opening = 'in'
        lift()
      }
      const wide = 1 - quint(ramp(0.98, 1.7, t))
      const y = mix(at.y, at.h * 0.46, wide)
      Object.assign(picture.style, { left: `${at.x}px`, top: `${y}px`, width: `${200 * at.k}px` })
      // The whole height shows while it plays, and closes in on the picture's own band.
      const q = (a: number, b: number) => `${at.y + (mix(a, b, wide) - 246) * at.k}px`
      canvas.style.mask = canvas.style.webkitMask = `linear-gradient(#0000 ${q(40, -200)},#000 ${q(170, -90)},#000 ${q(300, 1000)},#0000 ${q(392, 1200)})`
      return { lines: MARK_LINES, trace: both(ramp(0, 0.5, t)), e: ramp(0.9, 1.74, t), y, go: t > 0.9 }
    },
  }
}
