import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSwipe } from './swipe'
import { reciteHref } from './ReciteModes'
import { setThemePref, useThemePref } from './theme'
import { flushSync } from 'react-dom'
import { buildView, getReciters, loadCatalog, surahMeta } from '../catalog/load'
import type { Reciter } from '../catalog/types'
import { loadPosition, type Position } from '../db/prefs'
import { loadLayout } from '../mushaf/data'
import { surahPage } from '../mushaf/divisions'
import { PlayerEngine } from '../player/engine'
import { setNavAvailability, updateMetadata } from '../player/mediaSession'
import { Dock, type DockTab } from './Dock'
import { Glass, GlassProvider, useGlass } from './glass'
import { Sheet } from './Sheet'
import { ReciterPage, SurahPage } from './screens/Browse'
import { LibraryHub, PersonPage, RamadanPage, SearchAll, lastLibTab, notePlayed, setPhotos, usePhotos, type LibTab } from './screens/Find'
import { buildPeople } from './people'
import { setTilt, useTiltSetting } from './tilt'
import { setDailyGoal, usePractice } from './practice'
import { Challenge } from './screens/Challenge'
import { Back, FitAr, ICONS, PLACE_NAME, plainAr, PauseIcon, PlayIcon, placeOf, whoOf, yearOf, type Now, type Player, type Sleep } from './screens/common'
import { surahArtwork } from './nowPlayingArt'
import { applyNativeInsets, haptic, isNativeShell, publishChrome, publishNowPlaying, publishTab } from '../native/shell'
import { ScrollThumb } from './ScrollThumb'
import { Home } from './screens/Home'
import { Library } from './screens/Library'
import { PageScreen, type Mode } from './screens/PageScreen'
import { PlayerScreen } from './screens/PlayerScreen'
import { SalahPage } from './screens/Salah'
import { HaramainHub, HaramainPeople, ImamPage, LivePage, MuadhinPage, cityOf, useCity } from './screens/Haramain'
import { listDownloaded, type SavedEntry } from '../db/audio'
import { getQuota } from '../storage/quota'
import { removeDownload, useDownloads } from './downloads'
import type { City } from './haramain'
import { isPrayer } from './salah'
import type { Place } from '../catalog/mosques'
import './tokens.css'
import './opening.css'
import { Opening } from './Opening'
import { holdUpdatesWhile } from '../pwa'
import { createListenMeter } from './finished'
import { setSounds, soundsOn, unlockSounds } from './sounds'
import './glass.css'
import './shell.css'
import './transitions.css'

/**
 * The Al Mauiza 2.0 shell, at #/2 while it grows beside the current app.
 * Laid out from the prototype (docs/rebuild/prototype). Everything on it is
 * real: the catalogue, saved position, playback and the printed pages.
 */

type Route =
  | { name: 'home' }
  | { name: 'library'; surah: number; place?: Place }
  | { name: 'hub'; tab: LibTab; imam?: string }
  | { name: 'ramadan'; place: Place; year: number; imam?: string; s?: number }
  | { name: 'person'; id: string }
  | { name: 'player' }
  | { name: 'page'; mode: Mode; page: number }
  | { name: 'challenge' }
  | { name: 'reciter'; id: string }
  | { name: 'surah'; n: number }
  | { name: 'search' }
  | { name: 'salah'; date?: string }
  | { name: 'haramain'; city?: City }
  | { name: 'hrpeople'; kind: 'imams' | 'muadhins' }
  | { name: 'imam'; id: string }
  | { name: 'muadhin'; id: string }
  | { name: 'live'; city: City }

const surahOk = (n: number) => n >= 1 && n <= 114
const pageOk = (n: number) => n >= 1 && n <= 604

function parse(hash: string, fallbackSurah: number, fallbackPage: number): Route {
  const [path, query = ''] = hash.replace(/^#\/2\/?/, '').split('?')
  const p = path.split('/')
  const n = Number(p[1])
  const isPlace = (x?: string): x is Place => x === 'makkah' || x === 'madinah'
  if (p[0] === 'library' && (isPlace(p[1]) || p[1] === 'studio'))
    return { name: 'hub', tab: p[1] as LibTab, imam: new URLSearchParams(query).get('imam') ?? undefined }
  if (p[0] === 'library' && !p[1]) return { name: 'hub', tab: lastLibTab() }
  if (p[0] === 'ramadan' && isPlace(p[1]) && Number(p[2])) {
    const q = new URLSearchParams(query)
    return { name: 'ramadan', place: p[1], year: Number(p[2]), imam: q.get('imam') ?? undefined, s: Number(q.get('s')) || undefined }
  }
  if (p[0] === 'person' && p[1]) return { name: 'person', id: decodeURIComponent(p[1]) }
  if (p[0] === 'library')
    return { name: 'library', surah: surahOk(n) ? n : fallbackSurah, place: p[2] === 'makkah' || p[2] === 'madinah' ? p[2] : undefined }
  if (p[0] === 'player') return { name: 'player' }
  if (p[0] === 'mushaf' || p[0] === 'recite' || p[0] === 'hifz')
    return { name: 'page', mode: p[0] === 'mushaf' ? 'read' : (p[0] as Mode), page: pageOk(n) ? n : fallbackPage }
  if (p[0] === 'challenge') return { name: 'challenge' }
  if (p[0] === 'reciters') return { name: 'hub', tab: 'studio' }
  if (p[0] === 'reciter' && p[1]) return { name: 'reciter', id: decodeURIComponent(p[1]) }
  if (p[0] === 'surah' && surahOk(n)) return { name: 'surah', n }
  if (p[0] === 'search') return { name: 'search' }
  if (p[0] === 'salah') return { name: 'salah', date: /^\d{4}-\d{2}-\d{2}$/.test(p[1] ?? '') ? p[1] : undefined }
  if (p[0] === 'haramain' && (p[1] === 'imams' || p[1] === 'muadhins')) return { name: 'hrpeople', kind: p[1] }
  if (p[0] === 'haramain') return { name: 'haramain', city: cityOf(p[1]) }
  if (p[0] === 'imam' && p[1]) return { name: 'imam', id: decodeURIComponent(p[1]) }
  if (p[0] === 'muadhin' && p[1]) return { name: 'muadhin', id: decodeURIComponent(p[1]) }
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
  library: 1,
  reciter: 2,
  haramain: 1,
  hrpeople: 2,
  live: 2,
  imam: 3,
  muadhin: 3,
}

/** How one screen relates to the next, for the transition between them. */
export function navDirection(from: string, to: string): 'push' | 'pop' | 'up' | 'down' | 'next' | 'prev' | 'fade' {
  const a = parse(from, 1, 1)
  const b = parse(to, 1, 1)
  if (b.name === 'player') return 'up'
  if (a.name === 'player') return 'down'
  if (a.name === 'page' && b.name === 'page' && a.mode === b.mode) return b.page > a.page ? 'next' : 'prev'
  const d = DEPTH[b.name] - DEPTH[a.name]
  return d > 0 ? 'push' : d < 0 ? 'pop' : 'fade'
}

/** The reciter's next (or previous) surah that has a recording, or null. */
/** The surahs either side of this one that the reciter has released, for the player's arrows. */
function nearOf(r: Reciter, surah: number): Player['near'] {
  const views = buildView(r, surahMeta).filter((v) => v.released)
  const i = views.findIndex((v) => v.surah === surah)
  const at = (k: number) => (i >= 0 && views[k] ? { surah: views[k].surah, name: views[k].nameEn } : null)
  return { prev: at(i - 1), next: at(i + 1) }
}

function neighbour(r: Reciter, surah: number, dir: 1 | -1): number | null {
  const released = buildView(r, surahMeta)
    .filter((v) => v.released)
    .map((v) => v.surah)
  const i = released.indexOf(surah)
  return i < 0 ? null : (released[i + dir] ?? null)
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
  const [time, setTime] = useState({ t: 0, d: 0 })
  const [error, setError] = useState('')
  const [rate, setRateState] = useState(1)
  const [loop, setLoopState] = useState(false)
  const [sleep, setSleepState] = useState<Sleep>(null)
  const sleepRef = useRef<Sleep>(null)
  const setSleep = (s: Sleep) => {
    sleepRef.current = s
    setSleepState(s)
  }
  const [settings, setSettings] = useState(false)
  const busy = useRef(false)
  busy.current = playing
  useEffect(() => {
    // A new build waits while something plays (and, in pwa.ts, until the app is out of sight).
    holdUpdatesWhile(() => busy.current)
    addEventListener('pointerdown', unlockSounds, { once: true })
    return () => removeEventListener('pointerdown', unlockSounds)
  }, [])

  useEffect(() => {
    let prev = location.hash
    const on = () => {
      const next = location.hash
      const dir = navDirection(prev, next)
      prev = next
      const apply = () => {
        flushSync(() => {
          setHash(next)
          setSettings(false)
        })
        scrollTo({ top: 0 })
      }
      // Screens move the way they relate: deeper slides in from the trailing edge, back returns it,
      // the player rises, pages turn right to left as a mushaf does. Old browsers just switch.
      const doc = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } }
      if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply()
      // Two quick taps overlap: only the latest transition may clear the flag, or the second loses its motion and flashes.
      const root = document.documentElement
      const mine = `${++turns}`
      root.dataset.nav = dir
      root.dataset.navId = mine
      void doc
        .startViewTransition(apply)
        .finished.catch(() => {})
        .finally(() => {
          if (root.dataset.navId === mine) delete root.dataset.nav
        })
    }
    addEventListener('hashchange', on)
    void loadCatalog().then(setReciters)
    void loadPosition().then(setResume)
    // The page each surah starts on, for "Read" and the Mushaf tab: from the 40 kB divisions table, which agrees
    // with the layout on all 114, so starting the app no longer fetches and parses the 2.6 MB layout.
    setFirstPage(new Map(Array.from({ length: 114 }, (_, i) => [i + 1, surahPage(i + 1)])))
    // The layout is wanted the moment a finger lands on anything that opens a page, not before.
    const intent = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.('a[href^="#/2/mushaf"], a[href^="#/2/recite"], a[href^="#/2/hifz"], .h-practice, .h-today')) void loadLayout()
    }
    addEventListener('pointerdown', intent, { capture: true, passive: true })
    return () => {
      removeEventListener('hashchange', on)
      removeEventListener('pointerdown', intent, { capture: true })
    }
  }, [])

  const byId = useMemo(() => new Map(reciters.map((r) => [r.id, r])), [reciters])
  const people = useMemo(() => buildPeople(reciters), [reciters])
  const lastSurah = now?.view.surah ?? resume?.surah ?? 67
  const lastPage = firstPage.get(lastSurah) ?? 1
  const route = parse(hash, lastSurah, lastPage)

  const warmedNext = useRef<unknown>(null)
  const getEngine = () => {
    if (engine.current) return engine.current
    const e = new PlayerEngine()
    const meter = createListenMeter()
    const el = e.el
    el.addEventListener('play', () => setPlaying(true))
    el.addEventListener('pause', () => setPlaying(false))
    el.addEventListener('timeupdate', () => {
      setTime({ t: el.currentTime, d: el.duration })
      if (current.current) meter.tick(current.current.view.surah, el.currentTime)
      // Twenty seconds before the end, open the connection to the next surah and fetch its first bytes,
      // so the follow-on starts without waiting on a cold request.
      const c = current.current
      if (c && el.duration - el.currentTime < 20 && warmedNext.current !== c.view && !el.loop) {
        warmedNext.current = c.view
        const n = neighbour(c.reciter, c.view.surah, 1)
        const v = n ? buildView(c.reciter, surahMeta).find((x) => x.surah === n) : null
        if (v?.url) void fetch(v.url, { headers: { Range: 'bytes=0-262143' } }).catch(() => {})
      }
      // The sleep timer is checked against the clock on every tick, so a throttled background timer cannot miss it.
      const s = sleepRef.current
      if (s?.kind === 'time' && Date.now() >= s.until) {
        sleepRef.current = null
        setSleepState(null)
        e.pause()
      }
    })
    el.addEventListener('loadedmetadata', () => setTime({ t: el.currentTime, d: el.duration }))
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
      const n = neighbour(c.reciter, c.view.surah, 1)
      if (n) void playRef.current(c.reciter, n)
    })
    // The lock screen, headphones and car: the engine registered these actions once; this fills them in.
    e.handlers.current = {
      next: () => {
        const c = current.current
        const n = c && neighbour(c.reciter, c.view.surah, 1)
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
      play: () => void e.play(),
      pause: () => e.pause(),
      stop: () => e.pause(),
      seek: (sec, fast) => e.seek(sec, fast),
    }
    e.onError = setError
    engine.current = e
    return e
  }

  const play = useCallback(async (reciter: Reciter, surah: number, startAt = 0) => {
    const view = buildView(reciter, surahMeta).find((v) => v.surah === surah)
    if (!view || !view.released) return
    if (!reciter.id.startsWith('salah-')) notePlayed(reciter.id)
    setError('')
    setNow({ reciter, view })
    const e = getEngine()
    e.onError = setError
    // Already warmed (the Continue card): play what is on the element instead of loading it again.
    const r = e.isReady(reciter.id, surah) && e.el.paused ? ({ ok: true } as const) : await e.load(reciter.id, surah, view.url, view.fallbackUrl, startAt)
    if (!r.ok) {
      if (!r.superseded) setError(r.reason)
      return
    }
    e.el.loop = loop
    await e.play()
    const artist = view.voiceEn ?? reciter.nameEn
    const place = placeOf(reciter.id)
    const album = place ? `${PLACE_NAME[place]} · Ramadan ${yearOf(reciter.id)}` : (isPrayer(reciter.id) && reciter.mushafEn) || view.nameEn
    updateMetadata(view, artist, import.meta.env.BASE_URL, undefined, album)
    setNavAvailability(neighbour(reciter, surah, 1) !== null, e.handlers)
    const art = await surahArtwork(view, place ? `SURAH ${surah} · RAMADAN ${yearOf(reciter.id)}` : `SURAH ${surah}`)
    // Only if this is still the track playing: a quick skip must not get the previous surah's art.
    if (art && current.current?.view === view) updateMetadata(view, artist, import.meta.env.BASE_URL, [{ src: art, sizes: '512x512', type: 'image/png' }], album)
  }, [loop])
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
    void e.load(r.id, resume.surah, view.url, view.fallbackUrl, resume.seconds).finally(() => (e.onError = setError))
  }, [resume, now, byId])
  const current = useRef(now)
  current.current = now
  const onResume = useCallback((r: Reciter, s: number, sec: number) => void play(r, s, sec), [play])
  const openSettings = useCallback(() => setSettings(true), [])
  // The mini player swipes to the next (left) or previous (right) surah, as the arrows in the player do.
  const miniSwipe = useSwipe((d) => {
    const to = d < 0 ? player.near.next : player.near.prev
    if (to && now) void play(now.reciter, to.surah)
  })
  const clock = useCallback(() => engine.current?.el.currentTime ?? 0, [])

  const player: Player = {
    now,
    playing,
    time,
    clock,
    error,
    play,
    toggle: () => {
      const e = engine.current
      if (!e) return
      if (e.el.paused) void e.play()
      else e.pause()
    },
    seek: (s) => engine.current?.seek(s),
    rate,
    setRate: (r) => {
      engine.current?.setRate(r)
      setRateState(r)
    },
    loop,
    setLoop: (on) => {
      if (engine.current) engine.current.el.loop = on
      setLoopState(on)
    },
    sleep,
    setSleep,
    near: now ? nearOf(now.reciter, now.view.surah) : { prev: null, next: null },
  }

  // Home in the middle (redesign brief, Round 1). Hifz is a mode of Recite, reached from its header.
  const tabs: DockTab[] = [
    { label: 'Mushaf', href: `#/2/mushaf/${lastPage}`, d: ICONS.Mushaf },
    { label: 'Listen', href: '#/2/library', d: ICONS.Listen },
    { label: 'Home', href: '#/2', d: ICONS.Home },
    { label: 'Haramain', href: '#/2/haramain', d: ICONS.Haramain },
    { label: 'Recite', href: reciteHref(lastPage), d: ICONS.Recite },
  ]
  // The full-screen surfaces (pages, player, challenge) hide the dock, as in the prototype.
  const docked = !(route.name === 'page' || route.name === 'player' || route.name === 'challenge')
  const active =
    route.name === 'page'
      ? route.mode === 'read'
        ? 0
        : 4
      : ['library', 'hub', 'ramadan', 'person', 'reciter', 'surah', 'search'].includes(route.name)
        ? 1
        : ['haramain', 'hrpeople', 'imam', 'muadhin', 'live', 'salah'].includes(route.name)
          ? 3
          : 2

  // A native wrapper (ios/) draws the dock and the now-playing bar in real Liquid Glass; the web side stands down.
  const native = isNativeShell()
  useEffect(() => applyNativeInsets(), [])
  useEffect(() => {
    if (isNativeShell()) publishTab(tabs[active].label.toLowerCase())
  }, [active, tabs])
  useEffect(() => {
    if (!isNativeShell()) return
    // Progress is a snapshot at each track or play/pause change, not pushed every frame (as v1 does).
    publishNowPlaying(now ? { surah: now.view.surah, title: now.view.nameEn, reciter: whoOf(now), artwork: null, playing, progress: time.d ? time.t / time.d : 0 } : null)
  }, [now, playing])
  // The player and the challenge own the whole screen; the native bar sinks away as the web one does.
  // The Mushaf keeps the bar (owner, 10 Dec): only tap-to-read hides it, from PageScreen.
  const onPage = route.name === 'page'
  useEffect(() => publishChrome(!docked && !onPage), [docked, onPage])
  // Apple's selection tick, once, for every control that picks: tabs, segments, switches, options and slider detents.
  useEffect(() => {
    const PICK = '[role="tab"], [role="switch"], [role="radio"], [aria-pressed], input[type="checkbox"]:not([data-tick]), input[type="radio"]'
    const click = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(PICK)) haptic('selection')
    }
    const slide = (e: Event) => {
      const r = e.target as HTMLInputElement
      // Detents only: a continuous scrubber would buzz on every pixel.
      if (r.type === 'range' && (+r.max - +r.min) / (+r.step || 1) <= 12) haptic('selection')
    }
    document.addEventListener('click', click, true)
    document.addEventListener('input', slide, true)
    return () => {
      document.removeEventListener('click', click, true)
      document.removeEventListener('input', slide, true)
    }
  }, [])

  return (
    <div className={`v2 shell${docked ? ' docked' : ''}${onPage ? ' on-page' : ''}${now && docked ? ' has-mini' : ''}`}>
      <Opening />
      <main className="sh-main">
        {route.name === 'home' && (
          <HomeM reciters={reciters} byId={byId} people={people} resume={resume} onResume={onResume} onSettings={openSettings} player={player} />
        )}
        {route.name === 'library' && <Library key={route.surah + (route.place ?? '')} reciters={reciters} surah={route.surah} place={route.place} player={player} />}
        {route.name === 'hub' && <LibraryHubM tab={route.tab} imam={route.imam} people={people} byId={byId} />}
        {route.name === 'ramadan' && (
          <RamadanPage key={`${route.place}-${route.year}`} place={route.place} year={route.year} imam={route.imam} focus={route.s} people={people} byId={byId} player={player} />
        )}
        {route.name === 'person' && people.find((x) => x.id === route.id) && <PersonPageM person={people.find((x) => x.id === route.id)!} />}
        {route.name === 'salah' && <SalahPage key={route.date ?? 'latest'} date={route.date} player={player} />}
        {route.name === 'haramain' && <HaramainHub key={route.city ?? ''} city={route.city} player={player} />}
        {route.name === 'hrpeople' && <HaramainPeople key={route.kind} kind={route.kind} />}
        {route.name === 'imam' && <ImamPage key={route.id} id={route.id} player={player} people={people} />}
        {route.name === 'muadhin' && <MuadhinPage key={route.id} id={route.id} />}
        {route.name === 'live' && <LivePage city={route.city} />}
        {route.name === 'player' && <PlayerScreen player={player} reciters={reciters} pageOf={(s) => firstPage.get(s) ?? null} />}
        {route.name === 'page' && <PageScreen mode={route.mode} page={route.page} player={player} model={byId.get('budair')} />}
        {route.name === 'challenge' && <Challenge surah={lastSurah} />}
        {route.name === 'reciter' && byId.get(route.id) && (
          <div className="sh-pad">
            <Back to="#/2/library/studio" />
            <ReciterPage reciter={byId.get(route.id)!} siblings={people.find((p) => p.studio.some((r) => r.id === route.id))?.studio} now={now} playing={playing} onPlay={(s) => void play(byId.get(route.id)!, s)} />
          </div>
        )}
        {route.name === 'surah' && (
          <div className="sh-pad">
            <Back />
            <SurahPage n={route.n} reciters={reciters} now={now} onPlay={(r) => void play(r, route.n)} />
          </div>
        )}
        {route.name === 'search' && <SearchAllM people={people} />}
      </main>

      {now && docked && !native && (
        <Glass radius={30} className={`sh-mini press${miniSwipe.dx ? ' dragging' : ''}`} style={{ translate: `${miniSwipe.dx}px 0` }} {...miniSwipe.handlers}>
          <a className="sh-mini-info" href="#/2/player" aria-label={`Open the player: ${now.view.nameEn}`}>
            <span className="sh-mini-tile" dir="rtl" aria-hidden="true">
              <FitAr text={plainAr(now.view.name)} />
            </span>
            <span className="sh-mini-text">
              <b>{now.view.nameEn}</b>
              <span>{error || whoOf(now)}</span>
            </span>
          </a>
          <button className="sh-mini-btn" onClick={player.toggle} aria-label={playing ? 'Pause' : 'Play'}>
            <svg className="sh-mini-ring" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="2.5" />
              <circle cx="22" cy="22" r="20" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(time.d ? Math.min(1, time.t / time.d) : 0) * 125.66} 125.66`} transform="rotate(-90 22 22)" />
            </svg>
            {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          </button>
        </Glass>
      )}

      {/* Kept mounted so the lens can glide to the tab just tapped while the bar slides away, and back again. A native wrapper draws its own glass dock instead. */}
      {!native && <Dock tabs={tabs} active={active} className={`sh-dock${docked || onPage ? '' : ' away'}`} />}
      {route.name !== 'page' && <ScrollThumb />}
      {settings && <Settings byId={byId} onClose={() => setSettings(false)} />}
    </div>
  )
}

/*
 * Screens that never show the clock. The player's time changes about four times a second while a recording
 * plays, and without these every tick re-rendered Home's cards, the library and search as well.
 */
const HomeM = memo(Home)
const LibraryHubM = memo(LibraryHub)
const PersonPageM = memo(PersonPage)
const SearchAllM = memo(SearchAll)

/** A titled group of rows, as iOS's inset grouped lists. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="st-group">
      <h3 className="st-h">{title}</h3>
      <div className="st-list">{children}</div>
    </section>
  )
}
function Seg<T extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <div className="st-row">
      <span className="st-label">{label}</span>
      <div className="sh-seg2" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(([v, text]) => (
          <button key={String(v)} className={`press${value === v ? ' on' : ''}`} aria-pressed={value === v} onClick={() => onPick(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}
const mb = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`)

/** Saved recitations on this device: a storage meter, then each reciter with what he takes and a way to remove it. */
function Downloads({ byId }: { byId: Map<string, Reciter> }) {
  const gen = useDownloads()
  const [list, setList] = useState<SavedEntry[] | null>(null)
  const [free, setFree] = useState(0)
  const [err, setErr] = useState('')
  const [again, setAgain] = useState(0)
  useEffect(() => {
    let on = true
    setErr('')
    Promise.all([listDownloaded(), getQuota()]).then(
      ([l, q]) => {
        if (!on) return
        setList(l.filter((x) => !x.partial))
        setFree(q.free)
      },
      () => on && setErr("Could not read this device's storage."),
    )
    return () => {
      on = false
    }
  }, [gen, again])
  if (err)
    return (
      <div className="st-row">
        <span className="st-note" role="alert">
          {err}{' '}
          <button className="fd-clear press" onClick={() => setAgain((n) => n + 1)}>
            Try again
          </button>
        </span>
      </div>
    )
  if (!list)
    return (
      <div className="st-row" role="status" aria-label="Checking downloads">
        <span className="st-skel" />
        <span className="st-skel short" />
      </div>
    )
  const by = new Map<string, SavedEntry[]>()
  for (const e of list) by.set(e.reciterId, [...(by.get(e.reciterId) ?? []), e])
  const used = list.reduce((n, e) => n + e.bytes, 0)
  return (
    <>
      <div className="st-row">
        <span className="st-label">
          {list.length ? `${mb(used)} in ${list.length} ${list.length === 1 ? 'surah' : 'surahs'}` : 'Nothing saved yet'}
          {free > 0 && <span className="st-sub"> · {mb(free)} free</span>}
        </span>
        <span className="st-meter" role="meter" aria-label="Space used by saved recitations" aria-valuenow={used} aria-valuemin={0} aria-valuemax={used + free}>
          <i style={{ width: `${used + free ? Math.max(used ? 1.5 : 0, (used / (used + free)) * 100) : 0}%` }} />
        </span>
        {!list.length && <span className="st-note">In the player, the arrow at the top right saves a surah for listening offline.</span>}
      </div>
      {[...by].map(([id, es]) => (
        <div key={id} className="st-row st-line">
          <span className="st-label">
            {byId.get(id)?.nameEn ?? id}
            <span className="st-sub">
              {es.length} {es.length === 1 ? 'surah' : 'surahs'} · {mb(es.reduce((n, e) => n + e.bytes, 0))}
            </span>
          </span>
          <button
            className="st-remove press"
            onClick={() => {
              if (confirm(`Remove ${es.length} saved ${es.length === 1 ? 'surah' : 'surahs'} by ${byId.get(id)?.nameEn ?? id}?`)) void Promise.all(es.map((e) => removeDownload(id, e.surah)))
            }}
          >
            Remove
          </button>
        </div>
      ))}
    </>
  )
}

function Settings({ onClose, byId }: { onClose: () => void; byId: Map<string, Reciter> }) {
  const { mode, setMode } = useGlass()
  const photos = usePhotos()
  const tilt = useTiltSetting()
  const { goal } = usePractice()
  const themePref = useThemePref()
  const [sounds, setSoundsShown] = useState(soundsOn)
  const [city, setCity] = useCity()
  return (
    <Sheet label="Settings" onClose={onClose}>
      <h2 className="h-h2">Settings</h2>
      <Group title="Appearance">
        <Seg label="Theme" value={themePref} options={[['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']] as const} onPick={setThemePref} />
        <Seg label="Glass" value={mode === 'auto' ? 'auto' : 'C'} options={[['auto', 'Automatic'], ['C', 'Solid']] as const} onPick={(m) => setMode(m)} />
        <Seg label="Reciter photos" value={photos} options={[[true, 'Show'], [false, 'Hide']] as const} onPick={setPhotos} />
      </Group>
      <Group title="Sounds">
        <Seg label="Opening and mistake sounds" value={sounds} options={[[true, 'On'], [false, 'Off']] as const} onPick={(on) => (setSounds(on), setSoundsShown(on))} />
      </Group>
      <Group title="Haramain">
        <Seg label="Home and the Haramain tab open on" value={city} options={[['mk', 'Makkah'], ['md', 'Madinah']] as const} onPick={setCity} />
        <Seg label="Haramain cards move with the phone" value={tilt} options={[[true, 'On'], [false, 'Off']] as const} onPick={(on) => void setTilt(on)} />
      </Group>
      <Group title="Practice">
        <Seg label="Daily goal, pages recited" value={goal} options={[[0, 'Off'], [1, '1'], [2, '2'], [5, '5']] as const} onPick={setDailyGoal} />
      </Group>
      <Group title="Downloads">
        <Downloads byId={byId} />
      </Group>
      <a className="sh-sheet-link press" href={import.meta.env.BASE_URL}>
        Open the current app
      </a>
    </Sheet>
  )
}
