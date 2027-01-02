import { useState, type ReactNode } from 'react'
import { surahMeta } from '../../catalog/load'
import { pageForKey } from '../../mushaf/data'
import { juz, juzOfSurah, surahOfPage, surahPage } from '../../mushaf/divisions'
import { findPlaces, type Place } from '../../mushaf/places'
import { Lens, LensOn } from '../Lens'
import { Sheet } from '../Sheet'
import { pointAt, setNote, toggleBookmark, useBookmarks } from '../bookmarks'
import { Icon } from '../reader/Bars'
import { Mushafs } from '../reader/Mushafs'
import '../reader/goto.css'
import { recentPages } from '../recent'
import { useLang } from '../words'
import { isArabic, meta, plainAr } from './common'

type Tab = 'surah' | 'juz' | 'bookmarks'

const JUZ = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, surahs: surahMeta.map((m) => m.surah).filter((s) => juzOfSurah(s) === i + 1) })).filter((j) => j.surahs.length)

function ago(at: number, lang: string) {
  const min = Math.round((at - Date.now()) / 60_000)
  const said = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  return min > -60 ? said.format(min, 'minute') : min > -1440 ? said.format(Math.round(min / 60), 'hour') : said.format(Math.round(min / 1440), 'day')
}

/** Go to any surah, juz, page or bookmark, or choose the mushaf to read from. */
export function GoTo({ page, route, ink, bg, dim, onClose, onGo }: { page: number; route: string; ink: string; bg: string; dim: boolean; onClose: () => void; onGo: () => void }) {
  const [tab, setTab] = useState<Tab>('surah')
  const [typed, setTyped] = useState('')
  const [choosing, setChoosing] = useState(false)
  const [recent] = useState(recentPages)
  const lang = useLang()
  const marks = useBookmarks()
  const go = (p: number) => {
    onClose()
    onGo()
    location.hash = `#/2/${route}/${Math.min(604, Math.max(1, p))}`
  }
  const here = surahOfPage(page)
  const row = (s: number) => {
    const m = meta(s)
    return (
      <li key={s}>
        <button className={`gt-row press${here === s ? ' on' : ''}`} aria-current={here === s || undefined} onClick={() => go(surahPage(s))}>
          <span className="gt-name">
            <b>
              {s}. <span>{m.nameEn}</span>
            </b>
            <span className="gt-ar" dir="rtl" lang="ar">
              {plainAr(m.name)}
            </span>
          </span>
          <small>
            {!isArabic() && `${m.translation} · `}<span>{m.revelation}</span> · {m.ayahs} <span>ayahs</span>
          </small>
          <span className="gt-pg">{surahPage(s)}</span>
        </button>
      </li>
    )
  }
  const juzRow = (j: (typeof juz)[number]) => (
    <li key={`j${j.n}`}>
      <button className="gt-row press" onClick={() => go(j.page)}>
        <span className="gt-name">
          <b>Juz {j.n}</b>
        </span>
        <small>
          <span>{meta(Number(j.start.split(':')[0])).nameEn}</span> {j.start}
        </small>
        <span className="gt-pg">{j.page}</span>
      </button>
    </li>
  )
  const pageRow = (p: number, body?: ReactNode, ayah?: string) => (
    <li key={`p${p}-${ayah}`} className={body ? 'gt-mark' : undefined}>
      <button className="gt-row press" onClick={() => (pointAt(ayah), go(p))}>
        <span className="gt-name">
          <b>{ayah ? `Ayah ${ayah.split(':')[1]}` : `Page ${p}`}</b>
        </span>
        <small>
          <span>{meta(ayah ? Number(ayah.split(':')[0]) : surahOfPage(p)).nameEn}</span>
        </small>
        <span className="gt-pg">{p}</span>
      </button>
      {body}
    </li>
  )

  if (choosing)
    return (
      <Sheet label="Choose Mushaf" onClose={onClose}>
        <div className="gt in" key="mushaf">
          <div className="gt-head">
            <button className="gt-round press" onClick={() => setChoosing(false)} aria-label="Back">
              {Icon.back}
            </button>
            <h2>Choose Mushaf</h2>
          </div>
          <Mushafs ink={ink} bg={bg} dim={dim} />
        </div>
      </Sheet>
    )
  const found = findPlaces(typed)
  const open = (p: Place) => {
    if (p.kind === 'page') return go(p.n)
    if (p.kind === 'juz') return go(juz[p.n - 1].page)
    if (p.kind === 'surah') return go(surahPage(p.n))
    void pageForKey(`${p.n}:${p.ayah}:1`).then((n) => (pointAt(`${p.n}:${p.ayah}`), go(n)))
  }
  const place = (p: Place) =>
    p.kind === 'surah' ? (
      row(p.n)
    ) : p.kind === 'juz' ? (
      juzRow(juz[p.n - 1])
    ) : p.kind === 'page' ? (
      pageRow(p.n)
    ) : (
      <li key={`${p.n}:${p.ayah}`}>
        <button className="gt-row press" onClick={() => open(p)}>
          <span className="gt-name">
            <b>
              <span>{meta(p.n).nameEn}</span> {p.n}:{p.ayah}
            </b>
          </span>
          <small>Ayah</small>
        </button>
      </li>
    )
  return (
    <Sheet label="Go to" onClose={onClose}>
      <div className="gt" key="list">
        <div className="gt-head">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              if (found.length) open(found[0])
            }}
          >
            {Icon.list}
            <input type="search" enterKeyHint="go" autoComplete="off" placeholder="Surah, 18:10, juz 5 or page" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Surah, 18:10, juz 5 or page" />
          </form>
          <button className="gt-round press" onClick={() => setChoosing(true)} aria-label="Choose Mushaf">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3.500 5h4v15h-4zM7.500 3.500h5V20h-5zM7.500 7.500h5M7.500 16h5M13 6l3.800-1 3.700 14-3.800 1z" />
            </svg>
          </button>
        </div>
        {!typed && (
          <div className="sh-seg2 gt-tabs" data-glass-host="" role="tablist">
            <Lens value={tab} />
            {(['surah', 'juz', 'bookmarks'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={`press${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
                {tab === t && <LensOn />}
                {t === 'surah' ? 'Surahs' : t === 'juz' ? 'Juz' : 'Bookmarks'}
              </button>
            ))}
          </div>
        )}
        <div className="gt-list" data-scroll="" key={typed ? 'found' : tab}>
          {typed ? (
            <ul className="gt-group">
              {found.map(place)}
              {!found.length && <li className="tm-empty">Nothing found</li>}
            </ul>
          ) : tab === 'surah' ? (
            <>
              {recent.length > 0 && (
                <section aria-label="Recent pages">
                  <h3>Recent pages</h3>
                  <div className="gt-recent">
                    {recent.map((r) => (
                      <button key={r.page} className="press" onClick={() => go(r.page)} aria-label={`Page ${r.page}, ${meta(surahOfPage(r.page)).nameEn}`}>
                        <i>{r.page}</i>
                        <span>
                          <b>{meta(surahOfPage(r.page)).nameEn}</b>
                          <small>{ago(r.at, lang)}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {JUZ.map((j) => (
                <details key={j.n} open>
                  <summary>
                    <h3>Juz {j.n}</h3>
                    {Icon.on}
                  </summary>
                  <ul className="gt-group">{j.surahs.map(row)}</ul>
                </details>
              ))}
            </>
          ) : tab === 'juz' ? (
            <ul className="gt-group">
              {juz.map(juzRow)}
            </ul>
          ) : marks.length ? (
            <ul className="gt-group">
              {marks.map((b) =>
                pageRow(
                  b.page,
                  <div className="gt-mark-edit">
                    <input className="sh-input" placeholder="Add a note" value={b.note} onChange={(e) => setNote(b.page, e.target.value.slice(0, 120), b.ayah)} aria-label={b.ayah ? `Note for ${b.ayah}` : `Note for page ${b.page}`} />
                    <button className="press" onClick={() => toggleBookmark(b.page, b.ayah)} aria-label={b.ayah ? `Remove the bookmark on ${b.ayah}` : `Remove the bookmark on page ${b.page}`}>
                      Remove
                    </button>
                  </div>,
                  b.ayah,
                ),
              )}
            </ul>
          ) : (
            <p className="tm-empty">No bookmarks yet. Hold any ayah, or tap the bookmark at the top of any page.</p>
          )}
        </div>
      </div>
    </Sheet>
  )
}
