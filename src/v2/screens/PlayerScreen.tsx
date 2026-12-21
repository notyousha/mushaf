import { useEffect, useRef, useState } from 'react'
import { PLACES } from '../../catalog/mosques'
import { ayahsOfSurah, loadLayout, loadSurahTimings, type Layout, type Timings } from '../../mushaf/data'
import { Glass } from '../glass'
import { Chevron, ceYear, fmt, go, PauseIcon, PlayIcon, placeOf, yearOf, type Player, type Sleep } from './common'

const RATES = [1, 1.25, 1.5, 0.75]

/**
 * The ayah being recited, large, where this recording is timed for this surah; nothing otherwise.
 * The text is rebuilt from the page layout, never typed.
 */
function NowAyah({ reciterId, surah, t }: { reciterId: string; surah: number; t: number }) {
  const [timings, setTimings] = useState<Timings | null>(null)
  const [layout, setLayout] = useState<Layout | null>(null)
  useEffect(() => {
    setTimings(null)
    void loadSurahTimings(reciterId, surah).then(setTimings, () => setTimings(null))
  }, [reciterId, surah])
  useEffect(() => {
    void loadLayout().then(setLayout, () => setLayout(null))
  }, [])
  const verses = timings?.surahs[String(surah)]
  if (!verses || !layout) return null
  const ms = t * 1000
  let a = 0
  for (const [n, starts] of verses) if (starts[0] <= ms && n > a) a = n
  const text = a ? ayahsOfSurah(layout, surah).find((x) => x.ayah === a)?.text : null
  if (!text) return null
  return (
    <div className="pl-ayah" aria-live="off">
      <span key={a} className="pl-ayah-text" dir="rtl">
        {text}
      </span>
      <span className="pl-ayah-n">Ayah {a}</span>
    </div>
  )
}

/** The full player, opened from the mini player. */
/** Off, end of this surah, then 15, 30 and 60 minutes, and round again. */
const nextSleep = (s: Sleep): Sleep =>
  !s ? { kind: 'surah' } : s.kind === 'surah' ? at(15) : s.min === 15 ? at(30) : s.min === 30 ? at(60) : null
const at = (min: number): Sleep => ({ kind: 'time', min, until: Date.now() + min * 60_000 })
const sleepLabel = (s: Sleep) => (!s ? 'Sleep' : s.kind === 'surah' ? 'Surah end' : `${Math.max(1, Math.ceil((s.until - Date.now()) / 60_000))} min`)

export function PlayerScreen({ player, pageOf }: { player: Player; pageOf: (surah: number) => number | null }) {
  const { now, playing, time } = player
  // The keyboard, for the website: space plays and pauses, the arrows go to the previous and next surah, and
  // with Shift they skip 10 s. Not while typing, and not with Ctrl, Alt or Cmd (the browser's own shortcuts).
  const keys = useRef(player)
  keys.current = player
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const p = keys.current
      const t = e.target as HTMLElement | null
      if (!p.now || e.ctrlKey || e.metaKey || e.altKey || t?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === ' ' && !t?.closest('button, a')) {
        e.preventDefault()
        p.toggle()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const back = e.key === 'ArrowLeft'
        e.preventDefault()
        if (e.shiftKey) p.seek(Math.max(0, Math.min(p.time.d || 0, p.time.t + (back ? -10 : 10))))
        else {
          const to = back ? p.near.prev : p.near.next
          if (to) void p.play(p.now.reciter, to.surah)
        }
      }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])
  if (!now) {
    return (
      <div className="pl pl-empty">
        <a className="pl-close press" href="#/2" aria-label="Close player">
          <Chevron dir="down" />
        </a>
        <div className="pl-empty-body">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
            <rect x="3" y="14" width="4" height="6" rx="1.5" />
            <rect x="17" y="14" width="4" height="6" rx="1.5" />
          </svg>
          <h1>Nothing playing</h1>
          <p>Choose a Ramadan from the Haramain, or a studio recitation.</p>
          <a className="pl-empty-go press" href="#/2/library/makkah">
            Taraweeh from Makkah
          </a>
          <a className="pl-empty-alt press" href="#/2/library/studio">
            Studio recordings
          </a>
        </div>
      </div>
    )
  }
  const place = placeOf(now.reciter.id)
  const year = yearOf(now.reciter.id)
  const ce = ceYear(now.reciter)
  const p = time.d ? Math.min(1, time.t / time.d) : 0
  const page = pageOf(now.view.surah)
  return (
    <div className="pl">
      <div className="pl-top">
        <button className="pl-close press" onClick={() => (history.length > 1 ? history.back() : go(''))} aria-label="Close player">
          <Chevron dir="down" />
        </button>
        <span className="pl-where">{place ? (place === 'makkah' ? 'MASJID AL-HARAM' : 'AN-NABAWI') : (now.reciter.tagEn ?? 'STUDIO').toUpperCase()}</span>
        <span className="pl-spacer" />
      </div>
      <div className={`pl-art${playing ? '' : ' paused'}`}>
        <span className="pl-art-ar" dir="rtl">
          {now.view.name}
        </span>
        <span className="pl-art-sub">
          SURAH {now.view.surah}
          {place ? ` · RAMADAN ${year}` : ''}
        </span>
      </div>
      <NowAyah reciterId={now.reciter.id} surah={now.view.surah} t={time.t} />
      <div className="pl-body">
        <h1>{now.view.nameEn}</h1>
        <p>
          {place ? (now.view.voiceEn ?? PLACES.find((x) => x.place === place)!.en) : now.reciter.nameEn}
          {place && ce ? ` · Ramadan ${ce}` : ''}
        </p>
        {player.error && <p className="pl-error">{player.error}</p>}
        <label className="pl-scrub" style={{ ['--p' as string]: p }}>
          <span className="pl-track" aria-hidden="true">
            <i />
            <b />
          </span>
          <input type="range" min={0} max={time.d || 0} step={1} value={Math.min(time.t, time.d || 0)} onChange={(e) => player.seek(Number(e.target.value))} aria-label="Position" />
        </label>
        <div className="pl-times">
          <span>{fmt(time.t)}</span>
          <span>−{fmt(time.d - time.t)}</span>
        </div>
        <div className="pl-controls">
          <SurahArrow dir="prev" to={player.near.prev} onGo={(n) => void player.play(now.reciter, n)} />
          <button className="pl-skip press" onClick={() => player.seek(Math.max(0, time.t - 10))} aria-label="Back 10 seconds">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
            </svg>
          </button>
          <button className="pl-play press" onClick={player.toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <PauseIcon size={30} w={4.2} /> : <PlayIcon size={30} />}
          </button>
          <button className="pl-skip press" onClick={() => player.seek(Math.min(time.d, time.t + 10))} aria-label="Forward 10 seconds">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4" />
            </svg>
          </button>
          <SurahArrow dir="next" to={player.near.next} onGo={(n) => void player.play(now.reciter, n)} />
        </div>
      </div>
      <Glass radius={30} className="pl-bar">
        <button className="press" onClick={() => player.setRate(RATES[(RATES.indexOf(player.rate) + 1) % RATES.length])} aria-label="Playback speed">
          {player.rate}×
        </button>
        <a className="press" href={`#/2/library/${now.view.surah}${place ? '/' + place : ''}`}>
          Other years
        </a>
        {page ? (
          <a className="press" href={`#/2/mushaf/${page}`}>
            Read
          </a>
        ) : (
          <span />
        )}
        <button className={`press${player.loop ? ' on' : ''}`} onClick={() => player.setLoop(!player.loop)} aria-pressed={player.loop}>
          Repeat
        </button>
        <button className={`press${player.sleep ? ' on' : ''}`} onClick={() => player.setSleep(nextSleep(player.sleep))} aria-label={`Sleep timer: ${sleepLabel(player.sleep)}`}>
          {sleepLabel(player.sleep)}
        </button>
      </Glass>
    </div>
  )
}

/** Previous or next surah by this reciter; disabled, with the reason in its label, past either end of what he released. */
function SurahArrow({ dir, to, onGo }: { dir: 'prev' | 'next'; to: { surah: number; name: string } | null; onGo: (surah: number) => void }) {
  const label = to ? `${dir === 'prev' ? 'Previous' : 'Next'} surah: ${to.name}` : dir === 'prev' ? 'No earlier surah from this reciter' : 'No later surah from this reciter'
  return (
    <button className="pl-surah press" disabled={!to} onClick={() => to && onGo(to.surah)} aria-label={label} title={label}>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={dir === 'next' ? { transform: 'scaleX(-1)' } : undefined}>
        <path d="M6 5h2v14H6zM20 5v14L9.5 12z" />
      </svg>
    </button>
  )
}
