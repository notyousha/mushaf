import { useState } from 'react'
import type { Reciter } from '../../catalog/types'
import { CITY_NAME, FIVE, hhmm, isFriday, prayerTimes, ramadanNight, type City } from '../haramain'
import { useHistory } from '../history'
import { prayerName } from '../salah'
import { fmt, meta, Name, PlayIcon, type Player } from './common'

/** Up to three surahs begun and left, besides the one Home already offers, and the last ones heard to the end. */
export function KeptSurahs({ byId, player, except, onResume }: { byId: Map<string, Reciter>; player: Player; except: string; onResume: (r: Reciter, surah: number, seconds: number) => void }) {
  const { open, log } = useHistory()
  const on = player.now ? `${player.now.reciter.id}:${player.now.view.surah}` : except
  const list = open.filter((x) => byId.has(x.r) && `${x.r}:${x.s}` !== on).slice(0, 3)
  const heard = log.filter((x) => byId.has(x.r)).slice(0, 5)
  if (!list.length && !heard.length) return null
  return (
    <section className="hs-sec" aria-label="Your listening">
      {list.length > 0 && (
        <>
          <h2 className="hs-h2">Left half heard</h2>
          <ul className="hp-kept">
            {list.map((x) => (
              <li key={`${x.r}:${x.s}`}>
                <button className="press" onClick={() => onResume(byId.get(x.r)!, x.s, x.t)}>
                  <PlayIcon size={15} />
                  <span>
                    <b>{meta(x.s).nameEn}</b>
                    <Name text={byId.get(x.r)!.nameEn} />, {fmt(x.d - x.t)} left
                  </span>
                  <i style={{ width: `${Math.min(100, (100 * x.t) / x.d)}%` }} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {heard.length > 0 && (
        <p className="hp-log">
          Heard to the end:{' '}
          {heard.map((x, i) => (
            <a key={x.s} href={`#/2/surah/${x.s}`}>
              {i ? ', ' : ''}
              {meta(x.s).nameEn}
            </a>
          ))}
        </p>
      )}
    </section>
  )
}

/** The five prayers of the day in both cities, and how many minutes apart they are. */
export function TwoCities({ date }: { date: string }) {
  const mk = prayerTimes(date, 'mk')
  const md = prayerTimes(date, 'md')
  return (
    <section className="hs-sec" aria-label="Prayer times in both cities">
      <h2 className="hs-h2">Side by side</h2>
      <table className="hp-two">
        <thead>
          <tr>
            <th scope="col">Saudi time</th>
            {(['mk', 'md'] as City[]).map((c) => (
              <th key={c} scope="col">
                {CITY_NAME[c]}
              </th>
            ))}
            <th scope="col">Madinah is</th>
          </tr>
        </thead>
        <tbody>
          {FIVE.map((p) => {
            const d = md[p] - mk[p]
            return (
              <tr key={p}>
                <th scope="row">{p === 'dhuhr' && isFriday(date) ? "Jumu'ah" : prayerName(p)}</th>
                <td>{hhmm(mk[p])}</td>
                <td>{hhmm(md[p])}</td>
                <td>{d ? `${Math.abs(d)} min ${d > 0 ? 'later' : 'earlier'}` : 'the same'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/** The first and the last ten nights of Ramadan, by the Umm al-Qura calendar, which a local sighting can differ from by a day. */
export function RamadanNights({ city, place }: { city: City; place: string }) {
  const [night] = useState(() => ramadanNight(city))
  if (!night || (night > 10 && night < 21)) return null
  return (
    <a className="hp-nights press" href={`#/2/library/${place}`}>
      <b>{night > 20 ? 'The last ten nights' : 'The first ten nights'}</b>
      <span>
        Night {night} of Ramadan{night > 20 && night % 2 ? ', an odd night' : ''}, by the Umm al-Qura calendar. Taraweeh from {CITY_NAME[city]}.
      </span>
    </a>
  )
}
