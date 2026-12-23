/**
 * What makes going back feel like going back: the screen is where it was left, and the face that was tapped flies
 * to its page and home again. Used by the screen changes in Shell.
 */

/** How far down each address was when it was left. */
const left = new Map<string, number>()
export const leave = (hash: string, y: number) => void left.set(hash, y)

let settle: (() => void) | null = null
/**
 * Scrolls to where `hash` was left on a return, else to its top. A list still loading is too short to reach the place, so
 * it is tried again as the page grows, until the reader moves or two seconds pass.
 */
export function arrive(hash: string, back: boolean) {
  settle?.()
  const y = (back && left.get(hash)) || 0
  scrollTo({ top: y })
  if (!y || scrollY >= y - 1 || typeof ResizeObserver === 'undefined') return
  const ro = new ResizeObserver(() => {
    scrollTo({ top: y })
    if (scrollY >= y - 1) stop()
  })
  const by = ['touchstart', 'wheel', 'keydown', 'pointerdown'] as const
  const late = setTimeout(() => stop(), 2000)
  const stop = () => {
    settle = null
    clearTimeout(late)
    ro.disconnect()
    by.forEach((k) => removeEventListener(k, stop))
  }
  settle = stop
  by.forEach((k) => addEventListener(k, stop, { passive: true }))
  ro.observe(document.body)
}

const FACE = '.hr-arch, .hr-face, .fd-av'
const seen = (el: Element) => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
}
const onScreen = (el?: HTMLElement | null) => (el && seen(el) ? el : null)
const linkFace = (href: string) =>
  [...document.querySelectorAll<HTMLElement>('.sh-main a[href]')]
    .filter((a) => a.getAttribute('href') === href)
    .map((a) => onScreen(a.querySelector<HTMLElement>(FACE)))
    .find(Boolean) ?? null
const headFace = () => onScreen(document.querySelector<HTMLElement>('.hr-profile > :is(.hr-arch, .hr-face), .rc-photo > .fd-av, .fd-hero > .fd-av'))
/** The pages a face flew to, and from where: only there does it fly back. */
const flown = new Map<string, string>()
/** The face that travels between two screens: from the link tapped to the head of that person's page, or back the same way. */
export function face(here: string, next: string, back: boolean) {
  if (back) return flown.get(here) === next ? { from: headFace(), to: () => linkFace(here) } : null
  const from = /^#\/2\/(imam|muadhin|reciter|person)\//.test(next) ? linkFace(next) : null
  if (!from) return null
  flown.set(next, here)
  return { from, to: headFace }
}
/** Gives an element the shared name for one screen change; returns what puts its own back. */
export function lend(el?: HTMLElement | null) {
  if (!el) return () => {}
  const was = el.style.viewTransitionName
  el.style.viewTransitionName = 'face'
  return () => void (el.style.viewTransitionName = was)
}
