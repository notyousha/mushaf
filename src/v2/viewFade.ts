/**
 * One view of the page into another: what is there fades while the switch's pill is on its way, the next is built unseen,
 * and it comes up once it is drawn. Opacity alone, which the phone's compositor runs by itself.
 */
let going: Animation | null = null
const sheet = () => document.querySelector<HTMLElement>('.rd-page.pg-page')

/** Over `ms`, and it stays away until `fadeIn`. */
export function fadeOut(ms: number) {
  // A second choice before the first has landed: it is on its way out already.
  if (going) return
  going = sheet()?.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }) ?? null
}

/** The view changed from a button: what is there fades, the next is built unseen, and it comes up drawn. `go` asks for it. */
export function swapView(go: () => void) {
  fadeOut(110)
  setTimeout(() => {
    go()
    fadeIn(200)
  }, 120)
}

/** After the next view is asked for. Two frames on, it is laid out, at its place and painted. */
export function fadeIn(ms = 240) {
  const out = going
  if (!out) return
  going = null
  let done = false
  const come = () => {
    if (done) return
    done = true
    sheet()?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' })
    out.cancel()
  }
  requestAnimationFrame(() => requestAnimationFrame(come))
  // No frames are drawn in the background: the page is never left unseen.
  setTimeout(come, 600)
}
