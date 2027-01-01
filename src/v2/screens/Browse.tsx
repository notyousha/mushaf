import { readingOf } from '../../mushaf/readings'
import { replaceHash } from '../nav'
import { useId, useState } from 'react'
import { buildView, surahMeta } from '../../catalog/load'
import type { Reciter } from '../../catalog/types'
import { Back, glossOf, PauseIcon, PlayIcon, PLACE_NAME, placeOf, plainAr, yearOf, type Now } from './common'
import { Avatar, photoVt } from './Find'
import { aboutOf, type About } from '../bios'
import { useSaved } from '../downloads'
import { SaveAll, SaveOne } from '../SaveAll'
import { SurahMark } from '../SurahMark'
import { Sheet } from '../Sheet'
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
      <p className="rc-bio-lead" lang="en" dir="ltr">{about.lead}</p>
      {more && (
        <>
          <div className={`rc-bio-fold${open ? ' open' : ''}`} id={id}>
            <div>
              {about.rest.map((p) => (
                <p key={p} lang="en" dir="ltr">{p}</p>
              ))}
              {about.facts.length > 0 && (
                <dl className="rc-bio-facts">
                  {about.facts.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd dir="auto">{v}</dd>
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

/** "Warsh from Nafi'": the narrator, and the reader he narrates from. No riwayah means Hafs from Asim. */
function takeOf(r: Reciter): { narrator: string; reader: string } {
  const [narrator, reader] = (r.riwayahEn ?? 'Hafs from Asim').split(' from ')
  return { narrator, reader }
}
const countOf = (r: Reciter) => r.surahs.filter((s) => s.url).length
const takeName = (r: Reciter) => r.tagEn ?? r.mushafEn ?? 'Full mushaf'

/** His other recordings. Two or three stand on the page; more go behind one row, sorted by reader in a sheet. */
function Takes({ all, current }: { all: Reciter[]; current: Reciter }) {
  const [open, setOpen] = useState(false)
  const pick = (r: Reciter) => {
    setOpen(false)
    if (r.id !== current.id) replaceHash(`#/2/reciter/${encodeURIComponent(r.id)}`)
  }
  const note = (r: Reciter) => (countOf(r) >= 114 ? 'All 114 surahs' : `${countOf(r)} of 114 surahs`)
  if (all.length < 4)
    return (
      <div className="rc-takes" role="group" aria-label={`${all.length} recordings`}>
        <p className="rc-takes-h">{all.length} recordings</p>
        {all.map((r) => (
          <button key={r.id} className="rc-take press" aria-pressed={r.id === current.id} onClick={() => pick(r)}>
            <b>{takeName(r)}</b>
            <span>{note(r)}</span>
          </button>
        ))}
      </div>
    )
  const readers = new Map<string, Reciter[]>()
  for (const r of all) readers.set(takeOf(r).reader, [...(readers.get(takeOf(r).reader) ?? []), r])
  return (
    <div className="rc-takes">
      <button className="rc-take rc-take-now press" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <b>{takeName(current)}</b>
        <span>{note(current)}</span>
        <em>
          {all.length} recordings
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 10l4-4 4 4M8 14l4 4 4-4" />
          </svg>
        </em>
      </button>
      {open && (
        <Sheet label="Choose a recording" onClose={() => setOpen(false)}>
          <h2 className="sh-h2">Choose a recording</h2>
          {[...readers].map(([reader, list]) => {
            // Several of one narrator (Al-Husary's three in Hafs) go by their own names.
            const named = new Set(list.map((r) => takeOf(r).narrator)).size === list.length
            return (
              <section key={reader} className="rc-reader" aria-label={reader}>
                <h3>{named ? reader : `${takeOf(list[0]).narrator} from ${reader}`}</h3>
                <div>
                  {list.map((r) => (
                    <button key={r.id} className="press" aria-pressed={r.id === current.id} onClick={() => pick(r)}>
                      {named ? takeOf(r).narrator : (r.tagEn ?? r.mushafEn ?? 'Full mushaf').split(' · ')[0]}
                      {countOf(r) < 114 && <small>{countOf(r)} of 114</small>}
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
        </Sheet>
      )}
    </div>
  )
}

/** siblings: the same reciter's other studio recordings, offered as a switcher above the surahs. */
export function ReciterPage({ reciter, siblings = [], now, playing, onPlay }: { reciter: Reciter; siblings?: Reciter[]; now: Now | null; playing: boolean; onPlay: (s: number) => void }) {
  const views = buildView(reciter, surahMeta)
  const released = views.filter((v) => v.released)
  const mine = now?.reciter.id === reciter.id
  // A studio reciter who also leads prayer in the Haramain gets the same photo and biography as there.
  const about = placeOf(reciter.id) ? null : aboutOf(reciter.id, reciter.name)
  const saved = useSaved(reciter.id)
  const lang = useLang()
  return (
    <>
      {!placeOf(reciter.id) && (
        <div className="rc-photo rc-hero">
          <Avatar person={{ id: reciter.id, name: reciter.name, photo: reciter.photo ?? null, frame: reciter.frames?.card ?? null }} size={232} round={false} vt={photoVt(reciter.id)} big />
        </div>
      )}
      <h1 className="sh-h1">{placeOf(reciter.id) ? `Ramadan ${yearOf(reciter.id)}` : reciter.nameEn}</h1>
      <p className="sh-sub">
        {placeOf(reciter.id) && `${subtitle(reciter)} · `}{released.length} of 114 surahs
      </p>
      {reciter.riwayah && <p className="rc-riwayah">{t(readingOf(reciter) ? 'Recited in {riwayah}. While it plays, the Mushaf shows the words of this reading.' : "Recited in {riwayah}. The app's pages are Hafs from Asim, so some words differ from what you hear.", { riwayah: (/^(ar|ur)$/.test(lang) && reciter.tag) || reciter.riwayahEn || reciter.riwayah })}</p>}
      {released.length > 0 && (
        <div className="fd-acts">
          <button className="fd-go press" data-warm={released[0].url ?? undefined} onClick={() => onPlay(mine ? now.view.surah : released[0].surah)}>
            {mine && playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            {t(mine && playing ? 'Pause' : 'Play')}
          </button>
        </div>
      )}
      {about && <AboutReciter about={about} name={reciter.nameEn} />}
      {siblings.length > 1 && <Takes key={reciter.id} all={siblings} current={reciter} />}
      <SaveAll reciter={reciter} />
      <ul className="sh-list">
        {views.map((v) => {
          const on = now?.reciter.id === reciter.id && now.view.surah === v.surah
          return (
            <li key={v.surah} className="sv-row">
              <button className={`sh-item sh-surah press${on ? ' on' : ''}`} disabled={!v.released} data-warm={v.url ?? undefined} onClick={() => onPlay(v.surah)}>
                <span className="sh-num">{v.surah}</span>
                {v.released && !placeOf(reciter.id) && <SurahMark reciter={reciter.id} surah={v.surah} />}
                <span className="sh-surah-text">
                  <b>{v.nameEn}</b>
                  <span className="sh-sub">{v.released ? (v.voiceEn ?? glossOf(surahMeta[v.surah - 1])) : 'Not recorded yet'}</span>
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
  // Not a component: one made here would be a new kind at every drawing, and the whole list thrown away for it.
  const row = (r: Reciter) => {
    const on = now?.reciter.id === r.id && now.view.surah === n
    return (
      <li key={r.id}>
        <button className={`sh-item sh-surah sh-take press${on ? ' on' : ''}`} data-warm={r.surahs.find((x) => x.surah === n)?.url ?? undefined} onClick={() => onPlay(r)}>
          {!placeOf(r.id) && <Avatar person={{ id: r.id, name: r.name, photo: r.photo ?? null, frame: r.frames?.card ?? null }} size={44} />}
          <span className="sh-surah-text">
          <b>{placeOf(r.id) ? `${PLACE_NAME[placeOf(r.id)!]} · ${yearOf(r.id)}` : r.nameEn}</b>
          <span className="sh-sub">{placeOf(r.id) ? 'Taraweeh' : (r.tagEn ?? r.mushafEn ?? '')}</span>
          </span>
          {on ? <span className="sh-eq" data-on="true" aria-hidden="true" /> : <PlayIcon size={16} />}
        </button>
      </li>
    )
  }
  return (
    <>
      <div className="sh-surah-head">
        <div>
          <h1 className="sh-h1">{meta.nameEn}</h1>
          <p className="sh-sub">
            Surah {n} · {glossOf(meta)} · {meta.ayahs} ayahs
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
            {mosque.map(row)}
          </ul>
        </>
      )}
      <h2 className="sh-h2">Studio · {studio.length}</h2>
      <ul className="sh-list">
        {studio.map(row)}
      </ul>
    </>
  )
}
