import { HaramainScene } from '../HaramainScene'
import { ThemeButton } from '../ThemeButton'
import { useRef, useState, type CSSProperties } from 'react'
import { HOME_RECITERS } from '../../catalog/home'
import { PLACES, surahSeconds, type Place } from '../../catalog/mosques'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import type { Person } from '../people'
import { juzOfPage, surahOfPage, surahPage } from '../../mushaf/divisions'
import { TEST_KEY, finishedPages, resetKhatm, usePractice } from '../practice'
import { useTilt } from '../tilt'
import { MemoryMap } from './MemoryMap'
import { LAST_PRACTICE_KEY } from './PageScreen'
import { Avatar, photoVt } from './Find'
import { eyebrowOf, fmt, meta, Name, PLACE_NAME, placeOf, ramadans, SearchIcon, yearOf } from './common'

// The prototype's studio tiles: one quiet tint each, in turn.
const TINTS = ['#1E2430', '#2A231B', '#1C2824', '#2A1E24']
const PLACE_AR: Record<Place, string> = { makkah: 'مكة', madinah: 'المدينة' }

/** The duration of a surah where the catalogue knows it (the Haramain years publish theirs). */
function secondsOf(r: Reciter, surah: number): number | null {
  const place = placeOf(r.id)
  const y = yearOf(r.id)
  return place && y ? surahSeconds(place, y, surah) : null
}

/**
 * The greeting through the year: Ramadan, the ten days of Dhul Hijjah, Eid, and Friday's Al-Kahf.
 * Dates are Umm al-Qura's, which can differ by a day from a local sighting, so nothing here names a day number.
 */
function seasonOf(d: Date): { text: string; link?: string; href?: string } | null {
  let month = 0
  let day = 0
  try {
    for (const p of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' }).formatToParts(d)) {
      if (p.type === 'month') month = Number(p.value)
      if (p.type === 'day') day = Number(p.value)
    }
  } catch {
    return null
  }
  if (month === 9) return { text: 'Ramadan Mubarak.', link: 'Taraweeh from Makkah', href: '#/2/library/makkah' }
  if (month === 10 && day <= 3) return { text: 'Eid Mubarak.' }
  if (month === 12 && day <= 10) return { text: 'The first ten days of Dhul Hijjah.' }
  if (d.getDay() === 5) return { text: 'Friday.', link: 'Read Al-Kahf', href: `#/2/mushaf/${surahPage(18)}` }
  return null
}

export function Home({
  reciters,
  byId,
  people,
  resume,
  onResume,
  onSettings,
}: {
  reciters: Reciter[]
  byId: Map<string, Reciter>
  people: Person[]
  resume: Position | null
  onResume: (r: Reciter, surah: number, seconds: number) => void
  onSettings: () => void
}) {
  const places = useRef<HTMLDivElement>(null)
  useTilt(places)
  const prac = usePractice()
  const season = seasonOf(new Date())
  const [map, setMap] = useState(false)
  const testMe = () => {
    const all = finishedPages()
    const p = all[Math.floor(Math.random() * all.length)]
    localStorage.setItem(TEST_KEY, String(p))
    location.hash = `#/2/hifz/${p}`
  }
  const practice = (() => {
    try {
      const v = JSON.parse(localStorage.getItem(LAST_PRACTICE_KEY) ?? '') as { mode: string; page: number }
      return (v.mode === 'recite' || v.mode === 'hifz') && v.page >= 1 && v.page <= 604 ? v : null
    } catch {
      return null
    }
  })()
  const years = (p: Place) =>
    reciters
      .filter((r) => placeOf(r.id) === p)
      .map((r) => yearOf(r.id) ?? 0)
      .filter(Boolean)
  const total = PLACES.reduce((n, p) => n + years(p.place).length, 0)
  const studio = HOME_RECITERS.map((id) => byId.get(id)).filter((r): r is Reciter => !!r)
  // Reciter of the day: every complete studio recording in turn, the same one for everyone on a given date.
  const complete = reciters.filter((r) => !placeOf(r.id) && r.surahs.filter((s) => s.url).length >= 114).sort((a, b) => a.id.localeCompare(b.id))
  const d = new Date()
  const ofDay = complete.length ? complete[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000) % complete.length] : null
  const rr = resume ? byId.get(resume.reciterId) : undefined
  const m = resume && rr ? meta(resume.surah) : null
  const dur = resume && rr ? secondsOf(rr, resume.surah) : null

  return (
    <div className="h-wrap">
      <header className="h-top">
        <div className="h-brand">
          <img className="h-mark" src={`${import.meta.env.BASE_URL}wordmark-cairo.png`} alt="Al Mauiza" />
          <div className="h-word">
            <b>Al Mauiza</b>
            <span>AL QURAN</span>
          </div>
        </div>
        <div className="h-actions">
          <ThemeButton />
          <a className="h-icon press" href="#/2/search" aria-label="Search">
            <SearchIcon />
          </a>
          <button className="h-icon press" onClick={onSettings} aria-label="Settings">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
              <circle cx="15" cy="7" r="2" />
              <circle cx="9" cy="17" r="2" />
            </svg>
          </button>
        </div>
      </header>

      <p className="h-greet">
        {season ? (
          <>
            {season.text}{' '}
            {season.href && (
              <a href={season.href} className="h-season">
                {season.link}
              </a>
            )}
          </>
        ) : (
          <>As-salāmu ʿalaykum.{m ? ' Pick up where you left off.' : ''}</>
        )}
      </p>

      {resume && rr && m && (
        <button className="h-resume press" onClick={() => onResume(rr, resume.surah, resume.seconds)}>
          <span className="h-resume-tile" dir="rtl" aria-hidden="true">
            {m.name}
          </span>
          <span className="h-resume-text">
            <span className="h-eyebrow">{eyebrowOf(rr)}</span>
            <span className="h-resume-title">{m.nameEn}</span>
            <span className="h-sub">{placeOf(rr.id) ? (rr.surahs.find((s) => s.surah === resume.surah)?.voiceEn ?? PLACE_NAME[placeOf(rr.id)!]) : rr.nameEn}</span>
            <span className="h-resume-bar">
              {dur ? (
                <>
                  <span className="h-track">
                    <i style={{ width: `${Math.min(100, (resume.seconds / dur) * 100)}%` }} />
                  </span>
                  <span className="h-left">{fmt(dur - resume.seconds)} left</span>
                </>
              ) : (
                <span className="h-left">From {fmt(resume.seconds)}</span>
              )}
            </span>
          </span>
        </button>
      )}

      {practice && (
        <a className="h-practice press" href={`#/2/${practice.mode}/${practice.page}`}>
          <span className="h-practice-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {practice.mode === 'hifz' ? (
                <path d="M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" />
              ) : (
                <path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
              )}
            </svg>
          </span>
          <span className="h-practice-text">
            <b>{practice.mode === 'hifz' ? 'Continue Hifz' : 'Continue reciting'}</b>
            <span>
              {meta(surahOfPage(practice.page)).nameEn} · page {practice.page}
            </span>
          </span>
          <span className="h-practice-go" aria-hidden="true">
            ›
          </span>
        </a>
      )}

      {(prac.goal > 0 || prac.finished > 0) && (
        <div className="h-today">
          {prac.goal > 0 && (
            <span className="h-ring" role="img" aria-label={`${prac.today} of ${prac.goal} pages today`}>
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={`${Math.min(1, prac.today / prac.goal) * 113.1} 113.1`}
                  transform="rotate(-90 22 22)"
                />
              </svg>
            </span>
          )}
          <span className="h-today-text">
            <b>{prac.goal > 0 ? (prac.today >= prac.goal ? 'Today’s pages are done' : `${prac.today} of ${prac.goal} pages today`) : `${prac.finished} ${prac.finished === 1 ? 'page' : 'pages'} recited`}</b>
            {prac.due.length > 0 && (
              <span>
                <a href={`#/2/hifz/${prac.due[0]}`}>
                  {prac.due.length} {prac.due.length === 1 ? 'page' : 'pages'} due for revision
                </a>
              </span>
            )}
            {prac.finished > 0 && (
              <span>
                <button className="h-maplink" onClick={() => setMap(true)}>
                  Memorisation map
                </button>
              </span>
            )}
            {prac.weak.length > 0 && (
              <span>
                Weakest:{' '}
                {prac.weak.map((w, i) => (
                  <a key={w.ref} href={`#/2/hifz/${w.page}`}>
                    {i ? ', ' : ''}
                    {w.ref}
                  </a>
                ))}
              </span>
            )}
          </span>
          {prac.finished > 0 && (
            <button className="h-test press" onClick={testMe}>
              Test me
            </button>
          )}
        </div>
      )}

      {map && <MemoryMap onClose={() => setMap(false)} />}
      {prac.khatm > 0 && (
        <div className="h-khatm">
          <span className="h-khatm-text">
            <b>{prac.khatm >= 604 ? 'Khatm complete' : `Khatm · juz ${juzOfPage(prac.khatm)} of 30`}</b>
            <span>Page {prac.khatm} of 604, read in order</span>
          </span>
          <span className="h-khatm-bar" aria-hidden="true">
            <i style={{ width: `${(prac.khatm / 604) * 100}%` }} />
          </span>
          <span className="h-khatm-actions">
            {prac.khatm < 604 && <a href={`#/2/mushaf/${prac.khatm + 1}`}>Continue</a>}
            <button onClick={resetKhatm}>Start a new khatm</button>
          </span>
        </div>
      )}
      <div className="h-h2row">
        <h2 className="h-h2">The Haramain</h2>
        <span className="h-count">{ramadans(total)}</span>
      </div>
      <div className="h-places" ref={places}>
        {PLACES.map((p) => {
          const ys = years(p.place)
          return (
            <a
              key={p.place}
              className={`h-place h-${p.place} press`}
              href={`#/2/library/${p.place}`}
              style={{ '--photo': `url(${import.meta.env.BASE_URL}place-${p.place}.webp)` } as CSSProperties}
            >
              <span className="h-place-ar" dir="rtl">
                {PLACE_AR[p.place]}
              </span>
              <span className="h-place-text">
                <b>{PLACE_NAME[p.place]}</b>
                <span>
                  {ramadans(ys.length)}{ys.length ? ` · ${Math.min(...ys)} to ${Math.max(...ys)}` : ''}
                </span>
              </span>
            </a>
          )
        })}
      </div>

      <a className="h-day h-haramain press" href="#/2/haramain">
        <HaramainScene city="mk" place="card" />
        <span className="h-day-text">
          <span className="h-eyebrow">
            <i className="h-live-dot" aria-hidden="true" /> TODAY IN THE HARAMAIN
          </span>
          <b>Prayer times, who leads each prayer, the latest recording and Watch Live</b>
        </span>
      </a>
      <a className="h-day press" href="#/2/salah">
        <span className="h-day-text">
          <span className="h-eyebrow">DAILY PRAYERS</span>
          <b>Every prayer in the Haramain, any day since 2006</b>
        </span>
      </a>
      {ofDay && (
        <a className="h-day press" href={`#/2/reciter/${encodeURIComponent(ofDay.id)}`}>
          <Avatar person={{ id: ofDay.id, name: ofDay.name, photo: ofDay.photo ?? null, frame: ofDay.frames?.card ?? null }} size={52} />
          <span className="h-day-text">
            <span className="h-eyebrow">RECITER OF THE DAY</span>
            <b>
              <Name text={ofDay.nameEn} />
            </b>
          </span>
        </a>
      )}
      <div className="h-h2row">
        <h2 className="h-h2">Studio recordings</h2>
        <a className="h-count" href="#/2/library/studio">
          See all
        </a>
      </div>
      <div className="h-row">
        {studio.map((r, i) => {
          const n = r.surahs.filter((s) => s.url).length
          const count = n >= 114 ? '114' : `${n} of 114 surahs so far`
          return (
            <a key={r.id} className="h-studio press" href={`#/2/reciter/${encodeURIComponent(r.id)}`}>
              <Avatar person={{ id: r.id, name: r.name, photo: r.photo ?? null, frame: r.frames?.card ?? null }} size={136} round={false} tint={TINTS[i % TINTS.length]} vt={photoVt(r.id)} />
              <span className="h-studio-text">
                <b><Name text={r.nameEn} /></b>
                <span>{r.tagEn ? `${r.tagEn} · ${count}` : n >= 114 ? 'Complete · 114' : count}</span>
              </span>
            </a>
          )
        })}
      </div>
    </div>
  )
}
