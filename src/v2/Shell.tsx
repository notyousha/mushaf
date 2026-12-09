import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buildView, getReciters, loadCatalog, surahMeta } from '../catalog/load'
import { HOME_RECITERS } from '../catalog/home'
import { PLACES, type Place } from '../catalog/mosques'
import { searchSurahs } from '../catalog/search'
import type { Reciter, SurahView } from '../catalog/types'
import { loadPosition, type Position } from '../db/prefs'
import { PlayerEngine } from '../player/engine'
import { Glass } from './glass'
import './tokens.css'
import './glass.css'
import './shell.css'

/**
 * The Al Mauiza 2.0 shell, at #/2 while it grows beside the current app.
 * Everything on it is real: the catalogue, saved position and playback are
 * the app's own. Tabs appear only once the screen behind them works.
 */

type Route =
  | { name: 'home' }
  | { name: 'haramain'; place?: Place }
  | { name: 'reciters' }
  | { name: 'reciter'; id: string }
  | { name: 'surah'; n: number }
  | { name: 'search' }

function parse(hash: string): Route {
  const p = hash.replace(/^#\/2\/?/, '').split('/')
  if (p[0] === 'haramain') return { name: 'haramain', place: p[1] === 'makkah' || p[1] === 'madinah' ? p[1] : undefined }
  if (p[0] === 'reciters') return { name: 'reciters' }
  if (p[0] === 'reciter' && p[1]) return { name: 'reciter', id: decodeURIComponent(p[1]) }
  if (p[0] === 'surah' && Number(p[1]) >= 1 && Number(p[1]) <= 114) return { name: 'surah', n: Number(p[1]) }
  if (p[0] === 'search') return { name: 'search' }
  return { name: 'home' }
}
const go = (path: string) => {
  location.hash = '#/2' + (path ? '/' + path : '')
}

const placeOf = (id: string): Place | null => {
  const route = id.split('-')[0]
  return PLACES.find((p) => p.route === route)?.place ?? null
}
const yearOf = (id: string) => Number(id.split('-')[1]) || null
const fmt = (s: number) => (isFinite(s) && s >= 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––')

type Now = { reciter: Reciter; view: SurahView }

export default function Shell() {
  const [route, setRoute] = useState<Route>(() => parse(location.hash))
  const [reciters, setReciters] = useState<Reciter[]>(() => getReciters())
  const [resume, setResume] = useState<Position | null>(null)
  const engine = useRef<PlayerEngine | null>(null)
  const [now, setNow] = useState<Now | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState({ t: 0, d: 0 })
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const on = () => {
      setRoute(parse(location.hash))
      setExpanded(false)
      scrollTo({ top: 0 })
    }
    addEventListener('hashchange', on)
    void loadCatalog().then(setReciters)
    void loadPosition().then(setResume)
    return () => removeEventListener('hashchange', on)
  }, [])

  const byId = useMemo(() => new Map(reciters.map((r) => [r.id, r])), [reciters])

  const getEngine = () => {
    if (engine.current) return engine.current
    const e = new PlayerEngine()
    const el = e.el
    el.addEventListener('play', () => setPlaying(true))
    el.addEventListener('pause', () => setPlaying(false))
    el.addEventListener('timeupdate', () => setTime({ t: el.currentTime, d: el.duration }))
    el.addEventListener('loadedmetadata', () => setTime({ t: el.currentTime, d: el.duration }))
    e.onError = setError
    engine.current = e
    return e
  }

  const play = useCallback(async (reciter: Reciter, surah: number, startAt = 0) => {
    const view = buildView(reciter, surahMeta).find((v) => v.surah === surah)
    if (!view || !view.released) return
    setError('')
    setNow({ reciter, view })
    const e = getEngine()
    const r = await e.load(reciter.id, surah, view.url, view.fallbackUrl, startAt)
    if (!r.ok) {
      if (!r.superseded) setError(r.reason)
      return
    }
    await e.play()
  }, [])

  const toggle = () => {
    const e = engine.current
    if (!e) return
    if (e.el.paused) void e.play()
    else e.pause()
  }

  const resumeTarget = resume ? byId.get(resume.reciterId) : undefined

  return (
    <div className="v2 shell">
      <main className="sh-main">
        {route.name === 'home' && (
          <Home
            reciters={reciters}
            byId={byId}
            resume={resume && resumeTarget ? { reciter: resumeTarget, surah: resume.surah, seconds: resume.seconds } : null}
            onResume={(r, s, sec) => void play(r, s, sec)}
          />
        )}
        {route.name === 'haramain' && <Haramain reciters={reciters} place={route.place} />}
        {route.name === 'reciters' && <AllReciters reciters={reciters} />}
        {route.name === 'reciter' && byId.get(route.id) && (
          <ReciterPage reciter={byId.get(route.id)!} now={now} playing={playing} onPlay={(s) => void play(byId.get(route.id)!, s)} />
        )}
        {route.name === 'surah' && <SurahPage n={route.n} reciters={reciters} now={now} onPlay={(r) => void play(r, route.n)} />}
        {route.name === 'search' && <Search />}
      </main>

      {now && (
        <Glass radius={30} className={`sh-mini${expanded ? ' open' : ''}`}>
          <button className="sh-mini-info" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            <span className="sh-mono" dir="rtl" aria-hidden="true">
              {now.view.name}
            </span>
            <span className="sh-mini-text">
              <b>{now.view.nameEn}</b>
              <span>{error || subtitle(now.reciter)}</span>
            </span>
          </button>
          <button className="sh-icon press" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <div className="sh-progress" aria-hidden="true">
            <i style={{ transform: `scaleX(${time.d ? time.t / time.d : 0})` }} />
          </div>
          {expanded && (
            <div className="sh-expanded">
              <input
                className="sh-scrub"
                type="range"
                min={0}
                max={time.d || 0}
                step={1}
                value={Math.min(time.t, time.d || 0)}
                onChange={(e) => engine.current?.seek(Number(e.target.value))}
                aria-label="Position"
              />
              <div className="sh-times">
                <span>{fmt(time.t)}</span>
                <span>−{fmt(time.d - time.t)}</span>
              </div>
              <div className="sh-row">
                <button className="sh-chip press" onClick={() => engine.current?.seek(Math.max(0, time.t - 10))}>
                  Back 10 s
                </button>
                <button className="sh-chip press" onClick={() => engine.current?.seek(Math.min(time.d, time.t + 10))}>
                  Forward 10 s
                </button>
                <button className="sh-chip press" onClick={() => go(`surah/${now.view.surah}`)}>
                  Other recordings
                </button>
              </div>
            </div>
          )}
        </Glass>
      )}

      <Dock route={route} />
    </div>
  )
}

function subtitle(r: Reciter): string {
  const place = placeOf(r.id)
  if (place) return `${PLACES.find((p) => p.place === place)!.en} · Ramadan ${yearOf(r.id)}`
  return r.nameEn
}

function Home({
  reciters,
  byId,
  resume,
  onResume,
}: {
  reciters: Reciter[]
  byId: Map<string, Reciter>
  resume: { reciter: Reciter; surah: number; seconds: number } | null
  onResume: (r: Reciter, s: number, sec: number) => void
}) {
  const count = (place: Place) => reciters.filter((r) => placeOf(r.id) === place).length
  const studio = HOME_RECITERS.map((id) => byId.get(id)).filter((r): r is Reciter => !!r)
  const meta = resume ? surahMeta.find((m) => m.surah === resume.surah) : null
  return (
    <>
      <header className="sh-top">
        <img className="sh-mark" src={`${import.meta.env.BASE_URL}mark-512.png`} alt="" />
        <div className="sh-word">
          <b>Al Mauiza</b>
          <span>Al Quran</span>
        </div>
      </header>

      {resume && meta && (
        <button className="sh-card sh-resume press" onClick={() => onResume(resume.reciter, resume.surah, resume.seconds)}>
          <span className="sh-tile" dir="rtl" aria-hidden="true">
            {meta.name}
          </span>
          <span className="sh-resume-text">
            <span className="sh-eyebrow">CONTINUE</span>
            <b className="sh-title">{meta.nameEn}</b>
            <span className="sh-sub">
              {subtitle(resume.reciter)} · from {fmt(resume.seconds)}
            </span>
          </span>
        </button>
      )}

      <h2 className="sh-h2">The Haramain</h2>
      <div className="sh-grid2">
        {PLACES.map((p) => (
          <a key={p.place} className={`sh-place sh-${p.place} press`} href={`#/2/haramain/${p.place}`}>
            <span className="sh-place-ar" dir="rtl">
              {p.ar}
            </span>
            <span>
              <b>{p.en}</b>
              <span className="sh-sub">{count(p.place)} Ramadans</span>
            </span>
          </a>
        ))}
      </div>

      <div className="sh-h2row">
        <h2 className="sh-h2">Studio recordings</h2>
        <a className="sh-link" href="#/2/reciters">
          See all
        </a>
      </div>
      <div className="sh-scroller">
        {studio.map((r) => (
          <a key={r.id} className="sh-reciter press" href={`#/2/reciter/${encodeURIComponent(r.id)}`}>
            <span className="sh-tile" dir="rtl" aria-hidden="true">
              {r.name}
            </span>
            <b>{r.nameEn}</b>
            <span className="sh-sub">{r.tagEn ?? r.mushafEn ?? ''}</span>
          </a>
        ))}
      </div>
    </>
  )
}

function Haramain({ reciters, place }: { reciters: Reciter[]; place?: Place }) {
  const [p, setP] = useState<Place>(place ?? 'makkah')
  const years = reciters.filter((r) => placeOf(r.id) === p).sort((a, b) => (yearOf(b.id) ?? 0) - (yearOf(a.id) ?? 0))
  return (
    <>
      <h1 className="sh-h1">The Haramain</h1>
      <p className="sh-sub">Taraweeh from both mosques, Ramadan by Ramadan.</p>
      <div className="sh-seg" role="tablist">
        {PLACES.map((x) => (
          <button key={x.place} role="tab" aria-selected={p === x.place} className={p === x.place ? 'on' : ''} onClick={() => setP(x.place)}>
            {x.en}
          </button>
        ))}
      </div>
      <ul className="sh-list">
        {years.map((r) => {
          const released = r.surahs.filter((s) => s.url).length
          return (
            <li key={r.id}>
              <a className="sh-item press" href={`#/2/reciter/${encodeURIComponent(r.id)}`}>
                <b>Ramadan {yearOf(r.id)}</b>
                <span className="sh-sub">{released} surahs</span>
              </a>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function AllReciters({ reciters }: { reciters: Reciter[] }) {
  const studio = reciters.filter((r) => !placeOf(r.id))
  return (
    <>
      <h1 className="sh-h1">Reciters</h1>
      <ul className="sh-list">
        {studio.map((r) => (
          <li key={r.id}>
            <a className="sh-item press" href={`#/2/reciter/${encodeURIComponent(r.id)}`}>
              <span className="sh-item-ar" dir="rtl">
                {r.name}
              </span>
              <b>{r.nameEn}</b>
              <span className="sh-sub">{r.tagEn ?? r.mushafEn ?? ''}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

function ReciterPage({ reciter, now, playing, onPlay }: { reciter: Reciter; now: Now | null; playing: boolean; onPlay: (s: number) => void }) {
  const views = buildView(reciter, surahMeta)
  const released = views.filter((v) => v.released)
  return (
    <>
      <h1 className="sh-h1">{placeOf(reciter.id) ? `Ramadan ${yearOf(reciter.id)}` : reciter.nameEn}</h1>
      <p className="sh-sub">
        {subtitle(reciter)} · {released.length} of 114 surahs
      </p>
      <ul className="sh-list">
        {views.map((v) => {
          const on = now?.reciter.id === reciter.id && now.view.surah === v.surah
          return (
            <li key={v.surah}>
              <button className={`sh-item sh-surah press${on ? ' on' : ''}`} disabled={!v.released} onClick={() => onPlay(v.surah)}>
                <span className="sh-num">{v.surah}</span>
                <span className="sh-surah-text">
                  <b>{v.nameEn}</b>
                  <span className="sh-sub">{v.released ? (v.voiceEn ?? v.translation) : 'Not recorded yet'}</span>
                </span>
                <span className="sh-item-ar" dir="rtl">
                  {v.name}
                </span>
                {on && <span className="sh-eq" aria-label={playing ? 'Playing' : 'Paused'} data-on={playing} />}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** One surah, every recording of it: the Haramain years first, newest first, then the studio. */
function SurahPage({ n, reciters, now, onPlay }: { n: number; reciters: Reciter[]; now: Now | null; onPlay: (r: Reciter) => void }) {
  const meta = surahMeta.find((m) => m.surah === n)!
  const has = (r: Reciter) => r.surahs.some((s) => s.surah === n && s.url)
  const mosque = reciters.filter((r) => placeOf(r.id) && has(r)).sort((a, b) => (yearOf(b.id) ?? 0) - (yearOf(a.id) ?? 0))
  const studio = reciters.filter((r) => !placeOf(r.id) && has(r))
  const Row = ({ r }: { r: Reciter }) => {
    const on = now?.reciter.id === r.id && now.view.surah === n
    return (
      <li>
        <button className={`sh-item press${on ? ' on' : ''}`} onClick={() => onPlay(r)}>
          <b>{placeOf(r.id) ? `${PLACES.find((p) => p.place === placeOf(r.id))!.en} · ${yearOf(r.id)}` : r.nameEn}</b>
          <span className="sh-sub">{placeOf(r.id) ? 'Taraweeh' : (r.tagEn ?? r.mushafEn ?? '')}</span>
        </button>
      </li>
    )
  }
  return (
    <>
      <div className="sh-surah-head">
        <div>
          <span className="sh-eyebrow">SURAH {n}</span>
          <h1 className="sh-h1">{meta.nameEn}</h1>
          <p className="sh-sub">
            {meta.translation} · {meta.ayahs} ayahs
          </p>
        </div>
        <span className="sh-surah-ar" dir="rtl">
          {meta.name}
        </span>
      </div>
      {mosque.length > 0 && (
        <>
          <h2 className="sh-h2">In the Haramain · {mosque.length}</h2>
          <ul className="sh-list">
            {mosque.map((r) => (
              <Row key={r.id} r={r} />
            ))}
          </ul>
        </>
      )}
      <h2 className="sh-h2">Studio · {studio.length}</h2>
      <ul className="sh-list">
        {studio.map((r) => (
          <Row key={r.id} r={r} />
        ))}
      </ul>
    </>
  )
}

function Search() {
  const [q, setQ] = useState('')
  const all = useMemo(
    () => surahMeta.map((m) => ({ ...m, released: true, verified: true, url: null, fallbackUrl: null, bytes: 0, voice: null, voiceEn: null, voicePhoto: null, voiceId: null }) as SurahView),
    [],
  )
  const hits = q.trim() ? searchSurahs(all, q) : all
  return (
    <>
      <h1 className="sh-h1">Search</h1>
      <input className="sh-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Surah name or number" aria-label="Search surahs" autoFocus />
      <ul className="sh-list">
        {hits.map((v) => (
          <li key={v.surah}>
            <a className="sh-item sh-surah press" href={`#/2/surah/${v.surah}`}>
              <span className="sh-num">{v.surah}</span>
              <span className="sh-surah-text">
                <b>{v.nameEn}</b>
                <span className="sh-sub">{v.translation}</span>
              </span>
              <span className="sh-item-ar" dir="rtl">
                {v.name}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

const TABS = [
  { label: 'Home', path: '', match: ['home'], d: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z' },
  { label: 'Haramain', path: 'haramain', match: ['haramain'], d: 'M4 20V10l8-6 8 6v10M9 20v-5h6v5M12 4V2' },
  { label: 'Reciters', path: 'reciters', match: ['reciters', 'reciter'], d: 'M5 4v16M10 4v16M15 4.5l4 15' },
  { label: 'Search', path: 'search', match: ['search', 'surah'], d: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4.5 4.5' },
]

function Dock({ route }: { route: Route }) {
  const i = Math.max(0, TABS.findIndex((t) => t.match.includes(route.name)))
  const [moving, setMoving] = useState(false)
  const last = useRef(i)
  useEffect(() => {
    if (last.current === i) return
    last.current = i
    setMoving(true)
    const id = setTimeout(() => setMoving(false), 450)
    return () => clearTimeout(id)
  }, [i])
  return (
    <Glass radius={33} className="sh-dock" role="tablist" aria-label="Sections">
      <div className={`dock-lens${moving ? ' moving' : ''}`} style={{ width: `calc((100% - 12px) / ${TABS.length})`, transform: `translateX(${i * 100}%)` }} />
      {TABS.map((t, k) => (
        <a key={t.label} role="tab" aria-selected={k === i} className={`dock-tab${k === i ? ' on' : ''}`} href={`#/2${t.path ? '/' + t.path : ''}`}>
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={t.d} />
          </svg>
          <span>{t.label}</span>
        </a>
      ))}
    </Glass>
  )
}

const PlayIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.7l-10-6.6A1 1 0 0 0 8 5.5z" />
  </svg>
)
const PauseIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6.5" y="5" width="4" height="14" rx="1.4" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.4" />
  </svg>
)

