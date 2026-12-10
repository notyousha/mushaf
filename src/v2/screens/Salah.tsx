import { useEffect, useState } from 'react'
import { surahMeta } from '../../catalog/load'
import { PLACES } from '../../catalog/mosques'
import { PRAYER_NAME, loadPrayers, makkahToday, prayerReciter, shiftDay, type Prayer } from '../salah'
import { Chevron, PLACE_NAME, type Player } from './common'

const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The Haramain's Fajr, Maghrib and Isha for one day, newest first, a day at a time back to 2006. */
export function SalahPage({ date, player }: { date?: string; player: Player }) {
  const [day, setDay] = useState<{ date: string; prayers: Prayer[] } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setDay(null)
    setError('')
    loadPrayers(date).then(
      (d) => live && setDay(d),
      (e: Error) => live && setError(e.message),
    )
    return () => {
      live = false
    }
  }, [date])

  const shown = day?.date ?? date
  const next = shown ? shiftDay(shown, 1) : null
  return (
    <div className="fd sh-pad">
      <div className="tm-head">
        <a className="tm-back" href="#/2">
          <Chevron />
          Home
        </a>
        <span className="h-eyebrow">THE HARAMAIN · DAILY PRAYERS</span>
        <h1 className="sh-h1">{shown ? longDate(shown) : 'Today'}</h1>
        <p className="sh-sub">Fajr, Maghrib and Isha as prayed in Makkah and Madinah.</p>
        {shown && (
          <div className="fd-chips" role="group" aria-label="Choose the day">
            <a className="fd-chip press" href={`#/2/salah/${shiftDay(shown, -1)}`}>
              Day before
            </a>
            {next && next <= makkahToday() && (
              <a className="fd-chip press" href={`#/2/salah/${next}`}>
                Day after
              </a>
            )}
          </div>
        )}
      </div>

      {error && (
        <p className="tm-empty" role="alert">
          {error}
        </p>
      )}
      {!day && !error && <p className="tm-empty" role="status">Loading the prayers…</p>}
      {day && day.prayers.length === 0 && <p className="tm-empty">No prayers are posted for this day yet.</p>}

      {day &&
        PLACES.map(({ place }) => {
          const here = day.prayers.filter((p) => p.place === place)
          if (!here.length) return null
          return (
            <section key={place}>
              <h2 className="sh-h2">{PLACE_NAME[place]}</h2>
              <ul className="sh-list">
                {here.map((p) => {
                  const r = prayerReciter(p)
                  const on = player.now?.reciter.id === r.id
                  const first = surahMeta.find((m) => m.surah === p.surahs[0])
                  return (
                    <li key={r.id}>
                      <button className={`sh-item sh-surah press${on ? ' on' : ''}`} onClick={() => (on ? player.toggle() : void player.play(r, p.surahs[0]))}>
                        <span className="sh-surah-text">
                          <b>
                            {PRAYER_NAME[p.prayer]} · {p.imam}
                          </b>
                          <span className="sh-sub">{p.passage}</span>
                        </span>
                        {first && (
                          <span className="sh-item-ar" dir="rtl">
                            {first.name}
                          </span>
                        )}
                        {on && <span className="sh-eq" aria-label={player.playing ? 'Playing' : 'Paused'} data-on={player.playing} />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}

      <p className="sh-sub">
        Recorded and posted daily by <a href="http://www.haramain.info/">Haramain Recordings</a>; the audio streams from Quran.com's QuranicAudio. Jumu'ah is not here yet.
      </p>
    </div>
  )
}
