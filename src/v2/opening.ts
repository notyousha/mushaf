import './opening.css'
import { haptic, isNativeShell } from '../native/shell'
import { calm } from './spring'
import { currentTheme, veilEdge } from './theme'

/**
 * The opening, once per launch, in Home's own look. Home's evening light comes up on plain black or white; the line of the
 * recording pill is drawn across it and swells once, as with a voice; it gathers into a spine of light, and the logo's book
 * swings open on it with the Arabic name beneath. The ground then lifts, and the same light is already standing on Home.
 * Under three seconds, over the loading app; a tap does nothing to it (owner, 26 December), nor to what lies under it. Reduce
 * Motion gets the finished name and a short fade. The beats are in opening.css; in the iPhone app each is felt as well.
 *
 * Plain elements, outside the app's tree: inside it, each time the app drew itself again while loading the opening's
 * clock was worked out anew and it jumped ahead, a flicker. Its end comes from its own animation.
 */
const KEY = 'v2-opened'
const file = (name: string) => `${import.meta.env.BASE_URL}${name}`
const LINE = '<svg class="op-line" viewBox="0 0 300 80" preserveAspectRatio="none"><path d="M0 40C30 40 44 14 74 14S118 66 150 66S196 22 224 22S268 40 300 40C268 40 252 34 224 34S184 52 150 52S104 28 74 28S30 40 0 40Z"/></svg>'
const PIECES = `<i class="op-tint"></i><div class="op-voice">${LINE}</div><div class="op-name"><div class="op-book"><i class="op-glow"></i><i class="op-half"></i><i class="op-half right"></i><i class="op-whole"></i><i class="op-seam"></i><span class="op-shine"><i></i></span></div></div>`
/** The voice at its height, the book opening, the book flat: ms from the start, as in opening.css. */
const FELT = [[430, 'light'], [1000, 'medium'], [1640, 'light']] as const

function first() {
  try {
    // Not under automation (the CI screenshots), which would capture the veil instead of the page.
    const yes = !navigator.webdriver && !sessionStorage.getItem(KEY)
    sessionStorage.setItem(KEY, '1')
    return yes
  } catch {
    return false
  }
}

/** Call once, as the app's code arrives and before it draws. */
export function playOpening() {
  if (!first()) return
  const day = currentTheme() === 'light' ? '-day' : ''
  const veil = document.createElement('div')
  veil.className = `op${day && ' day'}`
  veil.setAttribute('aria-hidden', 'true')
  document.body.append(veil)
  veilEdge(true)
  let last = 0
  /** As it begins to lift, not once it has gone: the bars come up with the app, and what their coming moves, moves unseen. */
  const lift = () => {
    if (veil.classList.contains('going')) return
    veil.classList.add('going')
    dispatchEvent(new Event('opening-done'))
  }
  const close = () => {
    clearTimeout(last)
    lift()
    veil.remove()
    veilEdge(false)
  }
  veil.addEventListener('animationstart', (e) => {
    if (e.target === veil) lift()
  })
  veil.addEventListener('animationend', (e) => {
    if (e.target === veil) close()
  })

  const [mark, arabic] = ['mauiza-mark.webp', `mauiza-arabic${day}.webp`].map((n) => Object.assign(new Image(), { src: file(n), alt: '' }))
  arabic.className = 'op-ar'
  veil.style.setProperty('--mark', `url(${mark.src})`)
  // The book never opens half painted; after a moment it goes on without its pictures.
  void Promise.race([Promise.all([mark, arabic].map((i) => i.decode?.().catch(() => {}))), new Promise((r) => setTimeout(r, 900))]).then(() => {
    veil.innerHTML = PIECES
    veil.querySelector('.op-name')!.append(arabic)
    if (isNativeShell() && !calm()) for (const [at, kind] of FELT) setTimeout(() => haptic(kind), at)
    // Should the browser never play it, the app still shows.
    last = window.setTimeout(close, 5000)
  })
}
