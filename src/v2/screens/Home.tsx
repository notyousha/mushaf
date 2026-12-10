import { useRef, type CSSProperties } from 'react'
import { HOME_RECITERS } from '../../catalog/home'
import { PLACES, surahSeconds, type Place } from '../../catalog/mosques'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import type { Person } from '../people'
import { surahOfPage } from '../../mushaf/divisions'
import { useTilt } from '../tilt'
import { LAST_PRACTICE_KEY } from './PageScreen'
import { Avatar } from './Find'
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

      <p className="h-greet">As-salāmu ʿalaykum.{m ? ' Pick up where you left off.' : ''}</p>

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
              <Avatar person={{ id: r.id, name: r.name, photo: r.photo ?? null, frame: r.frames?.card ?? null }} size={136} round={false} tint={TINTS[i % TINTS.length]} />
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
