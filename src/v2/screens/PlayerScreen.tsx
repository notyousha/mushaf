import { PLACES } from '../../catalog/mosques'
import { Glass } from '../glass'
import { Chevron, ceYear, fmt, go, PauseIcon, PlayIcon, placeOf, yearOf, type Player, type Sleep } from './common'

const RATES = [1, 1.25, 1.5, 0.75]

/** The full player, opened from the mini player. */
/** Off, end of this surah, then 15, 30 and 60 minutes, and round again. */
const nextSleep = (s: Sleep): Sleep =>
  !s ? { kind: 'surah' } : s.kind === 'surah' ? at(15) : s.min === 15 ? at(30) : s.min === 30 ? at(60) : null
const at = (min: number): Sleep => ({ kind: 'time', min, until: Date.now() + min * 60_000 })
const sleepLabel = (s: Sleep) => (!s ? 'Sleep' : s.kind === 'surah' ? 'Surah end' : `${Math.max(1, Math.ceil((s.until - Date.now()) / 60_000))} min`)

export function PlayerScreen({ player, pageOf }: { player: Player; pageOf: (surah: number) => number | null }) {
  const { now, playing, time } = player
  if (!now) {
    return (
      <div className="pl pl-empty">
        <a className="pl-close press" href="#/2" aria-label="Close player">
          <Chevron dir="down" />
        </a>
        <p>Nothing is playing yet.</p>
        <a className="pl-empty-go press" href="#/2/library/makkah">
          Choose a recording
        </a>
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
          <button className="pl-skip press" onClick={() => player.seek(Math.max(0, time.t - 10))} aria-label="Back 10 seconds">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
            </svg>
          </button>
          <button className="pl-play press" onClick={player.toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <PauseIcon size={30} w={4.2} /> : <PlayIcon size={30} />}
          </button>
          <button className="pl-skip press" onClick={() => player.seek(Math.min(time.d, time.t + 10))} aria-label="Forward 10 seconds">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4" />
            </svg>
          </button>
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
