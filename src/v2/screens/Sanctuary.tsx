import { useState, type CSSProperties } from 'react'
import { HaramainScene } from '../HaramainScene'
import { CITY_NAME, CITY_PLACE, FIVE, IMAMS, MOSQUE_AR, hhmm, latestOf, passageOf, recPrayers, shortName, todayStrip, until, useHaramain, useMinute, weekFor, type City, type Slot } from '../haramain'
import { prayerPulse } from '../sceneGeometry'
import { prayerName } from '../salah'
import { surahSeconds } from '../../catalog/mosques'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import { surahOfPage } from '../../mushaf/divisions'
import { Face, Toggle, dayShort, useCity, usePlayRec } from './Haramain'
import { fmt, meta, PauseIcon, PlayIcon, placeOf, yearOf, type Player } from './common'
import { LAST_READ_KEY } from './PageScreen'
import '../haramain.css'


const inRamadan = (d: Date) => {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }).formatToParts(d).find((p) => p.type === 'month')?.value === '9'
  } catch {
    return false
  }
}

/**
 * Home's top, "the Sanctuary": the live scene of the chosen mosque, then one tap to each thing worth doing
 * now, then the day as a 24-hour dial and the week's imams. Everything comes from the same feed and
 * computed prayer times as the Haramain tab; a card with nothing real to show is left out.
 */
export function Sanctuary({ player, reciters, byId, resume, onResume }: { player: Player; reciters: Reciter[]; byId: Map<string, Reciter>; resume: Position | null; onResume: (r: Reciter, surah: number, seconds: number) => void }) {
  const [city, setCity] = useCity()
  const { feed } = useHaramain()
  const now = useMinute()
  const strip = todayStrip(feed, city, now)
  const latest = latestOf(feed, city)
  const rp = usePlayRec(player)
  const lastBegan = [...strip.slots].reverse().find((x) => x.state === 'past')
  const sinceLast = lastBegan ? strip.minute - lastBegan.time : 99
  const next = strip.slots.find((s) => s.state === 'next')
  const nextImam = next?.imam && IMAMS[next.imam] ? next.imam : null

  const rr = resume ? byId.get(resume.reciterId) : undefined
  const m = resume && rr ? meta(resume.surah) : null
  const dur = resume && rr && placeOf(rr.id) && yearOf(rr.id) ? surahSeconds(placeOf(rr.id)!, yearOf(rr.id)!, resume.surah) : null
  const read = Number(localStorage.getItem(LAST_READ_KEY)) || 0

  const place = CITY_PLACE[city]
  const years = reciters.filter((r) => placeOf(r.id) === place).map((r) => yearOf(r.id) ?? 0)
  const lastYear = years.length ? Math.max(...years) : 0
  const ramadan = inRamadan(new Date())
  const taraweeh = ramadan ? (feed?.recs.filter((r) => r.c === city && r.p === 'taraweeh' && recPrayers(r).length).sort((a, b) => b.d.localeCompare(a.d))[0] ?? null) : null

  return (
    <div className="hr hs" data-city={city} style={{ '--dir': city === 'mk' ? 1 : -1 } as CSSProperties}>
      <section className="hs-stage hr-hero-scene" aria-label={`${CITY_NAME[city]} now`}>
        <HaramainScene city={city} place="hero" player={player} pulse={(t) => prayerPulse(strip.next.wait, sinceLast, t)} />
        <div className="hs-stage-foot">
          <Toggle city={city} onChange={setCity} />
          <p className="hs-time">
            <b>{hhmm(Math.floor(strip.minute))}</b> in {CITY_NAME[city]}
          </p>
        </div>
      </section>

      <div className="hs-grid">
        {resume && rr && m && (
          <button className="hs-card hs-wide press" onClick={() => onResume(rr, resume.surah, resume.seconds)}>
            <Mataf part={dur ? Math.min(1, resume.seconds / dur) : 0} />
            <span className="hs-text">
              <b>Continue {m.nameEn}</b>
              <span>
                {placeOf(rr.id) ? (rr.surahs.find((s) => s.surah === resume.surah)?.voiceEn ?? rr.nameEn) : rr.nameEn} · {dur ? `${fmt(dur - resume.seconds)} left` : `from ${fmt(resume.seconds)}`}
              </span>
            </span>
          </button>
        )}

        <a className="hs-card press" href={`#/2/haramain/${place}`}>
          {nextImam ? <Face kind="imam" id={nextImam} name={IMAMS[nextImam].title} size={44} /> : <span className="hr-face hr-mono" aria-hidden="true" />}
          <span className="hs-text">
            <b className="hs-num">
              {strip.next.name} in {until(strip.next.wait)}
            </b>
            <span>{next ? `${hhmm(next.time)}${nextImam ? ` · ${shortName(nextImam)}` : ''}` : `Tomorrow in ${CITY_NAME[city]}`}</span>
          </span>
        </a>

        {latest && (
          <button className={`hs-card press${rp.on(latest) ? ' on' : ''}`} onClick={() => rp.play(latest)}>
            <span className="hs-play" aria-hidden="true">
              {rp.on(latest) && player.playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </span>
            <span className="hs-text">
              <b>
                {prayerName(latest.p)}, {dayShort(latest.d)}
              </b>
              <span>
                {shortName(latest.parts[0]?.im ?? latest.im[0])} · {passageOf(latest.s)}
              </span>
            </span>
          </button>
        )}

        <div className="hs-card hs-live">
          <span className="hs-text">
            <b>
              <i className="hr-dot" aria-hidden="true" /> Watch live
            </b>
          </span>
          <span className="hs-live-row">
            <a className="press" href="#/2/live/makkah">
              Makkah
            </a>
            <a className="press" href="#/2/live/madinah">
              Madinah
            </a>
          </span>
        </div>

        {taraweeh ? (
          <button className={`hs-card press${rp.on(taraweeh) ? ' on' : ''}`} onClick={() => rp.play(taraweeh)}>
            <span className="hs-play" aria-hidden="true">
              {rp.on(taraweeh) && player.playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </span>
            <span className="hs-text">
              <b>Taraweeh, {dayShort(taraweeh.d)}</b>
              <span>{shortName(taraweeh.parts[0]?.im ?? taraweeh.im[0])}</span>
            </span>
          </button>
        ) : (
          lastYear > 0 && (
            <a className="hs-card press" href={`#/2/library/${place}`}>
              <span className="hs-moon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M15.5 3.2A9 9 0 1 0 20.8 15a7.2 7.2 0 0 1-5.3-11.8z" />
                </svg>
              </span>
              <span className="hs-text">
                <b>Taraweeh archive</b>
                <span>
                  {years.length} Ramadans in {CITY_NAME[city]}, to {lastYear}
                </span>
              </span>
            </a>
          )
        )}

        <a className="hs-card press" href={`#/2/mushaf/${read || 1}`}>
          <span className="hs-moon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
              <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" />
            </svg>
          </span>
          <span className="hs-text">
            <b>{read ? 'Continue reading' : 'Open the Mushaf'}</b>
            <span>{read ? `${meta(surahOfPage(read)).nameEn} · page ${read}` : 'Al-Fatihah · page 1'}</span>
          </span>
        </a>
      </div>

      <Dial city={city} slots={strip.slots} minute={strip.minute} player={player} />

      <Week city={city} feed={feed} date={strip.date} />
    </div>
  )
}

/** The Continue card's ring, drawn as the mataf: the Kaaba at the centre and the circuit filling round it. */
function Mataf({ part }: { part: number }) {
  const c = 2 * Math.PI * 20
  return (
    <span className="hs-mataf" role="img" aria-label={part ? `${Math.round(part * 100)}% heard` : 'Where you stopped'}>
      <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="3" strokeDasharray="1 3.2" strokeLinecap="round" />
        <circle cx="24" cy="24" r="20" fill="none" stroke="var(--tint)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${part * c} ${c}`} transform="rotate(-90 24 24)" />
        <rect x="20" y="20" width="8" height="8" rx="1" fill="currentColor" transform="rotate(-12 24 24)" />
      </svg>
    </span>
  )
}

const angle = (min: number) => (min / 1440) * 2 * Math.PI - Math.PI / 2
const at = (min: number, r: number): [number, number] => [120 + r * Math.cos(angle(min)), 120 + r * Math.sin(angle(min))]

/**
 * The Salah dial: the Saudi day as a 24-hour ring, midnight at the top. The five prayers are beads at their
 * computed times, the hand is the time in Saudi Arabia now, and the arc from the last prayer to the next is
 * filled. A bead opens who leads that prayer and its recording once posted.
 */
function Dial({ city, slots, minute, player }: { city: City; slots: Slot[]; minute: number; player: Player }) {
  const [pick, setPick] = useState<number | null>(null)
  const rp = usePlayRec(player)
  const nextI = slots.findIndex((s) => s.state === 'next')
  const lastI = nextI < 0 ? 4 : nextI - 1
  const from = lastI >= 0 ? slots[lastI].time : 0
  const arc = (() => {
    const [x0, y0] = at(from, 100)
    const [x1, y1] = at(minute, 100)
    const span = (minute - from + 1440) % 1440
    return span < 1 ? '' : `M${x0} ${y0}A100 100 0 ${span > 720 ? 1 : 0} 1 ${x1} ${y1}`
  })()
  const [hx, hy] = at(minute, 84)
  const sel = pick !== null ? slots[pick] : null
  const selRec = sel?.rec && recPrayers(sel.rec).length ? sel.rec : null

  return (
    <section className="hs-dial-wrap" aria-label="Today's prayers in Saudi time">
      <div className="hs-dial">
        <svg viewBox="0 0 240 240" aria-hidden="true">
          <circle cx="120" cy="120" r="100" fill="none" stroke="var(--line-2)" strokeWidth="2" />
          {Array.from({ length: 24 }, (_, h) => {
            const [a, b] = at(h * 60, h % 6 ? 94 : 90)
            const [c, d] = at(h * 60, 100)
            return <line key={h} x1={a} y1={b} x2={c} y2={d} stroke="var(--line-2)" strokeWidth={h % 6 ? 1 : 2} />
          })}
          {arc && <path d={arc} fill="none" stroke="var(--tint)" strokeWidth="4" strokeLinecap="round" />}
          <line x1="120" y1="120" x2={hx} y2={hy} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="120" cy="120" r="3" fill="currentColor" />
          {city === 'mk' ? (
            <rect x="111" y="132" width="18" height="18" rx="1.5" fill="currentColor" opacity="0.85" />
          ) : (
            <path d="M110 152v-8a10 10 0 0 1 20 0v8zM120 129v5" fill="var(--tint)" stroke="var(--tint)" strokeWidth="1.5" />
          )}
        </svg>
        {slots.map((s, i) => {
          const [x, y] = at(s.time, 100)
          return (
            <button
              key={s.p}
              className={`hs-bead ${s.state}${pick === i ? ' sel' : ''}`}
              style={{ left: `${(x / 240) * 100}%`, top: `${(y / 240) * 100}%` }}
              aria-pressed={pick === i}
              aria-label={`${s.name} ${hhmm(s.time)}`}
              onClick={() => setPick(pick === i ? null : i)}
            />
          )
        })}
      </div>
      <p className="hs-dial-now hs-num">
        <b>{hhmm(Math.floor(minute))}</b> Saudi time · the arc runs from the last prayer to now
      </p>
      <ol className="hs-dial-list">
        {slots.map((s, i) => (
          <li key={s.p}>
            <button className={`press${pick === i ? ' on' : ''}${s.state === 'next' ? ' next' : ''}`} onClick={() => setPick(pick === i ? null : i)} aria-pressed={pick === i}>
              <b>{s.name}</b> <span className="hs-num">{hhmm(s.time)}</span>
            </button>
          </li>
        ))}
      </ol>
      {sel && (
        <div className="hs-dial-pick" aria-live="polite">
          {sel.imam && IMAMS[sel.imam] ? (
            <a className="hs-who press" href={`#/2/imam/${sel.imam}`}>
              <Face kind="imam" id={sel.imam} name={IMAMS[sel.imam].title} size={40} />
              <span>
                <b>{sel.name}</b> {IMAMS[sel.imam].title}
              </span>
            </a>
          ) : (
            <span className="hs-who">
              <b>{sel.name}</b> Imam not announced
            </span>
          )}
          {selRec ? (
            <button className="hr-btn2 press" onClick={() => rp.play(selRec)}>
              {rp.on(selRec) && player.playing ? 'Pause' : 'Play'}
            </button>
          ) : (
            <span className="hs-soft">{sel.state === 'past' ? 'Recording not posted yet' : `At ${hhmm(sel.time)}`}</span>
          )}
        </div>
      )}
    </section>
  )
}

/** "This week in the Haramain": who the schedule names for each prayer, as faces. */
function Week({ city, feed, date }: { city: City; feed: ReturnType<typeof useHaramain>['feed']; date: string }) {
  const w = weekFor(feed?.weeks ?? [], city, date)
  if (!w) return null
  const rows = FIVE.map((p) => ({ p, id: w[p]?.[0] || w[p]?.[1] || null })).filter((r) => r.id)
  if (!rows.length) return null
  return (
    <section className="hs-week" aria-label="This week in the Haramain">
      <h2 className="hs-h2">
        This week in <span dir="rtl" lang="ar">{MOSQUE_AR[city]}</span>
      </h2>
      <ul>
        {rows.map(({ p, id }) => (
          <li key={p}>
            <a className="press" href={`#/2/imam/${id}`}>
              {IMAMS[id!] ? <Face kind="imam" id={id!} name={IMAMS[id!].title} size={64} /> : <span className="hr-face hr-mono" style={{ width: 64, height: 64 }} aria-hidden="true" />}
              <b>{prayerName(p)}</b>
              <span>{shortName(id)}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
