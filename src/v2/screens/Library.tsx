import { Lens, LensOn } from '../Lens'
import { useState } from 'react'
import { PLACES, imamsOf, surahSeconds, type Place } from '../../catalog/mosques'
import type { Reciter } from '../../catalog/types'
import { Glass } from '../glass'
import { Back, ceYear, fmt, isArabic, meta, placeOf, plainAr, yearOf, type Player } from './common'

/** The time machine: one surah, every Ramadan on record, from either mosque. */
export function Library({ reciters, surah, place, player }: { reciters: Reciter[]; surah: number; place?: Place; player: Player }) {
  const m = meta(surah)
  const yearsAt = (p: Place) =>
    reciters
      .filter((r) => placeOf(r.id) === p && r.surahs.some((s) => s.surah === surah && s.url))
      .sort((a, b) => (yearOf(b.id) ?? 0) - (yearOf(a.id) ?? 0))
  const [p, setP] = useState<Place>(place ?? 'makkah')
  const list = yearsAt(p)

  return (
    <div className="tm">
      <div className="tm-head">
        <Back to="#/2" />
        <div className="tm-title">
          <div>
            <h1>{m.nameEn}</h1>
            <p>The same surah, every Ramadan on record.</p>
          </div>
          {isArabic() ? (
            <a className="tm-ar" dir="rtl" href="#/2/search" aria-label="Choose another surah">
              {plainAr(m.name)}
            </a>
          ) : (
            <a className="tm-other" href="#/2/search" aria-label="Choose another surah">
              Surahs
            </a>
          )}
        </div>
        <Glass radius={23} className="tm-seg" data-glass-host="" role="tablist" aria-label="Mosque">
          <Lens value={p} />
          {PLACES.map((x) => (
            <button key={x.place} role="tab" aria-selected={p === x.place} className={p === x.place ? 'on' : ''} onClick={() => setP(x.place)}>
              {p === x.place && <LensOn />}
              {x.place === 'makkah' ? 'Makkah' : 'Madinah'} · {yearsAt(x.place).length}
            </button>
          ))}
        </Glass>
      </div>

      <div className="tm-list">
        <span className="tm-rail" aria-hidden="true" />
        {list.length === 0 && <p className="tm-empty">No Ramadan from this mosque has {m.nameEn} on record.</p>}
        {list.map((r) => {
          const y = yearOf(r.id)!
          const entry = r.surahs.find((s) => s.surah === surah)!
          const on = player.now?.reciter.id === r.id && player.now.view.surah === surah
          const secs = surahSeconds(p, y, surah)
          const imams = imamsOf(p, y)
          // A named voice for this surah where the year records one; otherwise the year's imams, counted past two.
          const who = entry.voiceEn ?? (imams.length > 2 ? `${imams.length} imams led this Ramadan` : imams.map((i) => i.nameEn).join(' and '))
          return (
            <button key={r.id} className={`tm-year press${on ? ' on' : ''}`} data-warm={entry.url ?? undefined} onClick={() => (on ? player.toggle() : void player.play(r, surah))}>
              <span className={`tm-dot${on && player.playing ? ' tm-eq' : ''}`} aria-hidden="true">
                {on && player.playing && (
                  <>
                    <i />
                    <i />
                    <i />
                  </>
                )}
              </span>
              <span className="tm-year-text">
                <span className="tm-year-top">
                  <span className="tm-year-name">Ramadan {y}</span>
                  <span className="tm-ce">{ceYear(r) ?? ''}</span>
                </span>
                <span className="tm-who">{who}</span>
                <span className="tm-len">
                  {secs ? fmt(secs) : '–:––'} · {(entry.bytes / 1e6).toFixed(1)} MB
                  {on ? (player.playing ? ' · Playing' : ' · Paused') : ''}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
