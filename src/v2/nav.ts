import type { MouseEvent } from 'react'

/** The addresses walked through in this sitting, oldest first, kept in step with the browser's own history. */
const trail: string[] = typeof location === 'undefined' ? [] : [location.hash]

/** Pages of the mushaf are one place, however many were turned and in whichever mode. */
const spot = (h: string) => (/^#\/2\/(mushaf|recite|hifz)\b/.test(h) ? 'page' : h)

/** How far back the last different place is, or 0 when there is none in the app. */
export function stepsBack(t: readonly string[]): number {
  const here = spot(t[t.length - 1] ?? '')
  for (let k = 1; k < t.length; k++) if (spot(t[t.length - 1 - k]) !== here) return k
  return 0
}

/** The trail after moving to `next`: a return shortens it, anything else adds to it. */
export function walk(t: string[], next: string): string[] {
  const at = t.lastIndexOf(next)
  // A return lands on an address already walked through, at most as far back as the back arrow itself jumps.
  if (at >= 0 && at < t.length - 1 && t.length - 1 - at <= Math.max(1, stepsBack(t))) return t.slice(0, at + 1)
  return at === t.length - 1 && at >= 0 ? t : [...t, next]
}

/** Addresses put in place of the present one, whose `hashchange` is still to come. */
const swaps: string[] = []
let returned = false
/** Whether the last change of address went back to a screen already walked through. */
export const cameBack = () => returned
if (typeof addEventListener !== 'undefined')
  addEventListener('hashchange', () => {
    const at = swaps.indexOf(location.hash)
    if (at < 0) {
      const next = walk(trail, location.hash)
      returned = next.length < trail.length
      return void trail.splice(0, trail.length, ...next)
    }
    returned = false
    swaps.splice(0, at + 1)
    trail[trail.length - 1] = location.hash
  })

/** Changes the address without a step in the browser's history, and keeps the trail in step: Back would overshoot otherwise. */
export function replaceHash(href: string) {
  if (new URL(href, location.href).hash === location.hash) return
  swaps.push(new URL(href, location.href).hash)
  location.replace(href)
}
/** The same, with no `hashchange`: the page a long scroll has reached. */
export function replaceQuietly(href: string) {
  history.replaceState(history.state, '', href)
  trail[trail.length - 1] = location.hash
}

/** A page turned under the finger has already slid into place: the next change of address needs no transition of its own. */
let slidAt = -Infinity
export const slid = () => void (slidAt = performance.now())
export function wasSlid() {
  const yes = performance.now() - slidAt < 1500
  slidAt = -Infinity
  return yes
}

/** For a back link: the previous screen when there is one in the app, else the link's own address. */
export function goBack(e: MouseEvent) {
  const k = stepsBack(trail)
  if (!k || e.metaKey || e.ctrlKey) return
  e.preventDefault()
  history.go(-k)
}
