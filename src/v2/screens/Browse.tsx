import { useMemo, useState } from 'react'
import { buildView, surahMeta } from '../../catalog/load'
import { PLACES } from '../../catalog/mosques'
import { searchSurahs } from '../../catalog/search'
import type { Reciter, SurahView } from '../../catalog/types'
import { placeOf, yearOf, type Now } from './common'

function subtitle(r: Reciter): string {
  const place = placeOf(r.id)
  if (place) return `${PLACES.find((p) => p.place === place)!.en} · Ramadan ${yearOf(r.id)}`
  return r.nameEn
}

export function AllReciters({ reciters }: { reciters: Reciter[] }) {
  const studio = reciters.filter((r) => !placeOf(r.id))
  return (
    <>
      <h1 className="sh-h1">Reciters</h1>
      <ul className="sh-list">
        {studio.map((r) => (
          <li key={r.id}>
            <a className="sh-item press" href={`#/2/reciter/${encodeURIComponent(r.id)}`}>
              <span className="sh-item-ar" dir="rtl">
                {r.name}
              </span>
              <b>{r.nameEn}</b>
              <span className="sh-sub">{r.tagEn ?? r.mushafEn ?? ''}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

export function ReciterPage({ reciter, now, playing, onPlay }: { reciter: Reciter; now: Now | null; playing: boolean; onPlay: (s: number) => void }) {
  const views = buildView(reciter, surahMeta)
  const released = views.filter((v) => v.released)
  return (
    <>
      <h1 className="sh-h1">{placeOf(reciter.id) ? `Ramadan ${yearOf(reciter.id)}` : reciter.nameEn}</h1>
      <p className="sh-sub">
        {subtitle(reciter)} · {released.length} of 114 surahs
      </p>
      <ul className="sh-list">
        {views.map((v) => {
          const on = now?.reciter.id === reciter.id && now.view.surah === v.surah
          return (
            <li key={v.surah}>
              <button className={`sh-item sh-surah press${on ? ' on' : ''}`} disabled={!v.released} onClick={() => onPlay(v.surah)}>
                <span className="sh-num">{v.surah}</span>
                <span className="sh-surah-text">
                  <b>{v.nameEn}</b>
                  <span className="sh-sub">{v.released ? (v.voiceEn ?? v.translation) : 'Not recorded yet'}</span>
                </span>
                <span className="sh-item-ar" dir="rtl">
                  {v.name}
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
        <button className={`sh-item press${on ? ' on' : ''}`} onClick={() => onPlay(r)}>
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
          {meta.name}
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

export function Search() {
  const [q, setQ] = useState('')
  const all = useMemo(
    () => surahMeta.map((m) => ({ ...m, released: true, verified: true, url: null, fallbackUrl: null, bytes: 0, voice: null, voiceEn: null, voicePhoto: null, voiceId: null }) as SurahView),
    [],
  )
  const hits = q.trim() ? searchSurahs(all, q) : all
  return (
    <>
      <h1 className="sh-h1">Search</h1>
      <input className="sh-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Surah name or number" aria-label="Search surahs" autoFocus />
      <ul className="sh-list">
        {hits.map((v) => (
          <li key={v.surah}>
            <a className="sh-item sh-surah press" href={`#/2/surah/${v.surah}`}>
              <span className="sh-num">{v.surah}</span>
              <span className="sh-surah-text">
                <b>{v.nameEn}</b>
                <span className="sh-sub">{v.translation}</span>
              </span>
              <span className="sh-item-ar" dir="rtl">
                {v.name}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}
