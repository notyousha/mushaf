import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { fetchWantedVoice } from './offline'
import { lsKey } from '../storage/ns'
import { useSwipe } from './swipe'
import { arrive, face, leave, lend } from './places'
import { useHeardPlace } from './heardPlace'
import { cameBack, wasSlid } from './nav'
import { reciteHref } from './ReciteModes'
import { flushSync } from 'react-dom'
import { buildView, getReciters, loadCatalog, surahMeta } from '../catalog/load'
import type { Reciter } from '../catalog/types'
import { loadPosition, type Position } from '../db/prefs'
import { loadLayout } from '../mushaf/data'
import { warmPage } from './qf'
import { surahPage } from '../mushaf/divisions'
import { PlayerEngine } from '../player/engine'
import { setNavAvailability, updateMetadata } from '../player/mediaSession'
import { TabBar, TabIcon, type Tab } from './TabBar'
import { Glass, GlassProvider } from './glass'
import { ReciterPage, SurahPage } from './screens/Browse'
import { installTaste } from './taste'
import { LibraryHub, PersonPage, RamadanPage, SearchAll, lastLibTab, notePlayed, photosOn, type LibTab } from './screens/Find'
import { buildPeople } from './people'
import { warmFaces } from './faces'
import { IMAMS, imamPhoto } from './haramain'
import { Exam } from './screens/Exam'
import { MePage } from './screens/Me'
import { Mistakes } from './screens/Mistakes'
import { SettingsPage } from './screens/SettingsPage'
import { addNames, t, useLang } from './words'
import { downloading, restoreDownloads } from './downloads'
import { useKeepReading } from './offline'
import { useKeepPrint } from './keepPrint'
import './accent'
import { Back, FitAr, SearchIcon, isArabic, meta, PLACE_NAME, plainAr, PauseIcon, PlayIcon, placeOf, whoOf, yearOf, type Now, type Player, type Sleep } from './screens/common'
import { trouble } from './trouble'
import { mic } from './useRecitation'
import { connect, cool, playTime, quiet, setPlayTime, usePlayTime, warm } from './playTime'
import { only } from './again'
import { settled } from './follow'
import { surahArtwork } from './nowPlayingArt'
import { installFeel, installTaps } from './feel'
import { useTight } from './tight'
import { glassNow, glassOff, glassWhenDrawn, installNativeGlass, titleOff } from '../native/glass'
import { tellPlace } from '../native/iphone'
import { applyNativeInsets, haptic, isNativeShell, publishChrome, publishNowPlaying, publishTab, publishTight } from '../native/shell'
import { Home } from './screens/Home'
import { Library } from './screens/Library'
import { PageScreen, type Mode } from './screens/PageScreen'
import { PlayerScreen } from './screens/PlayerScreen'
import { SalahPage } from './screens/Salah'
import { HaramainPeople, ImamPage, LivePage, Missing, MuadhinPage, cityOf, lastCity } from './screens/Haramain'
import type { City } from './haramain'
import { isPrayer } from './salah'
import type { Place } from '../catalog/mosques'
import { HOME_RECITERS } from '../catalog/home'
import './tokens.css'
import { playOpening } from './opening'
import { useWelcome } from './welcome'
import { holdUpdatesWhile } from '../pwa'
import { createListenMeter, finish } from './finished'
import { noteEnded, noteListening } from './history'
import { closeSounds, hushSounds, pressSound } from './sounds'
import './glass.css'
import './shell.css'
import './transitions.css'
import './enter.css'
import './look.css'

playOpening()

/**
 * The Al Mauiza 2.0 shell, at #/2 while it grows beside the current app.
 * Laid out from the prototype (docs/rebuild/prototype). Everything on it is
 * real: the catalogue, saved position, playback and the printed pages.
 */

type Route =
  | { name: 'home'; open?: City }
  | { name: 'library'; surah: number; place?: Place }
  | { name: 'hub'; tab: LibTab; imam?: string }
  | { name: 'ramadan'; place: Place; year: number; imam?: string; s?: number }
  | { name: 'person'; id: string }
  | { name: 'player' }
  | { name: 'page'; mode: Mode; page: number }
  | { name: 'challenge' }
  | { name: 'fath'; surah?: number }
  | { name: 'who' }
  | { name: 'khutbah'; id?: string; duas?: boolean }
  | { name: 'ayah'; s: number; a: number }
  | { name: 'settings'; at?: string }
  | { name: 'me' }
  | { name: 'mistakes' }
  | { name: 'reciter'; id: string }
  | { name: 'surah'; n: number }
  | { name: 'search' }
  | { name: 'salah'; date?: string; id?: string }
  | { name: 'hrpeople'; kind: 'imams' | 'muadhins' }
  | { name: 'imam'; id: string }
  | { name: 'muadhin'; id: string }
  | { name: 'live'; city: City }

/** In Arabic, by the first picture: told after it, the surahs left half heard kept their English names. */
const nameThem = (all: Reciter[]) => addNames(all.flatMap((r) => [[r.nameEn, plainAr(r.name)], [r.tagEn ?? '', r.tag ?? '']] as const))
addNames(Array.from({ length: 114 }, (_, i) => [meta(i + 1).nameEn, plainAr(meta(i + 1).name)] as const))
nameThem(getReciters())

const surahOk = (n: number) => n >= 1 && n <= 114
const pageOk = (n: number) => n >= 1 && n <= 604

function parse(hash: string, fallbackSurah: number, fallbackPage: number): Route {
  const [path, query = ''] = hash.replace(/^#\/2\/?/, '').split('?')
  const p = path.split('/')
  const plain = (x: string) => {
    try {
      return decodeURIComponent(x)
    } catch {
      return x
    }
  }
  const n = Number(p[1])
  const isPlace = (x?: string): x is Place => x === 'makkah' || x === 'madinah'
  if (p[0] === 'library' && (isPlace(p[1]) || p[1] === 'studio'))
    return { name: 'hub', tab: p[1] as LibTab, imam: new URLSearchParams(query).get('imam') ?? undefined }
  if (p[0] === 'library' && !p[1]) return { name: 'hub', tab: lastLibTab() }
  if (p[0] === 'ramadan' && isPlace(p[1]) && Number(p[2])) {
    const q = new URLSearchParams(query)
    return { name: 'ramadan', place: p[1], year: Number(p[2]), imam: q.get('imam') ?? undefined, s: Number(q.get('s')) || undefined }
  }
  if (p[0] === 'person' && p[1]) return { name: 'person', id: plain(p[1]) }
  if (p[0] === 'library')
    return { name: 'library', surah: surahOk(n) ? n : fallbackSurah, place: p[2] === 'makkah' || p[2] === 'madinah' ? p[2] : undefined }
  if (p[0] === 'player') return { name: 'player' }
  if (p[0] === 'mushaf' || p[0] === 'recite' || p[0] === 'hifz')
    return { name: 'page', mode: p[0] === 'mushaf' ? 'read' : (p[0] as Mode), page: pageOk(n) ? n : fallbackPage }
  if (p[0] === 'settings') return { name: 'settings', at: p[1] }
  if (p[0] === 'me') return { name: 'me' }
  if (p[0] === 'mistakes') return { name: 'mistakes' }
  if (p[0] === 'challenge') return { name: 'challenge' }
  if (p[0] === 'ayah' && surahOk(n)) return { name: 'ayah', s: n, a: Math.max(1, Math.floor(Number(p[2])) || 1) }
  if (p[0] === 'who') return { name: 'who' }
  if (p[0] === 'duas') return { name: 'khutbah', duas: true }
  if (p[0] === 'khutbah') return { name: 'khutbah', id: /^\d+$/.test(p[1] ?? '') ? p[1] : undefined }
  if (p[0] === 'fath') return { name: 'fath', surah: surahOk(n) ? n : undefined }
  if (p[0] === 'reciters') return { name: 'hub', tab: 'studio' }
  if (p[0] === 'reciter' && p[1]) return { name: 'reciter', id: plain(p[1]) }
  if (p[0] === 'surah' && surahOk(n)) return { name: 'surah', n }
  if (p[0] === 'search') return { name: 'search' }
  if (p[0] === 'salah') return { name: 'salah', date: /^\d{4}-\d{2}-\d{2}$/.test(p[1] ?? '') ? p[1] : undefined, id: p[2] }
  if (p[0] === 'haramain' && (p[1] === 'imams' || p[1] === 'muadhins')) return { name: 'hrpeople', kind: p[1] }
  // Once a tab of its own; its Makkah and Madinah are Home's now.
  if (p[0] === 'haramain') return { name: 'home', open: cityOf(p[1]) ?? lastCity() }
  if (p[0] === 'imam' && p[1]) return { name: 'imam', id: plain(p[1]) }
  if (p[0] === 'muadhin' && p[1]) return { name: 'muadhin', id: plain(p[1]) }
  if (p[0] === 'live') return { name: 'live', city: cityOf(p[1]) ?? 'mk' }
  return { name: 'home' }
}

const DEPTH: Record<string, number> = {
  home: 0,
  hub: 0,
  page: 0,
  person: 1,
  ramadan: 1,
  surah: 1,
  search: 1,
  challenge: 1,
  fath: 1,
  who: 2,
  khutbah: 1,
  ayah: 1,
  me: 0,
  settings: 1,
  library: 1,
  reciter: 2,
  hrpeople: 2,
  live: 2,
  imam: 3,
  muadhin: 3,
}

/** Which of the dock's tabs this is the front of, left to right, or -1. */
// Before the first screen is drawn: Home names the surah it goes on with.
addNames(Array.from({ length: 114 }, (_, i) => [meta(i + 1).nameEn, plainAr(meta(i + 1).name)] as const))
const tabAt = (r: Route) => (r.name === 'page' ? (r.mode === 'read' ? 1 : 3) : ['home', '', 'hub', '', 'me'].indexOf(r.name))

/** How one screen relates to the next, for the transition between them. */
/** The page a link to the reader opens. */
const pageIn = (href: string) => Number(/\/(?:mushaf|recite|hifz)\/(\d+)/.exec(href)?.[1] ?? 0)

export function navDirection(from: string, to: string): 'push' | 'pop' | 'up' | 'down' | 'next' | 'prev' | 'left' | 'right' | 'stay' | 'fade' {
  const a = parse(from, 1, 1)
  const b = parse(to, 1, 1)
  if (b.name === 'player') return 'up'
  if (a.name === 'player') return 'down'
  if (a.name === 'page' && b.name === 'page' && a.mode === b.mode) return b.page > a.page ? 'next' : 'prev'
  // Makkah, Madinah, Studio: the pill that chooses stays where it is, and only what is under it changes.
  if (a.name === 'hub' && b.name === 'hub') return 'stay'
  // Between the dock's tabs the screens lie side by side, as the tabs do.
  const [i, j] = [tabAt(a), tabAt(b)]
  if (i >= 0 && j >= 0 && i !== j) return j > i ? 'right' : 'left'
  const d = DEPTH[b.name] - DEPTH[a.name]
  return d > 0 ? 'push' : d < 0 ? 'pop' : 'fade'
}

/** The reciter's next (or previous) surah that has a recording, or null. */
/** The surahs either side of this one that the reciter has released, for the player's arrows. */
function nearOf(r: Reciter, surah: number, asked?: number): Player['near'] {
  const views = buildView(r, surahMeta).filter((v) => v.released)
  const i = views.findIndex((v) => v.surah === surah)
  const at = (k: number) => (i >= 0 && views[k] ? { surah: views[k].surah, name: views[k].nameEn } : null)
  const first = views.findIndex((v) => v.surah === asked)
  return { prev: at(i - 1), next: first >= 0 ? at(first) : at(i + 1) }
}

function neighbour(r: Reciter, surah: number, dir: 1 | -1): number | null {
  const released = buildView(r, surahMeta)
    .filter((v) => v.released)
    .map((v) => v.surah)
  const i = released.indexOf(surah)
  return i < 0 ? null : (released[i + dir] ?? null)
}

/** The colour that shows behind an element: its own, or the nearest one beneath it. */
function paperOf(el: Element | null) {
  for (; el; el = el.parentElement) {
    const c = getComputedStyle(el).backgroundColor
    if (c && c !== 'transparent' && !/, 0\)$/.test(c)) return c
  }
  return null
}
/** How long the reader's page fades off the screen beneath it, in ms. */
const FADE = 240

/**
 * The page just read, fading over the screen it was left for: the reader's own element, which React has let go of, so nothing
 * is copied and nothing is drawn twice. The screen beneath keeps its own opacity, which the native glass reads.
 */
export function fadeOut(rd: HTMLElement, colour: string, height: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // The iPhone draws the bars itself; the pages either side were never in sight. The rows keep their height (Shell).
  if (isNativeShell()) rd.querySelectorAll('.rd-top, .rd-foot, .rd-bar').forEach((x) => x.replaceChildren())
  rd.querySelectorAll('.pg-side, .pg-held, .qf-left, .edge, [role=dialog], video, audio').forEach((x) => x.remove())
  const sheet = document.createElement('div')
  sheet.className = 'v2 sh-left'
  sheet.inert = true
  sheet.style.cssText = `position:fixed;inset:0;z-index:9999;overflow:hidden;pointer-events:none;background:${colour}`
  rd.style.height = `${height}px`
  sheet.append(rd)
  document.body.append(sheet)
  sheet
    .animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: 'ease-out' })
    .finished.catch(() => {})
    .finally(() => sheet.remove())
}

export default function Shell() {
  return (
    <GlassProvider>
      <ShellInner />
    </GlassProvider>
  )
}

/** Counts screen changes (see the hashchange handler). */
let turns = 0

function ShellInner() {
  const [hash, setHash] = useState(location.hash)
  const [reciters, setReciters] = useState<Reciter[]>(() => getReciters())
  const [resume, setResume] = useState<Position | null>(null)
  const [firstPage, setFirstPage] = useState<Map<number, number>>(new Map())
  const engine = useRef<PlayerEngine | null>(null)
  const [now, setNow] = useState<Now | null>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setErrorState] = useState('')
  const setError = useCallback((reason: string) => setErrorState(trouble(reason)), [])
  const [rate, setRateState] = useState(1)
  const [loop, setLoopState] = useState(false)
  const [sleep, setSleepState] = useState<Sleep>(null)
  const sleepRef = useRef<Sleep>(null)
  const setSleep = (s: Sleep) => {
    // A surah on repeat never ends, so the two cannot both be on.
    if (s?.kind === 'surah') setLoop(false)
    sleepRef.current = s
    setSleepState(s)
  }
  const loopRef = useRef(false)
  const setLoop = (on: boolean) => {
    loopRef.current = on
    if (engine.current) engine.current.el.loop = on
    setLoopState(on)
  }
  const busy = useRef(false)
  busy.current = playing
  useEffect(() => {
    // A new build waits while something plays, a reader recites or sits an exam (and, in pwa.ts, until the app is out of sight).
    holdUpdatesWhile(() => busy.current || downloading() || mic.on || location.hash.startsWith('#/2/challenge'))
    const press = (e: MouseEvent) => (e.target as Element | null)?.closest?.('a[href^="#/2/recite"]:not([href^="#/2/reciter"]), a[href^="#/2/hifz"], .h-practice') && pressSound()
    addEventListener('click', press)
    // The tab already open, tapped again: up to the top, as on iOS.
    const top = (e: MouseEvent) =>
      (e.target as Element | null)?.closest?.('.sh-dock a')?.getAttribute('href') === location.hash && scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    addEventListener('click', top)
    return () => {
      removeEventListener('click', press)
      removeEventListener('click', top)
    }
  }, [])

  useEffect(() => {
    let prev = location.hash
    // The screen drawn now: with two quick taps the address is already one ahead of it.
    let shown = prev
    let running: { finished: Promise<void>; skipTransition: () => void } | null = null
    // Every screen opens at its top (below); the browser putting an old position back as well only fought that.
    history.scrollRestoration = 'manual'
    const on = (_: unknown, waited = false) => {
      const next = location.hash
      // Its code first, the old screen standing meanwhile: fetched during the change, an empty page flashed before the slide.
      const missing = waited ? undefined : lateScreen(next)
      if (missing) {
        const go = () => location.hash === next && on(null, true)
        void Promise.race([missing.get().catch(() => {}), new Promise((r) => setTimeout(r, 700))]).then(go)
        return
      }
      const dir = navDirection(prev, next)
      prev = next
      const back = cameBack()
      const root = document.documentElement
      // Told now, not once it is drawn: the player's cover keeps the page busy, and Home's glass hung over it meanwhile.
      if (isNativeShell() && /^#\/2\/(player|challenge|fath|ayah|who|khutbah|duas)/.test(next)) {
        glassOff()
        publishChrome(true)
      }
      const apply = (asLeft = back) => {
        leave(shown, scrollY)
        shown = next
        // A screen come back to is as it was left: its rows do not all slide in again (enter.css).
        root.toggleAttribute('data-back', asLeft)
        flushSync(() => {
          setHash(next)
        })
        glassNow()
        arrive(next, back)
      }
      // Screens move the way they relate: deeper slides in from the trailing edge, back returns it,
      // the player rises, pages turn right to left as a mushaf does. Old browsers just switch.
      const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void } }
      const done = wasSlid()
      // In the iPhone app a tab changes at once, as Apple's do: sliding pictures of two screens under its glass flickered.
      const tab = isNativeShell() && (dir === 'left' || dir === 'right') && !/\/(mushaf|recite|hifz)\//.test(shown + next)
      // Out of the reader to a screen with the tab bar: the page fades off a screen that stands there as it was left. No slide:
      // on the owner's iPhone it never showed, and elsewhere Home was built during it, and came in twice.
      const alone = (h: string) => /^(page|player|challenge|fath|ayah|who|khutbah)$/.test(parse(h, 1, 1).name)
      const rd = parse(shown, 1, 1).name === 'page' && !alone(next) ? document.querySelector<HTMLElement>('.sh-main > .rd') : null
      if (rd) {
        const [colour, height] = [paperOf(rd) ?? '', rd.offsetHeight]
        rd.style.gridTemplateRows = getComputedStyle(rd).gridTemplateRows
        glassNow()
        titleOff()
        glassWhenDrawn(FADE)
        apply(true)
        // The iPhone's tab bar is asked back while the reader's own bar still stands, which grows in to it. Not before the
        // screen is built: on a slow phone the two bars lay over each other for all of that time (filmed, 1 January 2027).
        if (isNativeShell()) publishChrome(false)
        fadeOut(rd, colour, height)
        return
      }
      if (tab) {
        // Listen's switch and slider lay across Home's words until Home was drawn. Between Listen's own tabs they stay.
        if (parse(shown, 1, 1).name !== parse(next, 1, 1).name) glassOff()
        glassWhenDrawn()
      }
      if (done || tab || dir === 'stay' || !doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply()
      // Two quick taps overlap: only the latest transition may clear the flag, or the second loses its motion and flashes.
      const mine = `${++turns}`
      root.dataset.nav = dir
      root.dataset.navId = mine
      glassNow()
      // The face on the link and the one at the head of its page are one picture, both ways.
      const flight = face(shown, next, back)
      let giveBack = lend(flight?.from)
      const turn = doc.startViewTransition(() => {
        giveBack()
        apply()
        giveBack = lend(flight?.to())
      })
      // Never longer than this: a transition that hangs leaves its empty picture over the screen.
      running = turn
      // A slide cut short by the next one rejects `ready`: expected, not an error.
      turn.ready.catch(() => {})
      const late = setTimeout(() => turn.skipTransition(), 1500)
      void turn.finished
        .catch(() => {})
        .finally(() => {
          clearTimeout(late)
          giveBack()
          if (running === turn) running = null
          if (root.dataset.navId !== mine) return
          delete root.dataset.nav
          // Sent at once, Home's glass stood over the page before while its slide was still being painted (filmed, 1 January 2027).
          glassWhenDrawn()
        })
    }
    addEventListener('hashchange', on)
    // While screens slide, the browser gives every tap to the page as a whole and nothing answers. The dock and the mini
    // player stand still meanwhile: a tap on them ends the slide and is passed on.
    const early = (e: MouseEvent) => {
      if (!running || !e.isTrusted || e.target !== document.documentElement) return
      const turn = running
      turn.skipTransition()
      void turn.finished.catch(() => {}).then(() => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.sh-dock a, .sh-mini a, .sh-mini button')?.click())
    }
    addEventListener('click', early)
    void loadCatalog().then((all) => {
      nameThem(all)
      setReciters(all)
    })
    void loadPosition().then(setResume)
    // The page each surah starts on, for "Read" and the Mushaf tab: from the 40 kB divisions table, which agrees
    // with the layout on all 114, so starting the app no longer fetches and parses the 2.6 MB layout.
    setFirstPage(new Map(Array.from({ length: 114 }, (_, i) => [i + 1, surahPage(i + 1)])))
    // The layout is wanted the moment a finger lands on anything that opens a page, not before.
    const intent = (e: PointerEvent) => {
      // A recording's row: its host is reached while the finger is still down.
      warm((e.target as Element | null)?.closest?.<HTMLElement>('[data-warm]')?.dataset.warm)
      const to = (e.target as Element | null)?.closest?.('a[href*="/mushaf/"], a[href*="/recite/"], a[href*="/hifz/"]')?.getAttribute('href')
      if (to) warmPage(pageIn(to))
      const link = (e.target as Element | null)?.closest?.('a[href^="#/2/"]')?.getAttribute('href')
      if (link) void lateScreen(link)?.get().catch(() => {})
      if ((e.target as Element | null)?.closest?.('a[href^="#/2/mushaf"], a[href^="#/2/recite"], a[href^="#/2/hifz"], .h-practice, .h-today')) void loadLayout()
    }
    addEventListener('pointerdown', intent, { capture: true, passive: true })
    return () => {
      removeEventListener('hashchange', on)
      removeEventListener('click', early)
      removeEventListener('pointerdown', intent, { capture: true })
    }
  }, [])

  // Once a screen has settled: the hosts of the recordings it lists.
  useEffect(() => {
    const id = setTimeout(() => {
      connect()
      // And the page of the Quran it offers to open first, letters and all.
      const to = document.querySelector('.sh-main a[href^="#/2/mushaf/"]')?.getAttribute('href')
      if (to) warmPage(pageIn(to))
    }, 600)
    return () => clearTimeout(id)
  }, [hash, reciters])

  const byId = useMemo(() => new Map(reciters.map((r) => [r.id, r])), [reciters])
  // Heard for a few words at a time (a mistake's card), clearest first.
  const byWord = useMemo(() => ['qdc-husary', 'qdc-minshawi', 'qdc-afasy', 'qdc-sudais'].flatMap((id) => byId.get(id) ?? []), [byId])
  useEffect(() => {
    if (byId.size) restoreDownloads(byId)
  }, [byId])
  useKeepReading()
  useKeepPrint()
  const people = useMemo(() => buildPeople(reciters), [reciters])
  useEffect(() => {
    if (!people.length || !photosOn()) return
    const id = setTimeout(() => warmFaces([...Object.keys(IMAMS).map((x) => imamPhoto(x)), ...people.flatMap((p) => (p.studio.length && p.photo ? [import.meta.env.BASE_URL + p.photo] : [])), ...Object.keys(IMAMS).map((x) => imamPhoto(x, true))]), 1500)
    return () => clearTimeout(id)
  }, [people])
  const lastSurah = now?.view.surah || (resume?.surah ?? 67)
  // The Mushaf opens where it was left; for a reader who has not opened it yet, at what he is listening to, or the beginning.
  const lastPage = Number(localStorage.getItem(lsKey('v2-last-read'))) || (now && firstPage.get(now.view.surah)) || 1
  const route = parse(hash, lastSurah, lastPage)

  const warmedNext = useRef<unknown>(null)
  const [asked, setAskedState] = useState<number[]>([])
  const askedRef = useRef(asked)
  const setAsked = useCallback((s: number[]) => {
    askedRef.current = s
    setAskedState(s)
    // What was fetched ahead may no longer be next.
    warmedNext.current = null
    const c = current.current
    if (c && engine.current) setNavAvailability(nextOf(c) !== null, engine.current.handlers)
  }, [])
  const nextOf = (c: Now) => askedRef.current[0] ?? neighbour(c.reciter, c.view.surah, 1)
  /** A surah has begun: it leaves the list, and another reciter's list means nothing here. */
  const began = (r: Reciter, surah: number) => {
    const q = askedRef.current
    if (q.length) setAsked(current.current?.reciter.id === r.id ? q.filter((x) => x !== surah) : [])
  }
  const getEngine = () => {
    if (engine.current) return engine.current
    const e = new PlayerEngine()
    const meter = createListenMeter((n) => {
      finish(n)
      const c = current.current
      if (c && !isPrayer(c.reciter.id)) noteEnded(c.reciter.id, n)
    })
    const note = (atOnce: boolean) => {
      const c = current.current
      // Only once the element holds this surah, or a change of track would file the old one's time under the new name.
      if (c && !isPrayer(c.reciter.id) && e.isReady(c.reciter.id, c.view.surah)) noteListening(c.reciter.id, c.view.surah, el.currentTime, el.duration, atOnce)
    }
    const el = e.el
    el.addEventListener('play', () => {
      setPlaying(true)
      closeSounds()
      // A timer that ran out while paused is over: it must not stop what has just been started.
      const s = sleepRef.current
      if (s?.kind === 'time' && Date.now() >= s.until) setSleep(null)
    })
    el.addEventListener('pause', () => {
      setPlaying(false)
      note(true)
    })
    // A skip shows at once, not when its sound has come.
    for (const k of ['seeking', 'seeked']) el.addEventListener(k, () => setPlayTime(el.currentTime, el.duration))
    // The recording before is gone: until the next says how long it is, a drag on the old one's slider set a wrong place in the new
    // one. The place itself stays: a stream picked up again must not send the Mushaf to the surah's first page.
    el.addEventListener('emptied', () => setPlayTime(place.current, 0))
    el.addEventListener('timeupdate', () => {
      // Loading again, the element says 0 before it has anything: that would be kept as the reader's place.
      if (!el.readyState) return
      setPlayTime(el.currentTime, el.duration)
      if (current.current && e.isReady(current.current.reciter.id, current.current.view.surah)) place.current = el.currentTime
      if (!el.paused) note(false)
      if (current.current) meter.tick(current.current.view.surah, el.currentTime)
      // Twenty seconds before the end, open the connection to the next surah and fetch its first bytes,
      // so the follow-on starts without waiting on a cold request.
      const c = current.current
      if (c && el.duration - el.currentTime < 20 && warmedNext.current !== c.view && !el.loop) {
        warmedNext.current = c.view
        const n = nextOf(c)
        const v = n ? buildView(c.reciter, surahMeta).find((x) => x.surah === n) : null
        warm(v?.url)
        if (v) void e.prepareNext(c.reciter.id, v.surah, v.url, v.fallbackUrl)
      }
      // The sleep timer is checked against the clock on every tick, so a throttled background timer cannot miss it.
      const s = sleepRef.current
      if (s?.kind === 'time' && Date.now() >= s.until) {
        sleepRef.current = null
        setSleepState(null)
        e.pause()
      }
    })
    el.addEventListener('loadedmetadata', () => setPlayTime(el.currentTime, el.duration))
    // Follow on to the reciter's next released surah, as the current app does.
    el.addEventListener('ended', () => {
      const c = current.current
      if (c) meter.end(c.view.surah, el.duration)
      if (!c || el.loop) return
      if (sleepRef.current?.kind === 'surah') {
        sleepRef.current = null
        setSleepState(null)
        return
      }
      const n = nextOf(c)
      if (!n) return
      const view = buildView(c.reciter, surahMeta).find((v) => v.surah === n)
      if (!view || !e.isPrepared(c.reciter.id, n)) return void playRef.current(c.reciter, n)
      // Nothing awaited before the sound: a locked iPhone suspends the page in the silence between two surahs.
      e.startPrepared()
      cool()
      began(c.reciter, n)
      current.current = { reciter: c.reciter, view }
      place.current = 0
      setError('')
      setNow(current.current)
      void announce(e, c.reciter, view)
    })
    e.onFollowFailed = () => {
      const c = current.current
      if (c) void playRef.current(c.reciter, c.view.surah)
    }
    el.addEventListener('playing', () => setError(''))
    // The lock screen, headphones and car: the engine registered these actions once; this fills them in.
    e.handlers.current = {
      next: () => {
        const c = current.current
        const n = c && nextOf(c)
        if (c && n) void playRef.current(c.reciter, n)
      },
      prev: () => {
        const c = current.current
        if (!c) return
        // First press restarts the surah; a press near its start goes back one.
        const p = neighbour(c.reciter, c.view.surah, -1)
        if (el.currentTime > 3 || !p) e.seek(0)
        else void playRef.current(c.reciter, p)
      },
      step: (d) => e.seek(Math.max(0, el.currentTime + d * 10)),
      play: () => goOn(),
      pause: () => e.pause(),
      stop: () => e.pause(),
      seek: (sec) => e.seek(sec),
    }
    e.onError = setError
    engine.current = e
    return e
  }

  /** Where the surah on screen was last heard, to go back to if its stream dies. */
  const place = useRef(0)
  /** The place last asked for, in ms. */
  const sought = useRef(0)
  /** Plays on from where it stopped; a surah that never loaded, or whose stream died, is loaded again. */
  const goOn = () => {
    const e = engine.current
    const c = current.current
    if (!e) return
    if (mic.on) mic.stop()
    if (c && !e.isReady(c.reciter.id, c.view.surah)) void playRef.current(c.reciter, c.view.surah, place.current)
    else void e.play()
  }
  quiet.now = () => engine.current?.el.paused === false && engine.current.pause()
  quiet.mute = (on) => void (engine.current && (engine.current.el.muted = on))
  useEffect(() => only(now ? `${now.reciter.id}:${now.view.surah}` : ''), [now])
  /** Tells the lock screen what is playing. */
  const announced = useRef<Now['view'] | null>(null)
  const announce = async (e: PlayerEngine, reciter: Reciter, view: Now['view']) => {
    announced.current = view
    const surah = view.surah
    const artist = view.voiceEn ?? reciter.nameEn
    const place = placeOf(reciter.id)
    const album = place ? `${PLACE_NAME[place]} · Ramadan ${yearOf(reciter.id)}` : (isPrayer(reciter.id) && reciter.mushafEn) || view.nameEn
    updateMetadata(view, artist, import.meta.env.BASE_URL, undefined, album)
    setNavAvailability(nextOf({ reciter, view }) !== null, e.handlers)
    const art = await surahArtwork(view, place ? `SURAH ${surah} · RAMADAN ${yearOf(reciter.id)}` : surah ? `SURAH ${surah}` : album.toUpperCase())
    // Only if this is still the track playing: a quick skip must not get the previous surah's art.
    if (art && announced.current === view) updateMetadata(view, artist, import.meta.env.BASE_URL, [{ src: art, sizes: '512x512', type: 'image/png' }], album)
  }
  const play = useCallback(async (reciter: Reciter, surah: number, startAt = 0) => {
    const view = buildView(reciter, surahMeta).find((v) => v.surah === surah)
    if (!view || !view.released) return
    hushSounds()
    if (mic.on) mic.stop()
    if (!isPrayer(reciter.id)) notePlayed(reciter.id)
    // A prayer takes the player: Continue offers the surah it interrupted, where it was left.
    else if (current.current && !isPrayer(current.current.reciter.id)) void loadPosition().then(setResume)
    place.current = startAt
    sought.current = startAt * 1000
    setError('')
    began(reciter, surah)
    setNow({ reciter, view })
    const e = getEngine()
    e.onError = setError
    // Already warmed (the Continue card): play what is on the element instead of loading it again.
    // The player asks for the bytes itself now; the spare would only compete.
    cool()
    const ready = e.isReady(reciter.id, surah) && e.el.paused
    if (ready && startAt > 0 && Math.abs(e.el.currentTime - startAt) > 1) e.seek(startAt)
    const r = ready ? ({ ok: true } as const) : await e.load(reciter.id, surah, view.url, view.fallbackUrl, startAt)
    if (!r.ok) {
      if (!r.superseded) setError(r.reason)
      return
    }
    // The microphone was opened while it loaded: it would hear the reciter.
    if (mic.on) return
    e.el.loop = loopRef.current
    // Before it sounds: until it is told, iOS shows the page's own title and icon.
    void announce(e, reciter, view)
    await e.play()
  }, [])
  const playRef = useRef(play)
  playRef.current = play
  // Warm the Continue card's surah: its metadata and first bytes arrive before the tap, so the tap only has to play.
  const warmed = useRef(false)
  useEffect(() => {
    if (warmed.current || !resume || now) return
    const r = byId.get(resume.reciterId)
    const view = r && buildView(r, surahMeta).find((v) => v.surah === resume.surah)
    if (!r || !view?.released) return
    warmed.current = true
    // Quietly: a warm-up that fails (offline, a slow host) is not an error the listener asked about.
    const e = getEngine()
    e.onError = null
    // iOS lists it in Control Centre from now on, paused, and can start it from there.
    void announce(e, r, view)
    e.el.addEventListener('play', () => !current.current && announced.current === view && setNow({ reciter: r, view }), { once: true })
    void e.load(r.id, resume.surah, view.url, view.fallbackUrl, resume.seconds).finally(() => (e.onError = setError))
  }, [resume, now, byId])
  const current = useRef(now)
  current.current = now
  /** A row in a list: tapped again, the one playing pauses. */
  const playOrPause = (r: Reciter, s: number) => (now?.reciter.id === r.id && now.view.surah === s ? player.toggle() : void play(r, s))
  const onResume = useCallback((r: Reciter, s: number, sec: number) => void play(r, s, sec), [play])
  /** A surah named without a reciter: by the one playing or last played, or else the first on Home who has it. */
  const playSurah = useCallback(
    (n: number) => {
      const has = (r?: Reciter) => !!r && !isPrayer(r.id) && r.surahs.some((x) => x.surah === n && x.url)
      const r = [current.current?.reciter, resume ? byId.get(resume.reciterId) : undefined, ...HOME_RECITERS.map((id) => byId.get(id))].find(has)
      if (r) void play(r, n)
    },
    [play, byId, resume],
  )
  // The mini player swipes to the next (left) or previous (right) surah, as the arrows in the player do.
  const miniSwipe = useSwipe((d) => {
    const to = d < 0 ? player.near.next : player.near.prev
    if (to && now) void play(now.reciter, to.surah)
  })
  const clock = useCallback(() => {
    const el = engine.current?.el
    // On its way to a word it is at that word: for that quarter of a second no word was lit, and the Mushaf flashed.
    return el?.readyState ? settled(el.currentTime * 1000, sought.current) / 1000 : place.current
  }, [])

  // Stable between ticks and turns, so the memoised screens below truly rest while a recording plays.
  const player: Player = useMemo(() => ({
    now,
    playing,
    clock,
    error,
    play,
    toggle: () => {
      const e = engine.current
      if (!e) return
      if (e.el.paused) goOn()
      else e.pause()
    },
    seek: (s) => {
      const e = engine.current
      if (!e) return
      sought.current = s * 1000
      e.seek(s)
      // At once: a recording opened elsewhere (exact.ts) says where it is only when its sound has come.
      setPlayTime(e.el.currentTime, e.el.duration)
    },
    rate,
    setRate: (r) => {
      engine.current?.setRate(r)
      setRateState(r)
    },
    loop,
    setLoop: (on) => {
      setLoop(on)
      if (on && sleepRef.current?.kind === 'surah') setSleep(null)
    },
    sleep,
    setSleep,
    near: now ? nearOf(now.reciter, now.view.surah, asked[0]) : { prev: null, next: null },
    asked,
    setAsked,
    airplay: 'webkitShowPlaybackTargetPicker' in HTMLMediaElement.prototype ? () => (getEngine().el as unknown as { webkitShowPlaybackTargetPicker: () => void }).webkitShowPlaybackTargetPicker() : undefined,
  }), [asked, setAsked, now, playing, error, rate, loop, sleep, play, clock])

  // Home in the middle (redesign brief, Round 1). Hifz is a mode of Recite, reached from its header.
  const lang = useLang()
  const tabs: Tab[] = [
    { label: t('Home'), id: 'home', href: '#/2' },
    { label: t('Mushaf'), id: 'mushaf', href: `#/2/mushaf/${lastPage}` },
    { label: t('Listen'), id: 'listen', href: '#/2/library' },
    { label: t('Recite'), id: 'recite', href: reciteHref(lastPage) },
    { label: t('Me'), id: 'me', href: '#/2/me' },
  ]
  // The full-screen surfaces (pages, player, challenge) hide the dock, as in the prototype.
  useHeardPlace(player.playing && route.name !== 'page', player.now?.reciter.id, player.now?.view.surah, player.clock)
  const docked = !(route.name === 'page' || route.name === 'player' || route.name === 'challenge' || route.name === 'fath' || route.name === 'ayah' || route.name === 'who' || route.name === 'khutbah')
  const active =
    route.name === 'page'
      ? route.mode === 'read'
        ? 1
        : 3
      : ['library', 'hub', 'ramadan', 'person', 'reciter', 'surah', 'search'].includes(route.name)
        ? 2
        : ['me', 'mistakes', 'settings'].includes(route.name)
          ? 4
          : 0

  // A native wrapper (ios/) draws the dock and the now-playing bar in real Liquid Glass; the web side stands down.
  const native = isNativeShell()
  useEffect(() => applyNativeInsets(), [])
  useEffect(() => (native ? tellPlace() : undefined), [])
  // Before the bars come or go (publishChrome): the shell asks which tab it is going to.
  useEffect(() => {
    if (isNativeShell()) publishTab(tabs[active].id)
  }, [tabs[active].id])
  useEffect(() => {
    if (!isNativeShell()) return
    // Progress is a snapshot at each track or play/pause change, not pushed every frame (as v1 does).
    publishNowPlaying(now ? { surah: now.view.surah, title: t(now.view.nameEn), reciter: error ? t(error) : t(whoOf(now)), artwork: null, playing, progress: playTime().d ? playTime().t / playTime().d : 0 } : null)
  }, [now, playing, lang, error])
  // The player and the challenge own the whole screen; the native bar sinks away as the web one does.
  // So does the reader (owner's samples, 23 December): its own bar has a way Home.
  const onPage = route.name === 'page'
  const welcome = useWelcome()
  const barred = docked && !welcome
  // The mini player stays until it has sunk away: what it last showed, for that long.
  const [mini, setMini] = useState(now)
  if (now && docked && mini !== now) setMini(now)
  // Back from a page or the player it stands as it was left. Coming in again was a flicker: Chrome drops the blur of glass
  // that is fading, and it snapped back at the end.
  const wasAway = useRef(false)
  useLayoutEffect(() => {
    if (docked && wasAway.current) document.querySelector('.sh-mini')?.getAnimations({ subtree: true }).forEach((a) => a.finish())
    wasAway.current = !docked
  }, [docked])
  // Voice following chosen in the welcome comes down behind the app, whichever screen is open.
  useEffect(() => (welcome ? undefined : fetchWantedVoice()), [welcome])
  // Nor does the bar stand over the opening.
  const [opened, setOpened] = useState(() => !document.querySelector('.op:not(.going)'))
  useEffect(() => {
    const done = () => setOpened(true)
    addEventListener('opening-done', done)
    if (!document.querySelector('.op:not(.going)')) done()
    return () => removeEventListener('opening-done', done)
  }, [])
  useEffect(() => publishChrome(!barred || !opened), [barred, opened])
  const [tight, setTight] = useTight(!!now && docked && !native, location.hash)
  useEffect(() => publishTight(tight), [tight])
  useEffect(installNativeGlass, [])
  const forShell = useRef({ tab: () => {}, tabs: () => {}, toggle: () => {}, next: () => {} })
  forShell.current = {
    tab: () => haptic('selection'),
    tabs: () => (haptic('selection'), setTight(false)),
    toggle: () => (haptic('selection'), player.toggle()),
    next: () => {
      haptic('selection')
      if (now && player.near.next) void play(now.reciter, player.near.next.surah)
    },
  }
  useEffect(() => {
    if (!isNativeShell()) return
    const names = ['tab', 'tabs', 'toggle', 'next'] as const
    const on = names.map((n) => [`native-${n}`, () => forShell.current[n]()] as const)
    for (const [n, f] of on) addEventListener(n, f)
    return () => on.forEach(([n, f]) => removeEventListener(n, f))
  }, [])
  useEffect(installTaste, [])
  // The page's own first-frame ground (index.html #boot) steps aside once the app is drawn; the opening lies over both.
  useLayoutEffect(() => document.getElementById('boot')?.remove(), [])
  useEffect(installFeel, [])
  useEffect(installTaps, [])

  return (
    <div className={`v2 shell${docked ? ' docked' : ''}${onPage ? ' on-page' : ''}${barred ? '' : ' no-bar'}${now && docked ? ' has-mini' : ''}${tight ? ' tight' : ''}`}>
      {welcome && (
        <Suspense fallback={null}>
          <Welcome byId={byId} player={player} />
        </Suspense>
      )}
      <main className="sh-main" key={`${lang}${welcome}`} lang={lang} {...(welcome && { inert: '' as unknown as boolean })}>
        {route.name === 'home' && (
          <HomeM reciters={reciters} byId={byId} people={people} resume={resume} onResume={onResume} player={player} open={route.open} />
        )}
        {route.name === 'library' && <Library key={route.surah + (route.place ?? '')} reciters={reciters} surah={route.surah} place={route.place} player={player} />}
        {route.name === 'hub' && <LibraryHubM tab={route.tab} imam={route.imam} people={people} byId={byId} player={player} />}
        {route.name === 'ramadan' && (
          <RamadanPage key={`${route.place}-${route.year}`} place={route.place} year={route.year} imam={route.imam} focus={route.s} people={people} byId={byId} player={player} />
        )}
        {route.name === 'person' && people.find((x) => x.id === route.id) && <PersonPageM person={people.find((x) => x.id === route.id)!} />}
        {route.name === 'person' && people.length > 0 && !people.some((x) => x.id === route.id) && <Missing what="reciter" to="#/2/library" />}
        {route.name === 'reciter' && reciters.length > 0 && !byId.has(route.id) && <Missing what="reciter" to="#/2/library/studio" />}
        {route.name === 'salah' && <SalahPage key={`${route.date ?? 'latest'}/${route.id ?? ''}`} date={route.date} id={route.id} player={player} />}
        {route.name === 'hrpeople' && <HaramainPeople key={route.kind} kind={route.kind} />}
        {route.name === 'imam' && <ImamPage key={route.id} id={route.id} player={player} people={people} />}
        {route.name === 'muadhin' && <MuadhinPage key={route.id} id={route.id} />}
        {route.name === 'live' && <LivePage city={route.city} />}
        {route.name === 'player' && <PlayerScreen player={player} reciters={reciters} pageOf={(s) => firstPage.get(s) ?? null} />}
        {route.name === 'page' && <PageScreen mode={route.mode} page={route.page} player={player} model={byId.get('budair')} byWord={byWord} />}
        {route.name === 'challenge' && <Exam surah={lastSurah} />}
        {route.name === 'ayah' && (
          <Suspense fallback={null}>
            <OneAyah key={`${route.s}:${route.a}`} s={route.s} a={route.a} byId={byId} />
          </Suspense>
        )}
        {route.name === 'khutbah' && (
          <Suspense fallback={null}>
            {route.id ? <KhutbahPlayer key={route.id} id={route.id} /> : <KhutbahList key={String(route.duas)} duas={route.duas} />}
          </Suspense>
        )}
        {route.name === 'who' && (
          <Suspense fallback={null}>
            <Who people={people} />
          </Suspense>
        )}
        {route.name === 'fath' && (
          <Suspense fallback={null}>
            <Fath surah={route.surah ?? lastSurah} />
          </Suspense>
        )}
        {route.name === 'settings' && <SettingsPage byId={byId} at={route.at} />}
        {route.name === 'me' && <MePage />}
        {route.name === 'mistakes' && <Mistakes />}
        {route.name === 'reciter' && byId.get(route.id) && (
          <div className="sh-pad">
            <Back to="#/2/library/studio" />
            <ReciterPage reciter={byId.get(route.id)!} siblings={people.find((p) => p.studio.some((r) => r.id === route.id))?.studio} now={now} playing={playing} onPlay={(s) => playOrPause(byId.get(route.id)!, s)} />
          </div>
        )}
        {route.name === 'surah' && (
          <div className="sh-pad">
            <Back />
            <SurahPage n={route.n} reciters={reciters} now={now} onPlay={(r) => playOrPause(r, route.n)} />
          </div>
        )}
        {route.name === 'search' && <SearchAllM people={people} onPlay={playSurah} />}
      </main>

      {mini && !native && !onPage && (
        <Glass radius={999} className={`sh-mini press${miniSwipe.dir ? ' dragging' : ''}${now && docked ? '' : ' leaving'}`} onAnimationEnd={(e) => e.animationName === 'mini-out' && setMini(null)} {...miniSwipe.handlers}>
          <a className="sh-mini-info" href="#/2/player" aria-label={`Open the player: ${mini.view.nameEn}`}>
            <span className={`sh-mini-tile${isArabic() ? '' : ' num'}`} aria-hidden="true">
              {isArabic() ? <FitAr text={plainAr(mini.view.name)} /> : mini.view.surah}
            </span>
            <span className="sh-mini-text" key={mini.view.surah}>
              <b>{mini.view.nameEn}</b>
              <span>{error || whoOf(mini)}</span>
            </span>
          </a>
          <button className="sh-mini-btn" onClick={player.toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          </button>
          <MiniEdge />
        </Glass>
      )}

      {/* Scrolled down with a recitation on: the bar is its open tab's icon, the mini player and search. The icon opens the bar again. */}
      {mini && !native && !onPage && (
        <>
          <Glass radius={999} className="sh-round sh-round-tab">
            <button className="press" onClick={() => setTight(false)} aria-label="Show the tabs">
              <TabIcon id={tabs[active].id} />
            </button>
          </Glass>
          <Glass radius={999} className="sh-round sh-round-find">
            <a className="press" href="#/2/search" aria-label="Search">
              <SearchIcon />
            </a>
          </Glass>
        </>
      )}

      {/* Kept mounted so the lens can glide to the tab just tapped while the bar slides away, and back again. A native wrapper draws its own glass dock instead. */}
      {!native && <TabBar tabs={tabs} active={active} away={!barred} />}
    </div>
  )
}

/*
 * Screens that never show the clock. The player's time changes about four times a second while a recording
 * plays, and without these every tick re-rendered Home's cards, the library and search as well.
 */
const HomeM = memo(Home)
/** A screen whose code is fetched when it is first wanted. Once here it is drawn at once: `lazy` shows an empty page first even then. */
function later<P extends object>(load: () => Promise<ComponentType<P>>) {
  let here: ComponentType<P> | undefined
  const get = () => load().then((c) => (here = c))
  const Late = lazy(() => get().then((c) => ({ default: c }))) as unknown as ComponentType<P>
  const Screen = (p: P) => {
    // Kept for as long as it stands: changed for the other under it, the screen would begin again.
    const [C] = useState<ComponentType<P>>(() => here ?? Late)
    return <C {...(p as P & JSX.IntrinsicAttributes)} />
  }
  return Object.assign(Screen, { get, ready: () => !!here })
}
const OneAyah = later(() => import('./screens/OneAyah').then((m) => m.OneAyah))
const KhutbahList = later(() => import('./screens/Khutbah').then((m) => m.KhutbahList))
const KhutbahPlayer = later(() => import('./screens/Khutbah').then((m) => m.KhutbahPlayer))
const Who = later(() => import('./screens/Who').then((m) => m.Who))
const Fath = later(() => import('./screens/Fath').then((m) => m.Fath))
/** The screen an address opens, if its code is not here yet. */
function lateScreen(hash: string) {
  const r = parse(hash, 1, 1)
  const s = r.name === 'ayah' ? OneAyah : r.name === 'khutbah' ? (r.id ? KhutbahPlayer : KhutbahList) : r.name === 'who' ? Who : r.name === 'fath' ? Fath : undefined
  return s && !s.ready() ? s : undefined
}
const Welcome = lazy(() => import('./screens/Welcome').then((m) => ({ default: m.Welcome })))
const LibraryHubM = memo(LibraryHub)
const PersonPageM = memo(PersonPage)
const SearchAllM = memo(SearchAll)

/** How far the recording has got: the mini player's own edge fills round from the top left. */
function MiniEdge() {
  const { t, d } = usePlayTime()
  return (
    <svg className="sh-mini-edge" aria-hidden="true">
      <rect pathLength={100} strokeDasharray={`${d ? Math.min(100, (100 * t) / d) : 0} 100`} />
    </svg>
  )
}
