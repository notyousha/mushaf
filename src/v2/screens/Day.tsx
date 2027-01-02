import { useEffect, useState } from 'react'
import { yearRows } from '../../catalog/mosques'
import { loadTimings } from '../../mushaf/data'
import { surahPage } from '../../mushaf/divisions'
import { CITY_NAME, CITY_PLACE, type City } from '../haramain'
import { SurahMark } from '../SurahMark'
import { t, useLang } from '../words'
import { useHistory } from '../history'
import { meta, plainAr } from './common'

/** Al-Kahf on Friday, Al-Mulk at night, Ya-Sin otherwise; the others stand under it. */
const OFTEN = [18, 67, 36, 56, 32]
export const ofTheDay = (d: Date): [title: string, surah: number] => (d.getDay() === 5 ? ['Friday', 18] : d.getHours() >= 19 || d.getHours() < 4 ? ['Tonight', 67] : ['Read often', 36])

/** How long he takes over each, from the times of his own recording. */
function useMinutes(reciter: string) {
  const [min, setMin] = useState<Record<number, number>>({})
  useEffect(() => {
    let live = true
    loadTimings(reciter).then(
      (x) => live && setMin(Object.fromEntries(OFTEN.flatMap((s) => (([, words] = [0, []]) => (words.length ? [[s, Math.max(1, Math.round(words[words.length - 1] / 60000))]] : []))(x?.surahs[String(s)]?.at(-1) as [number, number[]] | undefined)))),
      () => {},
    )
    return () => {
      live = false
    }
  }, [reciter])
  return min
}

/** What is read today, each surah as its own flower, a petal for every ayah. */
export function Day({ reciter }: { reciter: string }) {
  const [title, first] = ofTheDay(new Date())
  const lang = useLang()
  const min = useMinutes(reciter)
  const { open, by } = useHistory()
  const heard = (s: number) => {
    if (by[reciter]?.includes(s)) return 1
    const x = open.find((o) => o.r === reciter && o.s === s)
    return x?.d ? x.t / x.d : 0
  }
  const name = (s: number) => (lang === 'ar' ? plainAr(meta(s).name) : meta(s).nameEn)
  const long = (s: number) => min[s] && t('{n} min', { n: min[s] })
  return (
    <section className="nh-day">
      <h2>{t(title)}</h2>
      <a className="nh-first press" href={`#/2/mushaf/${surahPage(first)}`}>
        <SurahMark reciter={reciter} surah={first} heard={heard(first)} size={320} className="nh-big" />
        {/* The owner asked for it beside the English (1 January 2027); in Arabic the card says it already. */}
        {lang !== 'ar' && (
          <span className="nh-core">
            <span lang="ar" dir="rtl" translate="no">
              {plainAr(meta(first).name)}
            </span>
          </span>
        )}
        <b>{name(first)}</b>
        {lang === 'en' && meta(first).translation !== meta(first).nameEn && <i>{meta(first).translation}</i>}
        <small>
          <span>{meta(first).ayahs} ayahs</span>
          <span>{long(first)}</span>
        </small>
      </a>
      <div className="nh-four">
        {OFTEN.filter((s) => s !== first).map((s) => (
          <a key={s} className="press" href={`#/2/mushaf/${surahPage(s)}`}>
            <SurahMark reciter={reciter} surah={s} heard={heard(s)} size={64} />
            <span>
              <b>{name(s)}</b>
              <small>{long(s)}</small>
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}

/** The Taraweeh of both mosques: each place from above, and the years there are. */
export function Nights({ cities }: { cities: City[] }) {
  return (
    <section className="nh-day">
      <h2>{t('Taraweeh')}</h2>
      {cities.map((c) => {
        const years = yearRows(CITY_PLACE[c]).map((r) => r.year)
        return (
          <a key={c} className="nh-night press" data-city={c} href={`#/2/library/${CITY_PLACE[c]}`} aria-label={t(`Taraweeh from ${CITY_NAME[c]}`)}>
            <i className={`from-above ${CITY_PLACE[c]}`} aria-hidden="true" />
            <b>{t(CITY_NAME[c])}</b>
            <small>{t('{a} to {b}', { a: Math.min(...years), b: Math.max(...years) })}</small>
          </a>
        )
      })}
    </section>
  )
}
