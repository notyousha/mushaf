import { replaceHash } from '../nav'
import { useId, useState } from 'react'
import { buildView, surahMeta } from '../../catalog/load'
import type { Reciter } from '../../catalog/types'
import { Back, PLACE_NAME, placeOf, plainAr, yearOf, type Now } from './common'
import { Avatar, photoVt } from './Find'
import { aboutOf, type About } from '../bios'
import { useSaved } from '../downloads'
import { SaveAll, SaveOne } from '../SaveAll'
import { t, useLang } from '../words'

function subtitle(r: Reciter): string {
  const place = placeOf(r.id)
  if (place) return `${PLACE_NAME[place]} · Ramadan ${yearOf(r.id)}`
  return r.nameEn
}

/** Who he is. A phone shows the first sentence or two, and the rest opens on a tap; a wide screen shows it all. */
function AboutReciter({ about, name }: { about: About; name: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const more = about.rest.length > 0 || about.facts.length > 0 || !!about.profile
  return (
    <section className="rc-bio" aria-label={`About ${name}`}>
      <p className="rc-bio-title">
        {about.title && `${about.title} · `}
        <span dir="rtl">{about.nameAr}</span>
      </p>
      <p className="rc-bio-lead">{about.lead}</p>
      {more && (
        <>
          <div className={`rc-bio-fold${open ? ' open' : ''}`} id={id}>
            <div>
              {about.rest.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {about.facts.length > 0 && (
                <dl className="rc-bio-facts">
                  {about.facts.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {about.profile && (
                <a className="rc-bio-more press" href={`#/2/imam/${about.profile}`}>
                  Full biography and Haramain recordings
                </a>
              )}
              {about.source && (
                <a className="rc-bio-src" href={about.source.url} target="_blank" rel="noreferrer">
                  Source: {about.source.name}
                </a>
              )}
            </div>
          </div>
          <button className="rc-bio-toggle press" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            {open ? t('Show less') : t('Read more')}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </>
      )}
    </section>
  )
}

/** siblings: the same reciter's other studio recordings, offered as a switcher above the surahs. */
export function ReciterPage({ reciter, siblings = [], now, playing, onPlay }: { reciter: Reciter; siblings?: Reciter[]; now: Now | null; playing: boolean; onPlay: (s: number) => void }) {
  const views = buildView(reciter, surahMeta)
  const released = views.filter((v) => v.released)
  // A studio reciter who also leads prayer in the Haramain gets the same photo and biography as there.
  const about = placeOf(reciter.id) ? null : aboutOf(reciter.id, reciter.name)
  const saved = useSaved(reciter.id)
  const lang = useLang()
  return (
    <>
      {!placeOf(reciter.id) && (
        <div className="rc-photo">
          <Avatar person={{ id: reciter.id, name: reciter.name, photo: reciter.photo ?? null, frame: reciter.frames?.card ?? null }} size={112} round={false} vt={photoVt(reciter.id)} />
        </div>
      )}
      <h1 className="sh-h1">{placeOf(reciter.id) ? `Ramadan ${yearOf(reciter.id)}` : reciter.nameEn}</h1>
      <p className="sh-sub">
        {placeOf(reciter.id) && `${subtitle(reciter)} · `}{released.length} of 114 surahs
      </p>
      {reciter.riwayah && <p className="rc-riwayah">{t("Recited in {riwayah}. The app's pages are Hafs from Asim, so some words differ from what you hear.", { riwayah: (/^(ar|ur)$/.test(lang) && reciter.tag) || reciter.riwayahEn || reciter.riwayah })}</p>}
      {about && <AboutReciter about={about} name={reciter.nameEn} />}
      {siblings.length > 1 && (
        <div className="rc-takes" role="group" aria-label={`${siblings.length} recordings`}>
          <p className="rc-takes-h">{siblings.length} recordings</p>
          {siblings.map((r) => {
            const n = r.surahs.filter((s) => s.url).length
            return (
              <button key={r.id} className="rc-take press" aria-pressed={r.id === reciter.id} onClick={() => replaceHash(`#/2/reciter/${encodeURIComponent(r.id)}`)}>
                <b>{r.tagEn ?? r.mushafEn ?? 'Full mushaf'}</b>
                <span>{n >= 114 ? 'All 114 surahs' : `${n} of 114 surahs`}</span>
              </button>
            )
          })}
        </div>
      )}
      <SaveAll reciter={reciter} />
      <ul className="sh-list">
        {views.map((v) => {
          const on = now?.reciter.id === reciter.id && now.view.surah === v.surah
          return (
            <li key={v.surah} className="sv-row">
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
              {v.released && <SaveOne reciter={reciter} surah={v.surah} name={v.nameEn} saved={!!saved?.has(v.surah)} />}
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
          <b>{placeOf(r.id) ? `${PLACE_NAME[placeOf(r.id)!]} · ${yearOf(r.id)}` : r.nameEn}</b>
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
