import { buildView, surahMeta } from '../../catalog/load'
import { PLACES } from '../../catalog/mosques'
import type { Reciter } from '../../catalog/types'
import { Back, placeOf, plainAr, yearOf, type Now } from './common'
import { Avatar, photoVt } from './Find'
import { IMAMS, profileOfReciter } from '../haramain'

function subtitle(r: Reciter): string {
  const place = placeOf(r.id)
  if (place) return `${PLACES.find((p) => p.place === place)!.en} · Ramadan ${yearOf(r.id)}`
  return r.nameEn
}

/** siblings: the same reciter's other studio recordings, offered as a switcher above the surahs. */
export function ReciterPage({ reciter, siblings = [], now, playing, onPlay }: { reciter: Reciter; siblings?: Reciter[]; now: Now | null; playing: boolean; onPlay: (s: number) => void }) {
  const views = buildView(reciter, surahMeta)
  const released = views.filter((v) => v.released)
  // A studio reciter who also leads prayer in the Haramain gets the same photo and biography as there.
  const prof = placeOf(reciter.id) ? null : profileOfReciter(reciter.id)
  const imam = prof ? IMAMS[prof] : null
  return (
    <>
      {!placeOf(reciter.id) && (
        <div className="rc-photo">
          <Avatar person={{ id: reciter.id, name: reciter.name, photo: reciter.photo ?? null, frame: reciter.frames?.card ?? null }} size={112} round={false} vt={photoVt(reciter.id)} />
        </div>
      )}
      <h1 className="sh-h1">{placeOf(reciter.id) ? `Ramadan ${yearOf(reciter.id)}` : reciter.nameEn}</h1>
      <p className="sh-sub">
        {subtitle(reciter)} · {released.length} of 114 surahs
      </p>
      {imam && prof && (
        <section className="rc-bio" aria-label={`About ${imam.short}`}>
          <p className="rc-bio-title">
            {imam.title} · <span dir="rtl">{imam.nameAr}</span>
          </p>
          {imam.bio[0] && <p>{imam.bio[0]}</p>}
          {imam.facts.length > 0 && (
            <dl className="rc-bio-facts">
              {imam.facts.slice(0, 4).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <a className="rc-bio-more press" href={`#/2/imam/${prof}`}>
            Full biography and Haramain recordings
          </a>
        </section>
      )}
      {siblings.length > 1 && (
        <div className="rc-takes" role="group" aria-label={`${siblings.length} recordings`}>
          <p className="rc-takes-h">{siblings.length} recordings</p>
          {siblings.map((r) => {
            const n = r.surahs.filter((s) => s.url).length
            return (
              <button key={r.id} className="rc-take press" aria-pressed={r.id === reciter.id} onClick={() => location.replace(`#/2/reciter/${encodeURIComponent(r.id)}`)}>
                <b>{r.tagEn ?? r.mushafEn ?? 'Full mushaf'}</b>
                <span>{n >= 114 ? 'All 114 surahs' : `${n} of 114 surahs`}</span>
              </button>
            )
          })}
        </div>
      )}
      <ul className="sh-list">
        {views.map((v) => {
          const on = now?.reciter.id === reciter.id && now.view.surah === v.surah
          return (
            <li key={v.surah}>
              <button className={`sh-item sh-surah press${on ? ' on' : ''}`} disabled={!v.released} data-warm={v.url ?? undefined} onClick={() => onPlay(v.surah)}>
                <span className="sh-num">{v.surah}</span>
                <span className="sh-surah-text">
                  <b>{v.nameEn}</b>
                  <span className="sh-sub">{v.released ? (v.voiceEn ?? v.translation) : 'Not recorded yet'}</span>
                </span>
                <span className="sh-item-ar" dir="rtl">
                  {plainAr(v.name)}
                </span>
                {on && <span className="sh-eq" aria-label={playing ? 'Playing' : 'Paused'} data-on={playing} />}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** One surah, every recording of it: the Haramain years first, newest first, then the studio. */
export function SurahPage({ n, reciters, now, onPlay }: { n: number; reciters: Reciter[]; now: Now | null; onPlay: (r: Reciter) => void }) {
  const meta = surahMeta.find((m) => m.surah === n)!
  const has = (r: Reciter) => r.surahs.some((s) => s.surah === n && s.url)
  const mosque = reciters.filter((r) => placeOf(r.id) && has(r)).sort((a, b) => (yearOf(b.id) ?? 0) - (yearOf(a.id) ?? 0))
  const studio = reciters.filter((r) => !placeOf(r.id) && has(r))
  const Row = ({ r }: { r: Reciter }) => {
    const on = now?.reciter.id === r.id && now.view.surah === n
    return (
      <li>
        <button className={`sh-item press${on ? ' on' : ''}`} data-warm={r.surahs.find((x) => x.surah === n)?.url ?? undefined} onClick={() => onPlay(r)}>
          <b>{placeOf(r.id) ? `${PLACES.find((p) => p.place === placeOf(r.id))!.en} · ${yearOf(r.id)}` : r.nameEn}</b>
          <span className="sh-sub">{placeOf(r.id) ? 'Taraweeh' : (r.tagEn ?? r.mushafEn ?? '')}</span>
        </button>
      </li>
    )
  }
  return (
    <>
      <div className="sh-surah-head">
        <div>
          <span className="sh-eyebrow">SURAH {n}</span>
          <h1 className="sh-h1">{meta.nameEn}</h1>
          <p className="sh-sub">
            {meta.translation} · {meta.ayahs} ayahs
          </p>
        </div>
        <span className="sh-surah-ar" dir="rtl">
          {plainAr(meta.name)}
        </span>
      </div>
      <a className="sh-link" href={`#/2/library/${n}`}>
        Every Ramadan of {meta.nameEn} in the time machine
      </a>
      {mosque.length > 0 && (
        <>
          <h2 className="sh-h2">In the Haramain · {mosque.length}</h2>
          <ul className="sh-list">
            {mosque.map((r) => (
              <Row key={r.id} r={r} />
            ))}
          </ul>
        </>
      )}
      <h2 className="sh-h2">Studio · {studio.length}</h2>
      <ul className="sh-list">
        {studio.map((r) => (
          <Row key={r.id} r={r} />
        ))}
      </ul>
    </>
  )
}
