import { useArrivals } from '../arrive'
import { Lens, LensOn } from '../Lens'
import { haptic } from '../../native/shell'
import { usePlayTime } from '../playTime'
import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent, type ReactNode } from 'react'
import { surahSeconds } from '../../catalog/mosques'
import { placeRoute, voicesOf } from '../people'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import { juzOfPage, surahOfPage, surahPage } from '../../mushaf/divisions'
import { useBookmarks } from '../bookmarks'
import { HOME_RECITERS } from '../../catalog/home'
import { lsKey, lsPut } from '../../storage/ns'
import {
  CITY_NAME,
  CITY_PLACE,
  IMAMS,
  MOSQUE_AR,
  hhmm,
  hijriLabel,
  imamPhoto,
  isFriday,
  awaited,
  latestOf,
  passageOf,
  profileOf,
  profileOfReciter,
  recPrayers,
  secondsTo,
  shortName,
  skyOf,
  remembered,
  todayStrip,
  until,
  useHaramain,
  useMinute,
  type City,
} from '../haramain'
import { HaramainScene } from '../HaramainScene'
import { isPrayer, prayerName } from '../salah'
import type { Scene } from '../scene'
import { prayerPulse, type World } from '../sceneGeometry'
import { DOORS, type Door } from '../mark'
import { useFinished } from '../finished'
import { CityDay, Face, dayShort, useCity, usePlayRec } from './Haramain'
import { readPlayed, usePhotos } from './Find'
import { FitAr, fmt, meta, Name, plainAr, PauseIcon, PlayIcon, placeOf, yearOf, type Player } from './common'
import { LAST_PRACTICE_KEY, LAST_READ_KEY } from './PageScreen'
import { Sheet } from '../Sheet'
import { Seg } from './settingsParts'
import { setDailyGoal, usePractice } from '../practice'
import { Rings } from './Rings'
import { KeptSurahs, RamadanNights } from './HomePanels'
import { useHiddenPanels } from '../homePanels'
import { t } from '../words'
import '../haramain.css'

/** Where Home can stand: the mark, whose parts open the Quran and Hifz, then the three places to listen. */
export type Stop = 'mz' | 'mk' | 'md' | 'st'
const WORLDS: Stop[] = ['mz', 'mk', 'md', 'st']
const WORLD_NAME: Record<Exclude<Stop, 'mz'>, string> = { mk: 'Makkah', md: 'Madinah', st: 'Studio' }
const WORLD_AR: Partial<Record<World, string>> = { ...MOSQUE_AR, st: 'تسجيلات الأستوديو' }
/** The three scenes the studio can stand before. */
const SCENES: { id: Extract<World, 'st' | 'hi' | 'sk'>; name: string }[] = [
  { id: 'st', name: 'The Makkah Gate' },
  { id: 'hi', name: 'The Cave of Hira' },
  { id: 'sk', name: 'A star for each surah' },
]
const SCENE_KEY = lsKey('v2-studio-scene')

// The app always opens on the mark; after that Home is as it was left.
let stop: Stop = 'mz'

/** The mark, Makkah, Madinah or the studio recordings: the mosque is shared with the Haramain pages, the rest is Home's own. */
export function useWorld(open?: City): [Stop, City, (w: Stop) => void] {
  const [city, setCity] = useCity(open)
  const [at, setAt] = useState(() => (stop = open ?? stop))
  return [
    // The Haramain pages may have changed the mosque since.
    at === 'mk' || at === 'md' ? city : at,
    city,
    (w) => {
      stop = w
      setAt(w)
      if (w === 'mk' || w === 'md') setCity(w)
    },
  ]
}

// The panels rise into place the first time Home opens, and are simply there on every return.

/**
 * Home's top: the live scene of the chosen place with what is worth hearing now, then the surah left half heard,
 * the day's five prayers and who leads them, the latest recording and the live streams, and the Taraweeh archive.
 * Everything comes from one feed and the computed prayer times; a panel with nothing real to
 * show is left out.
 */
let cameIn = false

export function Sanctuary({
  player,
  reciters,
  byId,
  resume,
  onResume,
  world,
  city,
  onWorld,
  onMap,
}: {
  player: Player
  reciters: Reciter[]
  byId: Map<string, Reciter>
  resume: Position | null
  onResume: (r: Reciter, surah: number, seconds: number) => void
  world: Stop
  city: City
  onWorld: (w: Stop) => void
  onMap: () => void
}) {
  const { feed, error } = useHaramain()
  // Until the feed answers, what it last said: the play button is there from the first frame.
  const [last] = useState(remembered)
  const known = feed ?? last
  const now = useMinute()
  const strip = todayStrip(known, city, now)
  const due = awaited(strip.slots)
  const latest = latestOf(known, city)
  const rp = usePlayRec(player)
  const lastBegan = [...strip.slots].reverse().find((x) => x.state === 'past')
  const sinceLast = lastBegan ? strip.minute - lastBegan.time : 99
  const scene = useRef<Scene | null>(null)
  const [door, setDoor] = useState<Door | null>(null)
  const [journey, setJourney] = useState(false)
  const pick = (w: Stop) => {
    if (w !== world) haptic('light')
    setDoor(null)
    onWorld(w)
  }
  const [studioScene, setStudioScene] = useState(() => SCENES.find((s) => s.id === localStorage.getItem(SCENE_KEY)) ?? SCENES[0])
  // Home come back to is as it was left: its headline comes in the first time, and when the place changes.
  const calm = useRef(cameIn)
  const placed = useRef(world)
  if (placed.current !== world) calm.current = false
  useEffect(() => void (cameIn = true), [])
  const asLeft = calm.current ? ' here' : ''
  const isMark = world === 'mz'
  const shown = world === 'st' ? studioScene.id : world
  const finished = useFinished()
  const nextScene = () => {
    const s = SCENES[(SCENES.indexOf(studioScene) + 1) % SCENES.length]
    lsPut(SCENE_KEY, s.id)
    haptic('light')
    setStudioScene(s)
  }
  const pages = lastPages()
  const enter = (d: Door) => {
    haptic('light')
    if (d === 'mp') return onMap()
    location.hash = { rc: `#/2/recite/${pages.recite}`, ex: '#/2/challenge', hf: `#/2/hifz/${pages.hifz ?? pages.read}`, rd: `#/2/mushaf/${pages.read}` }[d]
  }
  const hold = (d: Door | null) => {
    if (d && d !== door) haptic('selection')
    setDoor(d)
  }
  const drag = useDrag(world, pick, scene, (w) => (w === 'st' ? studioScene.id : w), hold, enter)
  const sky = skyOf(strip.date, strip.minute, city)
  const panels = useRef<HTMLDivElement>(null)
  useArrivals(panels)

  const studio = studioOf(reciters)
  const first = studio.find((r) => r.surahs.some((s) => s.surah === 1 && s.url))
  const firstOn = !!first && player.now?.reciter.id === first.id
  const isStudio = world === 'st'
  const place = CITY_PLACE[city]
  // Each tab offers only its own recordings.
  const here = new Map([...byId].filter(([id]) => placeOf(id) === (isStudio ? null : place)))
  const hidden = useHiddenPanels()

  return (
    <div ref={panels} className="hr hs" data-city={isMark ? 'mk' : world} data-mark={isMark ? '' : undefined} style={{ '--dir': 1 } as CSSProperties}>
      <section className="hs-stage hr-hero-scene" aria-label={isMark ? 'Al Mau\'iza' : isStudio ? 'Studio recordings' : `${CITY_NAME[city]} now`} {...drag}>
        {!isMark && <span className="hs-sky" data-sky={isStudio ? 'studio' : sky} aria-hidden="true" />}
        <HaramainScene
          world={shown}
          finished={finished}
          place="hero"
          player={player}
          handle={scene}
          foot={330}
          pulse={(t) => (isStudio || isMark ? 0 : prayerPulse(strip.next.wait, sinceLast, t))}
        />
        {isMark && <Doors scene={scene} onHold={hold} onEnter={enter} />}
        <div className="hs-words">
          <div className="hs-pick">
            <div className="hr-toggle hs-toggle" data-glass-host="" role="radiogroup" aria-label="Recordings from">
              <Lens value={world} />
              {WORLDS.map((w) => (
                <button key={w} role="radio" aria-label={w === 'mz' ? 'Quran and Hifz' : undefined} aria-checked={world === w} className={world === w ? 'on' : ''} onClick={() => pick(w)}>
                  {world === w && <LensOn />}
                  {w === 'mz' ? <MarkIcon /> : WORLD_NAME[w]}
                </button>
              ))}
            </div>
            {isMark ? (
              <span className="hs-name" role="img" aria-label="Al Mau'iza" />
            ) : (
              <span className={`hr-ar${asLeft}`} dir="rtl" lang="ar" key={world}>
                {WORLD_AR[world]}
              </span>
            )}
          </div>
          <h1 className={`hs-title${asLeft}`} key={world}>
            {isMark ? (door ? DOOR[door].title : 'Read, Recite and Memorise the Quran') : isStudio ? 'The Whole Quran, Recorded in the Studio' : `Prayer by Prayer, From ${CITY_NAME[city]}`}
          </h1>
          <div className="hs-do">
            {isMark ? (
              <>
                {pages.hifz ? (
                  <a className="hs-go press" href={`#/2/hifz/${pages.hifz}`}>
                    Continue Hifz, page {pages.hifz}
                  </a>
                ) : (
                  <button className="hs-go press" onClick={() => setJourney(true)}>
                    Start Hifz journey
                  </button>
                )}
                <a className="hr-live press" href={`#/2/mushaf/${pages.read}`}>
                  Read, page {pages.read}
                </a>
              </>
            ) : isStudio
              ? first && (
                  <Hear on={firstOn && player.playing} heard={firstOn} url={first.surahs[0]?.url} onClick={() => (firstOn ? player.toggle() : void player.play(first, 1))} title={meta(1).nameEn} sub={<Name text={first.nameEn} />} />
                )
              : !latest
                ? !feed && !error && <HearSoon />
                : (
                  <Hear
                    key={latest.id}
                    on={rp.on(latest) && player.playing}
                    heard={rp.on(latest)}
                    url={rp.url(latest)}
                    onClick={() => {
                      if (!rp.on(latest)) scene.current?.ring()
                      rp.play(latest)
                    }}
                    title={`${prayerName(latest.p)}, ${dayShort(latest.d)}`}
                    sub={
                      <>
                        {shortName(latest.parts[0]?.im ?? latest.im[0])}
                        {latest.s.length > 0 && <span className="hs-psg"> · {passageOf(latest.s)}</span>}
                      </>
                    }
                  />
                )}
            {!isStudio && !isMark && (
              <a className="hr-live press" href={`#/2/live/${place}`} aria-label={`Watch ${CITY_NAME[city]} live`}>
                <i className="hr-dot" aria-hidden="true" />
                Live
              </a>
            )}
          </div>
          {isStudio && (
            <p className="hs-now hs-scene">
              <button className="press" onClick={nextScene} aria-label={`Scene: ${studioScene.name}. Show the next one`}>
                <span aria-hidden="true">
                  {SCENES.map((x) => (
                    <i key={x.id} className={x === studioScene ? 'on' : ''} />
                  ))}
                </span>
                {studioScene.name}
                {studioScene.id === 'sk' && ` · ${finished.size} of 114 lit`}
              </button>
            </p>
          )}
          {isMark && <p className="hs-now">{door ? DOOR[door].text : 'Hold any part of the logo to see where it leads.'}</p>}
          {!isStudio && !isMark && (
            <p className="hs-now">
              {strip.next.name} {t('in {n}', { n: '' })}<Countdown wait={strip.next.wait} time={strip.slots.find((s) => s.state === 'next')?.time} /> · <span style={{ whiteSpace: 'nowrap' }}>{hijriLabel(strip.date)}</span>
              {strip.next.imam && IMAMS[strip.next.imam] && <>&nbsp;· {shortName(strip.next.imam)} leads</>}
            </p>
          )}
        </div>
      </section>
      {/* Beneath the scene, not in it: arriving with the feed, it pushed everything above it up. */}
      {!isStudio && !isMark && feed && due && (
        <p className="hs-now hs-due" role="status">
          {due.name} was prayed at {hhmm(due.time)} there. Its recording shows here as soon as it is posted.
        </p>
      )}

      {!isMark && <Filling player={player} byId={here} resume={resume} onResume={onResume} />}
      {!isMark && !hidden.has('kept') && <KeptSurahs byId={here} player={player} except={resume ? `${resume.reciterId}:${resume.surah}` : ''} onResume={onResume} />}

      {journey && <Journey onClose={() => setJourney(false)} />}
      {isMark ? null : isStudio ? (
        <section className="hs-sec" aria-label="Studio recordings">
          <h2 className="hs-h2">
            Every reciter <a href="#/2/library/studio">See all {studio.length}</a>
          </h2>
          <ul className="hs-studio">
            {studio.slice(0, 18).map((r) => (
              <StudioCard key={r.id} r={r} quiet={!player.playing} />
            ))}
          </ul>
        </section>
      ) : (
        <>
          <RamadanNights key={city} city={city} place={place} />
          {!hidden.has('latest') && <Bento key={'bento' + city} city={city} feed={feed} player={player} />}
          <CityDay key={'day' + city} city={city} player={player} />
          {!hidden.has('taraweeh') && <section key={'archive' + city} className="hs-sec" aria-label="Taraweeh archive">
            <h2 className="hs-h2">
              Taraweeh in {CITY_NAME[city]} <a href={`#/2/library/${place}`}>The archive</a>
            </h2>
            <Rings key={place} place={place} has={(y) => byId.has(`${placeRoute(place)}-${y}`)} />
          </section>}
        </>
      )}
    </div>
  )
}

const DOOR: Record<Door, { name: string; title: string; text: string }> = {
  rc: { name: 'Recite', title: 'Recite to the Page', text: 'Read aloud and each word is followed as you say it.' },
  ex: { name: 'Hifz exam', title: 'Take a Hifz Exam', text: 'Questions answered from memory.' },
  hf: { name: 'Hifz', title: 'Recite From Memory', text: 'The words are hidden until you say them.' },
  rd: { name: 'Read', title: 'Read the Mushaf', text: 'Page by page, from where you stopped.' },
  mp: { name: 'Hifz map', title: 'Your Memorisation Map', text: 'Pages recited, and those due again.' },
}
const DOOR_ORDER: Door[] = ['rd', 'hf', 'rc', 'ex', 'mp']

/** The page last read, and those last recited or memorised here. */
function lastPages() {
  const read = Number(localStorage.getItem(LAST_READ_KEY)) || 1
  let p: { mode?: string; page?: number } | null = null
  try {
    p = JSON.parse(localStorage.getItem(LAST_PRACTICE_KEY) ?? 'null')
  } catch {
    // A damaged note counts as none.
  }
  const page = p?.page && p.page >= 1 && p.page <= 604 ? p.page : null
  return { read, recite: p?.mode === 'recite' && page ? page : read, hifz: p?.mode === 'hifz' ? page : null }
}

const MarkIcon = () => (
  <svg width="27" height="21" viewBox="0 0 54 42" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M27 12C19 3 5 1 4 12L3 36c8-3 17-2 24 4 7-6 16-7 24-4L50 12C49 1 35 3 27 12zm0 0v28" />
  </svg>
)

/** The mark's parts as buttons. Nothing is written on it (owner): the headline names the part that is held. */
function Doors({ scene, onHold, onEnter }: { scene: MutableRefObject<Scene | null>; onHold: (d: Door | null) => void; onEnter: (d: Door) => void }) {
  const el = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ x: number; y: number; k: number } | null>(null)
  useEffect(() => {
    const host = el.current
    if (!host) return
    // After the scene has measured the same box.
    const ro = new ResizeObserver(() => requestAnimationFrame(() => setAt(scene.current?.mark() ?? { x: host.clientWidth / 2, y: host.clientHeight * 0.32, k: Math.min(170, host.clientWidth * 0.42) })))
    ro.observe(host)
    // The scene starts after the slide that brought this screen (HaramainScene.tsx).
    const ready = () => setAt((was) => scene.current?.mark() ?? was)
    addEventListener('hr-scene', ready)
    return () => {
      ro.disconnect()
      removeEventListener('hr-scene', ready)
    }
  }, [scene])
  return (
    <div ref={el} className="hs-doors">
      {at &&
        DOOR_ORDER.map((d) => {
          const [x, y, w, h] = DOORS[d]
          return (
            <button
              key={d}
              className="hs-door"
              data-door={d}
              aria-label={DOOR[d].name}
              style={{ left: at.x + (x - w / 2) * at.k, top: at.y - (y + h / 2) * at.k, width: w * at.k, height: h * at.k }}
              onClick={() => onEnter(d)}
              onContextMenu={(e) => e.preventDefault()}
              onPointerEnter={(e) => e.pointerType === 'mouse' && onHold(d)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && onHold(null)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHold(d)}
              onBlur={() => onHold(null)}
            />
          )
        })}
    </div>
  )
}

/** The first step of memorising: where to begin and how much a day. Both are the app's own Hifz page and daily goal. */
function Journey({ onClose }: { onClose: () => void }) {
  const { goal } = usePractice()
  const [page, setPage] = useState(604)
  const [pages, setPages] = useState(goal || 1)
  return (
    <Sheet label="Start Hifz journey" onClose={onClose}>
      <h2 className="h-h2">Start your Hifz journey</h2>
      <p className="h-sub">Choose where to begin and how much to recite each day. You can change both at any time.</p>
      <Seg label="Begin with" value={page} options={[[604, 'Short surahs'], [582, "Juz ʿAmma"], [2, 'Al-Baqarah']] as const} onPick={setPage} />
      <Seg label="Pages a day" value={pages} options={[[1, '1'], [2, '2'], [5, '5']] as const} onPick={setPages} />
      <button
        className="hs-go press"
        onClick={() => {
          setDailyGoal(pages)
          location.hash = `#/2/hifz/${page}`
        }}
      >
        Begin at page {page}
      </button>
    </Sheet>
  )
}

/** The wait for the next prayer; its last ten minutes are counted in seconds. */
function Countdown({ wait, time }: { wait: number; time?: number }) {
  const near = wait <= 10 && time != null
  const [, tick] = useState(0)
  useEffect(() => {
    if (!near) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [near])
  if (!near) return <>{until(wait)}</>
  const s = Math.max(0, secondsTo(time))
  return (
    <b className="hs-secs">
      {[...`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`].map((d, i) => (
        <span key={`${i}${d}`}>{d}</span>
      ))}
    </b>
  )
}

/** The reciters of the studio tab: the last ones played, Home's own six, the imams of the two mosques, then everyone else. */
function studioOf(reciters: Reciter[]): Reciter[] {
  const played = readPlayed()
  const rank = (r: Reciter) => {
    const p = played.indexOf(r.id)
    if (p >= 0) return p - 50
    const i = HOME_RECITERS.indexOf(r.id)
    return i >= 0 ? i : profileOfReciter(r.id) ? 100 : 200
  }
  return reciters.filter((r) => !placeOf(r.id) && r.surahs.some((s) => s.url)).sort((a, b) => rank(a) - rank(b) || a.nameEn.localeCompare(b.nameEn))
}

/** The play button's place, held while the first feed is on its way: without it the whole hero jumped up when it came. */
const HearSoon = () => (
  <span className="hs-hear hs-soon" aria-hidden="true">
    <span className="hs-disc" />
    <span className="hs-hear-text">
      <i className="sk-line" />
      <i className="sk-line short" />
    </span>
  </span>
)

/** The hero's one large action. While its recording is on, the ring round the button is how far it has got. */
function Hear({ on, heard, url, onClick, title, sub }: { on: boolean; url?: string | null; heard: boolean; onClick: () => void; title: string; sub: ReactNode }) {
  const time = usePlayTime()
  const part = heard && time.d > 0 ? time.t / time.d : 0
  return (
    <button className={`hs-hear press${heard ? ' on' : ''}`} data-warm={url ?? undefined} onClick={onClick} aria-label={`${on ? 'Pause' : 'Play'} ${title}`}>
      <span className="hs-disc" style={{ '--p': `${part * 100}%` } as CSSProperties}>
        {on ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
      </span>
      <span className="hs-hear-text">
        <b>{title}</b>
        <span>{sub}</span>
      </span>
    </button>
  )
}

/**
 * A finger drawn sideways across the scene carries its points towards the next place and lets them go there, or
 * back. Vertical movement stays the page's.
 */
/** Two fingers walk closer to the subject; let go and the scene steps back. */
function usePinch(scene: MutableRefObject<Scene | null>) {
  const at = useRef(new Map<number, [number, number]>())
  const start = useRef(0)
  const span = () => {
    const [a, b] = [...at.current.values()]
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  const end = (e: PointerEvent<HTMLElement>) => {
    at.current.delete(e.pointerId)
    if (start.current) scene.current?.near(0)
    start.current = 0
  }
  return {
    /** True while two fingers are down, when the scene is not being dragged sideways. */
    down: (e: PointerEvent<HTMLElement>) => {
      at.current.set(e.pointerId, [e.clientX, e.clientY])
      start.current = at.current.size === 2 ? span() : 0
      return at.current.size > 1
    },
    move: (e: PointerEvent<HTMLElement>) => {
      if (!at.current.has(e.pointerId)) return false
      at.current.set(e.pointerId, [e.clientX, e.clientY])
      if (start.current) scene.current?.near(Math.max(0, Math.min(1, (span() / start.current - 1) / 1.4)))
      return at.current.size > 1
    },
    end,
  }
}

const doorAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest<HTMLElement>('.hs-door')?.dataset.door as Door | undefined) ?? null

function useDrag(world: Stop, onWorld: (w: Stop) => void, scene: MutableRefObject<Scene | null>, sceneOf: (w: Stop) => World | 'mz', onHold: (d: Door | null) => void, onEnter: (d: Door) => void) {
  // `on`: the part of the mark first pressed; `roam`: held long enough that the finger now looks round the mark, not swipes.
  const at = useRef<{ x: number; y: number; to: Stop | null; k: number; t: number; on: Door | null; roam: boolean } | null>(null)
  const pinch = usePinch(scene)
  const end = (e: PointerEvent<HTMLElement>) => {
    pinch.end(e)
    const d = at.current
    at.current = null
    if (d?.on && !d.to) {
      const now = e.type === 'pointerup' ? doorAt(e.clientX, e.clientY) : null
      onHold(null)
      // Let go on the part first pressed, the button's own click opens it.
      if (d.roam && now && now !== d.on) onEnter(now)
      return
    }
    // A plain touch on the scene sends one ring of light out over the floor.
    if (d && !d.to && e.type === 'pointerup') scene.current?.ring()
    if (!d?.to) return
    const there = d.k > 0.22
    scene.current?.drop(there)
    if (there) onWorld(d.to)
  }
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse' && pinch.down(e)) {
        if (at.current?.to) scene.current?.drop(false)
        at.current = null
        return
      }
      const on = (e.target as Element).closest<HTMLElement>('.hs-door')?.dataset.door as Door | undefined
      if (e.pointerType !== 'mouse' && (on || !(e.target as Element).closest('button, a'))) at.current = { x: e.clientX, y: e.clientY, to: null, k: 0, t: e.timeStamp, on: on ?? null, roam: false }
      if (on && at.current) onHold(on)
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (pinch.move(e)) return
      const d = at.current
      if (!d) return
      if (d.on && !d.to && e.timeStamp - d.t > 220) d.roam = true
      if (d.roam) return onHold(doorAt(e.clientX, e.clientY))
      const dx = e.clientX - d.x
      if (!d.to && (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(e.clientY - d.y) * 1.4)) return
      if (!d.to) {
        const next = WORLDS[WORLDS.indexOf(world) + (dx < 0 ? 1 : -1)]
        if (!next) return void (at.current = null)
        d.to = next
        if (d.on) onHold(null)
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      const towards = WORLDS.indexOf(d.to) > WORLDS.indexOf(world) ? -dx : dx
      const k = Math.max(0, towards / e.currentTarget.clientWidth)
      // Past the point where letting go changes the place, and back again.
      if (k > 0.22 !== d.k > 0.22) haptic('selection')
      d.k = k
      scene.current?.drag(sceneOf(d.to), d.k)
    },
    onPointerUp: end,
    onPointerCancel: end,
  }
}

/** The surah left half heard: its Arabic name is the progress bar, filling from the right as it is listened to. */
function Filling({ player, byId, resume, onResume }: { player: Player; byId: Map<string, Reciter>; resume: Position | null; onResume: (r: Reciter, surah: number, seconds: number) => void }) {
  const time = usePlayTime()
  const live = player.now && !isPrayer(player.now.reciter.id) && byId.has(player.now.reciter.id) ? player.now : null
  const r = live ? live.reciter : resume ? byId.get(resume.reciterId) : undefined
  const surah = live ? live.view.surah : resume?.surah
  if (!r || !surah) return null
  const m = meta(surah)
  const t = live ? time.t : (resume?.seconds ?? 0)
  const place = placeOf(r.id)
  const year = yearOf(r.id)
  const d = (live && time.d) || (place && year ? surahSeconds(place, year, surah) : null) || 0
  const who = place ? (r.surahs.find((s) => s.surah === surah)?.voiceEn ?? r.nameEn) : r.nameEn
  const part = d ? Math.min(1, t / d) : 0
  const together = place && year ? voicesOf(place, year, surah).filter((id) => profileOf(id)) : []
  // As a headline the name goes without its vowel marks, as on a cover.
  const plain = plainAr(m.name)
  return (
    <button className="hs-fill press" onClick={() => (live ? player.toggle() : onResume(r, surah, t))}>
      {/* With no length known there is nothing to measure against, so the name stands whole. */}
      <span className="hs-fill-ar" lang="ar" dir="rtl" style={{ '--left': d ? `${(1 - part) * 100}%` : '0%' } as CSSProperties}>
        <FitAr text={plain} />
      </span>
      <b>
        {live && player.playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
        {live ? (player.playing ? `Playing ${m.nameEn}` : `Paused at ${fmt(t)}`) : `Continue ${m.nameEn}`}
      </b>
      <span>
        <Name text={who} /> · {d ? `${fmt(d - t)} left` : `from ${fmt(t)}`}
      </span>
      {/* Where several imams shared the surah that night, they stand together. */}
      {together.length > 1 && (
        <span className="hs-fill-who">
          {together.map((id) => (
            <Face key={id} kind="imam" id={profileOf(id)!} name={IMAMS[profileOf(id)!].title} />
          ))}
        </span>
      )}
    </button>
  )
}

/** One large panel for the latest recording; the live streams, the page being read and Friday's or Ramadan's own beside it. */
function Bento({ city, feed, player }: { city: City; feed: ReturnType<typeof useHaramain>['feed']; player: Player }) {
  const photos = usePhotos()
  const rp = usePlayRec(player)
  const taraweeh = feed?.recs.filter((r) => r.c === city && r.p === 'taraweeh' && recPrayers(r).length).sort((a, b) => b.d.localeCompare(a.d))[0]
  const latest = latestOf(feed, city)
  const im = latest ? (latest.parts[0]?.im ?? latest.im[0]) : null
  const base = import.meta.env.BASE_URL
  const live = CITY_PLACE[city]
  return (
    <section className="hs-bento" aria-label="Latest and live">
      {latest && (
        <button key={latest.id} className={`hs-tile hs-latest press${rp.on(latest) ? ' on' : ''}`} onClick={() => rp.play(latest)}>
          {im && IMAMS[im] && photos && <img src={imamPhoto(im)} alt="" decoding="async" />}
          <span className="hs-disc">{rp.on(latest) && player.playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}</span>
          <b>
            {prayerName(latest.p)}, {dayShort(latest.d)}
          </b>
          <span>{shortName(im)}</span>
          {latest.s.length > 0 && <span>{passageOf(latest.s)}</span>}
        </button>
      )}
      <a className={`hs-tile hs-livetile press${taraweeh ? '' : ' hs-full'}`} href={`#/2/live/${live}`}>
        <img src={`${base}place-${live}.webp`} alt="" loading="lazy" decoding="async" />
        <b>
          <i className="hr-dot" aria-hidden="true" />
          {CITY_NAME[city]} live
        </b>
      </a>
      {taraweeh && (
        <button className={`hs-tile press${rp.on(taraweeh) ? ' on' : ''}`} onClick={() => rp.play(taraweeh)}>
          <b>Last night's Taraweeh</b>
          <span>
            {shortName(taraweeh.parts[0]?.im ?? taraweeh.im[0])}, {dayShort(taraweeh.d)}
          </span>
        </button>
      )}
    </section>
  )
}

/** The page each juz begins on. */
const JUZ = Array.from({ length: 30 }, (_, i) => Array.from({ length: 604 }, (_, p) => p + 1).find((p) => juzOfPage(p) === i + 1) ?? 1)
/** Surahs many keep to by day or by week; Friday's is first on a Friday. */
const OFTEN = [36, 67, 56, 18, 32, 55]
/** The mark's own part of Home: the Quran, and nothing of the recordings. */
export function QuranPanels() {
  const marks = useBookmarks()
  const often = isFriday(new Date().toISOString().slice(0, 10)) ? [18, ...OFTEN.filter((n) => n !== 18)] : OFTEN
  return (
    <>
      {marks.length > 0 && (
        <section className="hs-sec" aria-label="Bookmarks">
          <h2 className="hs-h2">Your bookmarks</h2>
          <div className="hq-strip">
            {marks.map((b) => (
              <a key={b.page} className="press" href={`#/2/mushaf/${b.page}`}>
                <b>{meta(surahOfPage(b.page)).nameEn}</b>
                <span>{b.note || `Page ${b.page}`}</span>
              </a>
            ))}
          </div>
        </section>
      )}
      <section className="hs-sec" aria-label="Surahs read often">
        <h2 className="hs-h2">Read often</h2>
        <div className="hq-surahs">
          {often.map((n) => (
            <a key={n} className="press" href={`#/2/mushaf/${surahPage(n)}`}>
              <span lang="ar" dir="rtl" aria-hidden="true">
                {plainAr(meta(n).name)}
              </span>
              <b>{meta(n).nameEn}</b>
              <small>{meta(n).ayahs} ayahs</small>
            </a>
          ))}
        </div>
      </section>
      <section className="hs-sec" aria-label="The thirty juz">
        <h2 className="hs-h2">Open a juz</h2>
        <div className="hq-juz">
          {JUZ.map((page, i) => (
            <a key={page} className="press" href={`#/2/mushaf/${page}`} aria-label={`Juz ${i + 1}, page ${page}`}>
              {i + 1}
            </a>
          ))}
        </div>
      </section>
    </>
  )
}

function StudioCard({ r, quiet }: { r: Reciter; quiet: boolean }) {
  const photos = usePhotos()
  const prof = profileOfReciter(r.id)
  const src = prof ? imamPhoto(prof) : r.photo ? `${import.meta.env.BASE_URL}${r.photo}` : null
  const n = r.surahs.filter((s) => s.url).length
  return (
    <li>
      <a className="press" href={`#/2/reciter/${encodeURIComponent(r.id)}`} data-taste={(quiet && r.surahs.find((s) => s.url)?.url) || undefined}>
        <span className="hr-arch">
          {photos && src ? (
            <img src={src} alt="" loading="lazy" decoding="async" />
          ) : (
            <span className="hs-noface" lang="ar" dir="rtl">
              {r.name}
            </span>
          )}
        </span>
        <b>
          <Name text={r.nameEn} />
        </b>
        <span>{n >= 114 ? (r.tagEn ?? 'All 114 surahs') : `${n} of 114 surahs`}</span>
      </a>
    </li>
  )
}
