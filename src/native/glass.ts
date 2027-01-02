import { themePref } from '../v2/theme'
import { isNativeShell, send } from './shell'

/**
 * Apple's own glass in the iPhone app. A web view cannot draw it, so the web side names its bars, buttons, switches and
 * sliders, where they stand and what is on them, and the shell draws each in Liquid Glass at that spot (ios/, Islands).
 * A press comes back as a click on the web control, which stays in place, unseen, so nothing else about it changes.
 */
export type Piece = { icon?: string; title?: string; sub?: string; end?: string; label: string; on: boolean; off: boolean; hold?: boolean; busy?: boolean; after?: boolean; x: number; w: number }
export type Island = {
  id: number
  kind: 'bar' | 'segment' | 'slider' | 'pill' | 'lens'
  /** CSS pixels: from the window's corner when `fixed`, else from the document's, so it scrolls with the page. */
  x: number
  y: number
  w: number
  h: number
  r: number
  fixed: boolean
  /** Light writing, so dark glass. */
  dark: boolean
  pieces: Piece[]
  /** The reader's play button: the now-playing bar draws in to it. */
  play?: boolean
  /** A sheet stands over the screen it is on, not over the bar itself: it stays, dimmed, and takes no press. */
  under?: boolean
  /** The web drew it until this moment: it stands there at once. */
  swap?: boolean
  value?: number
  max?: number
  /** The colour of a slider, or of the voice in the recording pill: red, green and blue to 255. A slider without one is the app's gold. */
  tint?: number[]
  /** The recording pill's deeper shade. */
  deep?: number[]
}

/** The bars and groups drawn by the shell. The tab bar and the mini player are its own already. */
const HOSTS = '.rd-g, .g-round, .pl-pair, .pl-bar, .h-actions, .me-top, [data-glass-host]:not(.sh-dock), .gr, .pl-scrub, .nh-go, .listen-pill, .sb-rail[data-steps], .sb-rail u.mid'
const PRESS = 'button, a[href]'
const shade = (colour: string) => (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
/** The controls on a bar; the recording pill is its own. */
const controls = (el: Element) => (el.matches(PRESS) ? [el as HTMLElement] : [...el.querySelectorAll<HTMLElement>(PRESS)])

const ids = new WeakMap<Element, number>()
const known = new Map<number, Element>()
let last = 0
const idOf = (el: Element) => {
  let id = ids.get(el)
  if (!id) ids.set(el, (id = ++last))
  known.set(id, el)
  return id
}

/** Drawings go across once each, as a picture the shell tints. */
const icons = new Map<string, string>()
function iconOf(svg: SVGElement): string {
  // Not getBoundingClientRect: a card that is opening scales its icons, and each size would be a new drawing.
  const { width, height, transform } = getComputedStyle(svg)
  // An arrow turned round for Arabic is turned in the drawing too: its style is not sent with it.
  const turned = transform.startsWith('matrix(-')
  const w = parseFloat(width) || 24
  const h = parseFloat(height) || 24
  const copy = svg.cloneNode(true) as SVGElement
  // Written on the icon itself it is sent, and would turn it back: the player's Next stood as Previous.
  copy.style.removeProperty('transform')
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', String(w * 3))
  copy.setAttribute('height', String(h * 3))
  let text = copy.outerHTML.replace(/currentColor/g, '#000').replace(/var\(--[^)]*\)/g, 'transparent')
  // An id made anew each time its button is put up made a new drawing of it: the moon came a third of a second after its bar.
  copy.querySelectorAll('[id]').forEach((x, n) => (text = text.replaceAll(x.id, `d${n}`)))
  const drawing = turned ? `${text}turned` : text
  let key = icons.get(drawing)
  if (key) return key
  icons.set(drawing, (key = `i${icons.size}`))
  const img = new Image()
  img.onload = () => {
    const c = document.createElement('canvas')
    c.width = w * 3
    c.height = h * 3
    const g = c.getContext('2d')
    if (turned) g?.setTransform(-1, 0, 0, 1, c.width, 0)
    g?.drawImage(img, 0, 0, c.width, c.height)
    send('icon', { key, w, h, png: c.toDataURL('image/png').split(',')[1] })
  }
  img.src = `data:image/svg+xml,${encodeURIComponent(text)}`
  return key
}

const words = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
export function pieceOf(el: HTMLElement, left = 0): Piece {
  const svg = el.querySelector<SVGElement>('svg')
  const title = el.querySelector('b')
  const n = [...el.querySelectorAll<HTMLElement>('.roll [data-n], .roll b')].map((x) => x.dataset.n ?? x.textContent).join('')
  const plain = title ? '' : words(el)
  return {
    icon: svg?.getBoundingClientRect().width ? iconOf(svg) : undefined,
    // The arrow that follows its word (Continue).
    after: (!!svg && !!plain && el.lastChild === svg) || undefined,
    hold: 'hold' in el.dataset || undefined,
    busy: el.getAttribute('aria-busy') === 'true' || undefined,
    title: title && !title.closest('.roll') ? words(title) : plain || undefined,
    sub: words(el.querySelector('small')) || undefined,
    end: n || undefined,
    label: el.getAttribute('aria-label') || words(el),
    on: el.matches('.on, [aria-selected=true], [aria-checked=true], [aria-pressed=true]'),
    off: (el as HTMLButtonElement).disabled === true,
    x: Math.round(el.getBoundingClientRect().left - left),
    w: Math.round(el.getBoundingClientRect().width),
  }
}

/** A panel that opens, is dragged and closes: the shell would trail behind it, so the web draws what is on it. A switch
 * among the settings too: the web's came in with its screen and was then exchanged for Apple's, which was seen. */
const PANEL = '.sh-seg2, .sh-sheet, .rd-card2, .rd-pick, [data-pulling]'

/** Bars the web draws while their screen slides in, so they come with it. The shell's own, sent off beside the slide, were there first. */
const lent = new WeakSet<Element>()

/** Null: the web draws this one. 'away': nobody does for now; were the web's own shown meanwhile, it would flash. */
export function islandOf(el: HTMLElement): Island | 'away' | null {
  if (el.closest(PANEL)) return null
  // The welcome covers everything. Said outright: while light turns to dark the hit test below finds only the root,
  // and Home's bars stood over the welcome.
  if (!el.closest('.hi') && document.querySelector('.hi')) return 'away'
  const b = el.getBoundingClientRect()
  if (b.width < 20 || b.height < 8 || b.bottom < -2 * innerHeight || b.top > 3 * innerHeight) return null
  const cs = getComputedStyle(el)
  if (cs.visibility === 'hidden' || cs.display === 'none') return null
  let fixed = false
  let away = false
  for (let p: HTMLElement | null = el; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p)
    // Leaving, or not arrived: the shell's glass would hang in the air without its screen.
    if (p !== el && +s.opacity < 0.5) away = true
    if (s.position === 'fixed') fixed = true
    // Inside a box that scrolls by itself the shell cannot follow: that one keeps the web's own look.
    if (p !== el && /auto|scroll/.test(s.overflowY + s.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return null
  }
  // The screen is still sliding in; its glass would already stand where it is going.
  // On the way out to a screen with the tab bar the reader's own stay up until it is there: they grow in to it (Shell.tsx).
  const { dataset } = document.documentElement
  // Into the reader from another tab its bars are told at once: they come out of the tab bar while the page slides in under them.
  // Kept back until the slide was over, they left the tabs lying on the page for as long as a slow phone took (owner, 26 December).
  const entering = /^(left|right)$/.test(dataset.nav ?? '') && !!el.closest('.rd')
  if (!fixed && !entering && dataset.nav) {
    if (window.MushafNative?.slides && /^(up|push)$/.test(dataset.nav)) return lent.add(el), null
    away = true
  }
  // The reader fills the window and does not scroll: its bars stand on the screen, and the shell's tab bar turns into them
  // (Islands.swift, atFoot). Not told so, it left the tab bar lying over them for two and a half seconds.
  // Measured from the head of its page: as a slide ends WebKit puts the last screen's scroll back for a moment, and the bars went up with it.
  const [sx, sy] = !fixed && el.closest('.rd') ? [scrollX, scrollY] : [0, 0]
  if (el.closest('.rd')) fixed = true
  // Clear glass over the numbers that run beneath it, with the one chosen written on it: seen through it that one was washed out
  // (iPhone film, 29 December). The page keeps the finger. A shell from before it would draw a bar there.
  const lens = el.matches('u.mid')
  if (lens && !window.MushafNative?.lens) return null
  const range = el.querySelector<HTMLInputElement>('input[type=range]')
  const pieces = range ? [] : controls(el).map((x) => pieceOf(x, b.left))
  // Glass with only words in it (a passing notice), or a field to type in, stays with the web.
  if (!range && !lens && (!pieces.length || el.querySelector('input, textarea'))) return null
  if (away) return 'away'
  let under = false
  // Under a sheet or another layer: not there to be seen.
  const top = b.top + b.height / 2
  if (top > 0 && top < innerHeight) {
    const hit = document.elementFromPoint(b.left + b.width / 2, top)
    under = !!hit?.matches('.sh-scrim')
    if (hit && !under && !(lens ? el.parentElement! : el).contains(hit) && !hit.contains(el)) return 'away'
  }
  const rgb = (cs.color.match(/[\d.]+/g) ?? ['0', '0', '0']).map(Number)
  const spot = {
    id: idOf(el),
    x: Math.round(b.left + (fixed ? sx : scrollX)),
    y: Math.round(b.top + (fixed ? sy : scrollY)),
    w: Math.round(b.width),
    h: Math.round(b.height),
    r: Math.min(parseFloat(cs.borderTopLeftRadius) || 0, b.height / 2),
    fixed,
    dark: rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 > 140,
    pieces,
    play: !!el.querySelector('[data-play]') || undefined,
    under: under || undefined,
    swap: lent.has(el) || undefined,
  }
  const tint = cs.accentColor?.match(/[\d.]+/g)?.slice(0, 3).map(Number)
  if (range) return { ...spot, kind: 'slider', value: Number(range.value), max: Number(range.max), tint }
  if (lens) {
    const bar = el.parentElement!
    const title = bar.querySelectorAll('s')[Number(bar.querySelector('input')?.value)]?.textContent ?? ''
    return { ...spot, kind: 'lens', pieces: [{ title, label: title, on: true, off: false, x: 0, w: spot.w }] }
  }
  const voice = el.matches('.listen-pill') && el.querySelector('canvas')
  if (voice) return { ...spot, kind: 'pill', pieces: [{ ...pieces[0], icon: undefined }], tint: shade(getComputedStyle(voice).color), deep: shade(getComputedStyle(voice).caretColor) }
  return { ...spot, kind: el.matches('[data-glass-host]') ? 'segment' : 'bar' }
}

let sent = ''
let held = false
let wasCovered = false
/** A bar that nobody draws for now: it has to be looked for again, or it stays gone. */
let someAway = false
let theme: string | undefined
let lang: string | undefined
function look() {
  if (held) return
  // The choice, not what shows: told "dark" on a dark phone, the shell held the page dark for good.
  const want = themePref()
  if (theme !== want) send('theme', (theme = want))
  if (lang !== document.documentElement.dataset.v2Lang) send('lang', (lang = document.documentElement.dataset.v2Lang))
  const all: Island[] = []
  let swapped = false
  someAway = false
  const drawn = new Set<Element>()
  for (const el of document.querySelectorAll<HTMLElement>(HOSTS)) {
    if (el.parentElement?.closest(HOSTS)) continue
    const i = islandOf(el)
    if (!i) continue
    if (i === 'away') someAway = true
    else all.push(i)
    if (i !== 'away' && i.swap) {
      // The web's own stays under it for the moment the shell needs to draw it.
      lent.delete(el)
      swapped = true
      continue
    }
    drawn.add(el)
  }
  for (const el of document.querySelectorAll('[data-native]')) if (!drawn.has(el)) el.removeAttribute('data-native')
  for (const el of drawn) el.setAttribute('data-native', '')
  if (swapped) setTimeout(look, 120)
  const covered = !!document.querySelector('.sh-scrim')
  if (covered !== wasCovered) send('covered', (wasCovered = covered))
  const now = JSON.stringify(all)
  if (now === sent) return
  sent = now
  send('islands', all)
}

/** The next screen's glass, once that screen has been drawn: sent at once, Home's switch lay over the page of the Mushaf. `fade`: how long the last screen still lies over it, in ms. */
export const glassWhenDrawn = (fade = 0) => {
  if (!isNativeShell() || !window.MushafNative?.glass) return
  held = true
  const go = () => {
    if (!held) return
    held = false
    look()
  }
  requestAnimationFrame(() => requestAnimationFrame(() => (fade ? void setTimeout(go, fade) : go())))
  // An app put away in that moment draws no frames.
  setTimeout(go, 1500)
}

/** The reader stands: its bars at once, whatever was being waited for. Held until its page had been drawn, the tab bar lay over it meanwhile. */
export const glassOfReader = () => {
  held = false
  glassNow()
}

/** The glass as the page has it this moment, for a change of screen: the timer below may come late. */
export const glassNow = () => {
  if (isNativeShell() && window.MushafNative?.glass) look()
}

/**
 * The reader's title goes before Home comes: left until Home was drawn, it lay over Home's mark. Only BEFORE the tab bar is asked
 * back (publishChrome): the shell puts the reader's bars away then, and named once more they came back over Home's.
 */
export const titleOff = () => {
  if (!isNativeShell() || !window.MushafNative?.glass || !sent) return
  const left = (JSON.parse(sent) as Island[]).filter((i) => i.y > innerHeight / 2)
  const now = JSON.stringify(left)
  if (now !== sent) send('islands', left)
  sent = now
}

/** Takes down the glass that belongs to the page, before the page gives way: it jumped as the next screen's scroll began at 0. */
export const glassOff = () => {
  if (!isNativeShell() || !window.MushafNative?.glass || !sent) return
  const left = (JSON.parse(sent) as Island[]).filter((i) => i.fixed)
  sent = JSON.stringify(left)
  send('islands', left)
}

/** Called by the shell. */
const answer = {
  press(id: number, i: number) {
    const el = known.get(id)
    if (el) controls(el)[i]?.click()
  },
  hold(id: number, i: number, down: boolean) {
    const bar = known.get(id)
    const el = bar && controls(bar)[i]
    el?.dispatchEvent(new PointerEvent(down ? 'pointerdown' : 'pointerup', { bubbles: true }))
  },
  /** The tab bar's and the now-playing bar's own buttons: 'tab', 'tabs', 'toggle', 'next'. */
  tell: (what: string) => dispatchEvent(new CustomEvent(`native-${what}`)),
  slide(id: number, value: number, phase: 'down' | 'move' | 'up') {
    // The reader's bar, pressed and slid: how far the finger has gone.
    const where = known.get(id)?.querySelector('.rd-where')
    if (where) return void where.dispatchEvent(new CustomEvent('rd-slide', { detail: { dx: value, phase } }))
    const input = known.get(id)?.querySelector<HTMLInputElement>('input[type=range]')
    if (!input || (phase === 'move' && input.value === String(value))) return
    if (phase === 'down') input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    // React reads the value through the element's own setter.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, String(value))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    if (phase === 'up') input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  },
}

export function installNativeGlass() {
  if (!isNativeShell() || !window.MushafNative?.glass) return
  Object.assign(window.MushafNative, answer)
  let due = 0
  let until = 0
  let rest = 0
  let turned = -Infinity
  const run = () => {
    due = 0
    clearTimeout(rest)
    look()
    // Something is still arriving or leaving: keep looking until it rests.
    if (performance.now() < until) due = window.setTimeout(run, 60)
    // A tall sheet on a busy phone rises for longer than that, and Home's bars were left lying on it: look while one is up.
    // So does a slow turn of the screen: an iPad mini on its side was left without the reader's buttons. Not for ever, as
    // some bars lie rightly under a layer that stays.
    // And after a turn or a fold: told its place half way through, the reader's bar stayed below an iPhone Duo's edge.
    else if (wasCovered || performance.now() < turned + 3000 || (someAway && performance.now() < until + 6000)) rest = window.setTimeout(run, 250)
  }
  const soon = () => {
    until = performance.now() + 500
    due ||= window.setTimeout(run, 16)
  }
  new MutationObserver((list) => {
    // A bar just put up is the shell's from its first frame; look() gives back the few that are not.
    for (const m of list)
      for (const n of m.addedNodes)
        if (n instanceof HTMLElement) for (const el of [n, ...n.querySelectorAll<HTMLElement>(HOSTS)]) if (el.matches(HOSTS) && !el.closest(PANEL) && el.querySelector(PRESS) && !el.querySelector('input:not([type=range]), textarea')) el.setAttribute('data-native', '')
    // Our own mark, and the scene's and the clock's ticking styles, are not news.
    // Nor is the word being recited: a page of the Mushaf holds no bars.
    if (list.some((m) => m.attributeName !== 'data-native' && !(m.target instanceof Element ? m.target : m.target.parentElement)?.closest('.pg-page'))) soon()
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'aria-checked', 'aria-pressed', 'aria-expanded', 'aria-busy', 'disabled', 'open', 'data-v2-theme', 'data-nav', 'data-pulling', 'hidden'] })
  addEventListener('scrollend', soon)
  addEventListener('scroll', () => (due ||= window.setTimeout(run, 120)), { passive: true })
  addEventListener('resize', () => {
    turned = performance.now()
    soon()
  })
  addEventListener('input', soon, true)
  soon()
}
