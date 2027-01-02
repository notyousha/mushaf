import { useState } from 'react'
import type { Reciter } from '../../catalog/types'
import { CITY_NAME, ramadanNight, type City } from '../haramain'
import { useHistory } from '../history'
import { SurahMark } from '../SurahMark'
import { fmt, meta, Name, PlayIcon, type Player } from './common'

/** Up to three surahs begun and left, besides the one Home already offers, and the last ones heard to the end. */
export function KeptSurahs({ byId, player, except, onResume }: { byId: Map<string, Reciter>; player: Player; except: string; onResume: (r: Reciter, surah: number, seconds: number) => void }) {
  const { open, log } = useHistory()
  const on = player.now ? `${player.now.reciter.id}:${player.now.view.surah}` : except
  const list = open.filter((x) => byId.has(x.r) && `${x.r}:${x.s}` !== on).slice(0, 3)
  const heard = log.filter((x) => byId.has(x.r)).slice(0, 5)
  if (!list.length && !heard.length) return null
  return (
    <section className="nh-heard" aria-label="Your listening">
      {list.length > 0 && (
        <>
          <h2>Left half heard</h2>
          <ul className="nh-list sq">
            {list.map((x) => (
              <li key={`${x.r}:${x.s}`}>
                <button onClick={() => onResume(byId.get(x.r)!, x.s, x.t)}>
                  <SurahMark reciter={x.r} surah={x.s} heard={x.d ? x.t / x.d : 0} size={56} />
                  <span>
                    <b>{meta(x.s).nameEn}</b>
                    <small>
                      <Name text={byId.get(x.r)!.nameEn} />, {fmt(x.d - x.t)} left
                    </small>
                  </span>
                  <PlayIcon size={18} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {heard.length > 0 && (
        <>
          <h3>Heard to the end</h3>
          <div className="nh-full">
            {heard.map((x) => (
              <a key={x.s} className="press" href={`#/2/surah/${x.s}`}>
                <SurahMark reciter={x.r} surah={x.s} heard={1} size={64} />
                <span>{meta(x.s).nameEn}</span>
              </a>
            ))}
          </div>
        </>
      )}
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
        {`Night ${night} of Ramadan`}
        {night > 20 && night % 2 ? ', an odd night' : ''}, by the Umm al-Qura calendar. {`Taraweeh from ${CITY_NAME[city]}`}.
      </span>
    </a>
  )
}
