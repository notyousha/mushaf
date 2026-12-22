import { usePlayTime } from '../playTime'
import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent, type ReactNode } from 'react'
import { surahSeconds } from '../../catalog/mosques'
import { placeRoute, voicesOf } from '../people'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import { surahOfPage, surahPage } from '../../mushaf/divisions'
import { HOME_RECITERS } from '../../catalog/home'
import { lsKey } from '../../storage/ns'
import {
  CITY_NAME,
  CITY_PLACE,
  IMAMS,
  MOSQUE_AR,
  MOSQUE_NAME,
  hhmm,
  hijriLabel,
  imamPhoto,
  isFriday,
  latestOf,
  localTime,
  moonPhase,
  passageOf,
  prayerTimes,
  profileOf,
  profileOfReciter,
  recPrayers,
  secondsTo,
  shortName,
  skyOf,
  todayStrip,
  dayStrip,
  until,
  useHaramain,
  useMinute,
  type City,
} from '../haramain'
import { HaramainScene } from '../HaramainScene'
import { isPrayer, prayerName } from '../salah'
import type { Scene } from '../scene'
import { prayerPulse, type World } from '../sceneGeometry'
import { useFinished } from '../finished'
import { Face, PrayerIcon, dayShort, useCity, usePlayRec } from './Haramain'
import { readPlayed, usePhotos } from './Find'
import { FitAr, fmt, meta, Name, plainAr, PauseIcon, PlayIcon, placeOf, yearOf, type Player } from './common'
import { LAST_READ_KEY } from './PageScreen'
import { Rings } from './Rings'
import { KeptSurahs, RamadanNights, TwoCities } from './HomePanels'
import { useHiddenPanels } from '../homePanels'
import '../haramain.css'

const WORLDS: World[] = ['mk', 'md', 'st']
const WORLD_NAME: Partial<Record<World, string>> = { mk: 'Makkah', md: 'Madinah', st: 'Studio' }
const WORLD_AR: Partial<Record<World, string>> = { ...MOSQUE_AR, st: 'تسجيلات الأستوديو' }
const STUDIO_KEY = lsKey('v2-home-studio')
/** The three scenes the studio can stand before. */
const SCENES: { id: Extract<World, 'st' | 'hi' | 'sk'>; name: string }[] = [
  { id: 'st', name: 'The Makkah Gate' },
  { id: 'hi', name: 'The Cave of Hira' },
  { id: 'sk', name: 'A star for each surah' },
]
const SCENE_KEY = lsKey('v2-studio-scene')

/** Makkah, Madinah or the studio recordings: the mosque is shared with the Haramain pages, the studio is Home's own. */
export function useWorld(): [World, City, (w: World) => void] {
  const [city, setCity] = useCity()
  const [studio, setStudio] = useState(() => localStorage.getItem(STUDIO_KEY) === '1')
  return [
    studio ? 'st' : city,
    city,
    (w) => {
      localStorage.setItem(STUDIO_KEY, w === 'st' ? '1' : '0')
      setStudio(w === 'st')
      if (w === 'mk' || w === 'md') setCity(w)
    },
  ]
}

// The panels rise into place the first time Home opens, and are simply there on every return.
let risen = false

/**
 * Home's top: the live scene of the chosen place with what is worth hearing now, then the surah left half heard,
 * the day's five prayers and who leads them, the latest recording and the live streams, and the Taraweeh archive.
 * Everything comes from the same feed and computed prayer times as the Haramain tab; a panel with nothing real to
 * show is left out.
 */
export function Sanctuary({
  player,
  reciters,
  byId,
  resume,
  onResume,
  world,
  city,
  onWorld,
}: {
  player: Player
  reciters: Reciter[]
  byId: Map<string, Reciter>
  resume: Position | null
  onResume: (r: Reciter, surah: number, seconds: number) => void
  world: World
  city: City
  onWorld: (w: World) => void
}) {
  const { feed } = useHaramain()
  const now = useMinute()
  const strip = todayStrip(feed, city, now)
  const latest = latestOf(feed, city)
  const rp = usePlayRec(player)
  const lastBegan = [...strip.slots].reverse().find((x) => x.state === 'past')
  const sinceLast = lastBegan ? strip.minute - lastBegan.time : 99
  const scene = useRef<Scene | null>(null)
  const pick = (w: World) => {
    if (w !== world) navigator.vibrate?.(8)
    onWorld(w)
  }
  const [studioScene, setStudioScene] = useState(() => SCENES.find((s) => s.id === localStorage.getItem(SCENE_KEY)) ?? SCENES[0])
  const shown = world === 'st' ? studioScene.id : world
  const finished = useFinished()
  const nextScene = () => {
    const s = SCENES[(SCENES.indexOf(studioScene) + 1) % SCENES.length]
    localStorage.setItem(SCENE_KEY, s.id)
    navigator.vibrate?.(8)
    setStudioScene(s)
  }
  const drag = useDrag(world, pick, scene, (w) => (w === 'st' ? studioScene.id : w))
  const sky = skyOf(strip.date, strip.minute, city)
  const [rise] = useState(() => !risen)
  useEffect(() => {
    risen = true
  }, [])

  const studio = studioOf(reciters)
  const first = studio.find((r) => r.surahs.some((s) => s.surah === 1 && s.url))
  const firstOn = !!first && player.now?.reciter.id === first.id
  const isStudio = world === 'st'
  const sun = prayerTimes(strip.date, 'md')
  const place = CITY_PLACE[city]
  const hidden = useHiddenPanels()

  return (
    <div className={`hr hs${rise ? ' hs-rise' : ''}`} data-city={world} style={{ '--dir': 1 } as CSSProperties}>
      <section className="hs-stage hr-hero-scene" aria-label={isStudio ? 'Studio recordings' : `${CITY_NAME[city]} now`} {...drag}>
        {!isStudio && <span className="hs-sky" data-sky={sky} aria-hidden="true" />}
        {!isStudio && sky === 'night' && <Moon phase={moonPhase(now)} />}
        <HaramainScene
          world={shown}
          finished={finished}
          place="hero"
          player={player}
          handle={scene}
          foot={330}
          pulse={(t) => (isStudio ? 0 : prayerPulse(strip.next.wait, sinceLast, t))}
          shade={() => strip.minute >= sun.fajr && strip.minute < sun.maghrib}
        />
        <div className="hs-words">
          <div className="hs-pick">
            <div className="hr-toggle hs-toggle" role="radiogroup" aria-label="Recordings from">
              <span className="hr-thumb" aria-hidden="true" />
              {WORLDS.map((w) => (
                <button key={w} role="radio" aria-checked={world === w} className={world === w ? 'on' : ''} onClick={() => pick(w)}>
                  {WORLD_NAME[w]}
                </button>
              ))}
            </div>
            <span className="hr-ar" dir="rtl" lang="ar" key={world}>
              {WORLD_AR[world]}
            </span>
          </div>
          <h1 className="hs-title" key={world}>
            {isStudio ? 'The Whole Quran, Recorded in the Studio' : `Every Prayer From ${MOSQUE_NAME[city]}`}
          </h1>
          <div className="hs-do">
            {isStudio
              ? first && (
                  <Hear on={firstOn && player.playing} heard={firstOn} onClick={() => (firstOn ? player.toggle() : void player.play(first, 1))} title={`Play ${meta(1).nameEn}`} sub={<Name text={first.nameEn} />} />
                )
              : latest && (
                  <Hear
                    key={latest.id}
                    on={rp.on(latest) && player.playing}
                    heard={rp.on(latest)}
                    onClick={() => {
                      if (!rp.on(latest)) scene.current?.ring()
                      rp.play(latest)
                    }}
                    title={`Play ${prayerName(latest.p)}, ${dayShort(latest.d)}`}
                    sub={`${shortName(latest.parts[0]?.im ?? latest.im[0])} · ${passageOf(latest.s)}`}
                  />
                )}
            {!isStudio && (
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
          {!isStudio && (
            <p className="hs-now">
              {strip.next.name} in <Countdown wait={strip.next.wait} time={strip.slots.find((s) => s.state === 'next')?.time} /> · {hijriLabel(strip.date)}
              {strip.next.imam && IMAMS[strip.next.imam] && <> · {shortName(strip.next.imam)} leads</>}
            </p>
          )}
        </div>
      </section>

      <Filling player={player} byId={byId} resume={resume} onResume={onResume} />
      {!hidden.has('kept') && <KeptSurahs byId={byId} player={player} except={resume ? `${resume.reciterId}:${resume.surah}` : ''} onResume={onResume} />}

      {isStudio ? (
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
          {!hidden.has('prayers') && <Arches city={city} feed={feed} now={now} player={player} />}
          {!hidden.has('cities') && <TwoCities date={strip.date} />}
          {!hidden.has('latest') && <Bento city={city} feed={feed} player={player} />}
          {!hidden.has('taraweeh') && <section className="hs-sec" aria-label="Taraweeh archive">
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

/** Tonight's moon, lit as far as it really is (the northern hemisphere's way round). */
function Moon({ phase }: { phase: number }) {
  const waning = phase > 0.5
  const p = waning ? 1 - phase : phase
  return (
    <svg className="hs-moon" viewBox="-11 -11 22 22" aria-hidden="true">
      <circle r="10" fill="currentColor" opacity="0.1" />
      <path d={`M0-10A10 10 0 0 1 0 10A${Math.abs(Math.cos(2 * Math.PI * p) * 10).toFixed(2)} 10 0 0 ${p < 0.25 ? 0 : 1} 0-10Z`} fill="currentColor" transform={waning ? 'scale(-1 1)' : undefined} />
    </svg>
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

/** The hero's one large action. While its recording is on, the ring round the button is how far it has got. */
function Hear({ on, heard, onClick, title, sub }: { on: boolean; heard: boolean; onClick: () => void; title: string; sub: ReactNode }) {
  const time = usePlayTime()
  const part = heard && time.d > 0 ? time.t / time.d : 0
  return (
    <button className={`hs-hear press${heard ? ' on' : ''}`} onClick={onClick} aria-label={on ? 'Pause' : undefined}>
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

function useDrag(world: World, onWorld: (w: World) => void, scene: MutableRefObject<Scene | null>, sceneOf: (w: World) => World) {
  const at = useRef<{ x: number; y: number; to: World | null; k: number } | null>(null)
  const pinch = usePinch(scene)
  const end = (e: PointerEvent<HTMLElement>) => {
    pinch.end(e)
    const d = at.current
    at.current = null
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
      if (e.pointerType !== 'mouse' && !(e.target as Element).closest('button, a')) at.current = { x: e.clientX, y: e.clientY, to: null, k: 0 }
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (pinch.move(e)) return
      const d = at.current
      if (!d) return
      const dx = e.clientX - d.x
      if (!d.to && (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(e.clientY - d.y) * 1.4)) return
      if (!d.to) {
        const next = WORLDS[WORLDS.indexOf(world) + (dx < 0 ? 1 : -1)]
        if (!next) return void (at.current = null)
        d.to = next
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      const towards = WORLDS.indexOf(d.to) > WORLDS.indexOf(world) ? -dx : dx
      d.k = Math.max(0, towards / e.currentTarget.clientWidth)
      scene.current?.drag(sceneOf(d.to), d.k)
    },
    onPointerUp: end,
    onPointerCancel: end,
  }
}

/** The surah left half heard: its Arabic name is the progress bar, filling from the right as it is listened to. */
function Filling({ player, byId, resume, onResume }: { player: Player; byId: Map<string, Reciter>; resume: Position | null; onResume: (r: Reciter, surah: number, seconds: number) => void }) {
  const time = usePlayTime()
  const live = player.now && !isPrayer(player.now.reciter.id) ? player.now : null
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

/** The day's five prayers as five arches with the imam of each. The next one stands taller and lit; those already prayed play. */
function Arches({ city, feed, now, player }: { city: City; feed: ReturnType<typeof useHaramain>['feed']; now: number; player: Player }) {
  const rp = usePlayRec(player)
  const [off, setOff] = useState<-1 | 0 | 1>(0)
  const { slots } = dayStrip(feed, city, off, now)
  return (
    <section className="hs-sec" aria-label={`Today's prayers in ${CITY_NAME[city]}, Saudi time`}>
      <h2 className="hs-h2">
        {off < 0 ? 'Yesterday' : off ? 'Tomorrow' : 'Today'} in {CITY_NAME[city]} <a href="#/2/salah">Every day since 2006</a>
      </h2>
      <div className="hp-days" role="radiogroup" aria-label="Day">
        {([-1, 0, 1] as const).map((d) => (
          <button key={d} role="radio" aria-checked={off === d} className="press" onClick={() => setOff(d)}>
            {d < 0 ? 'Yesterday' : d ? 'Tomorrow' : 'Today'}
          </button>
        ))}
      </div>
      <ul className="hs-arches" key={off}>
        {slots.map((s, i) => {
          const im = s.imam && IMAMS[s.imam] ? s.imam : null
          const rec = s.rec && recPrayers(s.rec).length ? s.rec : null
          const on = !!rec && rp.on(rec)
          const inner = (
            <>
              <span className="hs-arch">
                {im ? <Face kind="imam" id={im} name={IMAMS[im].title} arch /> : <PrayerIcon p={s.p} />}
                {rec && <span className="hs-arch-play">{on && player.playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}</span>}
              </span>
              <b>{s.name}</b>
              <span className="hs-num">{s.state === 'next' ? until(s.wait) : hhmm(s.time)}</span>
              {localTime(s.time) && <span className="hs-num hs-here">{localTime(s.time)} here</span>}
              <span className="hs-arch-who">{im ? shortName(im) : 'Not announced'}</span>
              {s.spare && s.spare !== im && <span className="hs-arch-who hp-spare">or {shortName(s.spare)}</span>}
            </>
          )
          return (
            <li key={s.p} className={`${s.state}${on ? ' on' : ''}`} style={{ '--i': i } as CSSProperties}>
              {rec ? (
                <button className="press" onClick={() => rp.play(rec)} aria-label={`${on && player.playing ? 'Pause' : 'Play'} ${s.name}, ${im ? IMAMS[im].title : ''}`}>
                  {inner}
                </button>
              ) : (
                <a className="press" href={im ? `#/2/imam/${im}` : `#/2/haramain/${CITY_PLACE[city]}`}>
                  {inner}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** One large panel for the latest recording; the live streams, the page being read and Friday's or Ramadan's own beside it. */
function Bento({ city, feed, player }: { city: City; feed: ReturnType<typeof useHaramain>['feed']; player: Player }) {
  const photos = usePhotos()
  const rp = usePlayRec(player)
  const taraweeh = feed?.recs.filter((r) => r.c === city && r.p === 'taraweeh' && recPrayers(r).length).sort((a, b) => b.d.localeCompare(a.d))[0]
  const latest = latestOf(feed, city)
  const read = Number(localStorage.getItem(LAST_READ_KEY)) || 0
  const im = latest ? (latest.parts[0]?.im ?? latest.im[0]) : null
  const base = import.meta.env.BASE_URL
  const kahf = isFriday(new Date().toISOString().slice(0, 10))
  return (
    <section className="hs-bento" aria-label="Latest, live and reading">
      {latest && (
        <button key={latest.id} className={`hs-tile hs-latest press${rp.on(latest) ? ' on' : ''}`} onClick={() => rp.play(latest)}>
          {im && IMAMS[im] && photos && <img src={imamPhoto(im)} alt="" decoding="async" />}
          <span className="hs-disc">{rp.on(latest) && player.playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}</span>
          <b>
            {prayerName(latest.p)}, {dayShort(latest.d)}
          </b>
          <span>{shortName(im)}</span>
          <span>{passageOf(latest.s)}</span>
        </button>
      )}
      {(['makkah', 'madinah'] as const).map((p) => (
        <a key={p} className="hs-tile hs-livetile press" href={`#/2/live/${p}`}>
          <img src={`${base}place-${p}.webp`} alt="" loading="lazy" decoding="async" />
          <b>
            <i className="hr-dot" aria-hidden="true" />
            {p === 'makkah' ? 'Makkah' : 'Madinah'} live
          </b>
        </a>
      ))}
      <a className={`hs-tile press${taraweeh || kahf ? '' : ' hs-full'}`} href={`#/2/mushaf/${read || 1}`}>
        <span className="hs-big" aria-hidden="true">
          {read || 1}
        </span>
        <b>{read ? 'Continue reading' : 'Open the Mushaf'}</b>
        <span>
          {meta(surahOfPage(read || 1)).nameEn}, page {read || 1}
        </span>
      </a>
      {taraweeh ? (
        <button className={`hs-tile press${rp.on(taraweeh) ? ' on' : ''}`} onClick={() => rp.play(taraweeh)}>
          <b>Last night's Taraweeh</b>
          <span>
            {shortName(taraweeh.parts[0]?.im ?? taraweeh.im[0])}, {dayShort(taraweeh.d)}
          </span>
        </button>
      ) : (
        kahf && (
          <a className="hs-tile press" href={`#/2/mushaf/${surahPage(18)}`}>
            <span className="hs-big" lang="ar" aria-hidden="true">
              {plainAr(meta(18).name)}
            </span>
            <b>Friday</b>
            <span>Read {meta(18).nameEn}</span>
          </a>
        )
      )}
    </section>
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
