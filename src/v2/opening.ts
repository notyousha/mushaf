import './opening.css'
import { currentTheme, veilEdge } from './theme'

/**
 * The opening, once per launch: the logo's book swings open on its spine and gold light runs round the ribbon. The
 * Arabic name rises beneath; on a wide screen the book first settles into the English one as its M. Under three
 * seconds, over the loading app; a tap ends it; Reduce Motion gets the finished name and a short fade. The beats are in
 * opening.css and scripts/make-opening-sound.py.
 *
 * Plain elements, outside the app's tree: inside it, each time the app drew itself again while loading the opening's
 * clock was worked out anew and it jumped ahead, a flicker. Its end and its sound come from its own animations.
 */
const KEY = 'v2-opened'
const file = (name: string) => `${import.meta.env.BASE_URL}${name}`
const PIECES = `<div class="op-name"><i class="op-al"></i><i class="op-rest"></i><div class="op-book"><i class="op-glow"></i><i class="op-half"></i><i class="op-half right"></i><i class="op-whole"></i><i class="op-seam"></i><span class="op-shine"><i></i></span></div></div>`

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
  // On paper in the light theme, in deeper gold; on black in the dark one.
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
  veil.addEventListener(
    'click',
    () => {
      veil.classList.add('out')
      lift()
      clearTimeout(last)
      last = window.setTimeout(close, 260)
    },
    { once: true },
  )

  const [mark, word, arabic] = ['mauiza-mark.webp', `mauiza-word${day}.webp`, `mauiza-arabic${day}.webp`].map((n) => Object.assign(new Image(), { src: file(n), alt: '' }))
  arabic.className = 'op-ar'
  veil.style.setProperty('--mark', `url(${mark.src})`)
  veil.style.setProperty('--word', `url(${word.src})`)
  // The book never opens half painted; after a moment it goes on without its pictures.
  void Promise.race([Promise.all([mark, word, arabic].map((i) => i.decode?.().catch(() => {}))), new Promise((r) => setTimeout(r, 900))]).then(() => {
    veil.innerHTML = PIECES
    veil.firstElementChild!.append(arabic)
    // Should the browser never play it, the app still shows.
    last = window.setTimeout(close, 5000)
  })
}
