import { Lens, LensOn } from '../Lens'
import { useState } from 'react'
import { juz, surahOfPage, surahPage } from '../../mushaf/divisions'
import { setNote, toggleBookmark, useBookmarks } from '../bookmarks'
import { Sheet } from '../Sheet'
import { meta, plainAr } from './common'

type Tab = 'surah' | 'juz' | 'bookmarks'

/** Go to any surah, juz, page or bookmark, from the page title in the Mushaf. */
export function GoTo({ page, route, onClose }: { page: number; route: string; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('surah')
  const [n, setN] = useState('')
  const marks = useBookmarks()
  const go = (p: number) => {
    onClose()
    location.hash = `#/2/${route}/${Math.min(604, Math.max(1, p))}`
  }
  return (
    <Sheet label="Go to" onClose={onClose}>
      <h2 className="h-h2">Go to</h2>
      <form
        className="gt-page"
        onSubmit={(e) => {
          e.preventDefault()
          const p = Number(n)
          if (p >= 1 && p <= 604) go(p)
        }}
      >
        <input
          className="sh-input"
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder={`Page 1 to 604 (now ${page})`}
          value={n}
          onChange={(e) => setN(e.target.value.replace(/\D/g, '').slice(0, 3))}
          aria-label="Page number"
        />
        <button className="press" disabled={!(Number(n) >= 1 && Number(n) <= 604)}>
          Go
        </button>
      </form>
      <div className="sh-seg2 gt-tabs" data-glass-host="" role="tablist">
        <Lens value={tab} />
        {(['surah', 'juz', 'bookmarks'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`press${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
            {tab === t && <LensOn />}
            {t === 'surah' ? 'Surah' : t === 'juz' ? 'Juz' : `Bookmarks${marks.length ? ` · ${marks.length}` : ''}`}
          </button>
        ))}
      </div>
      <ul className="sh-list gt-list">
        {tab === 'surah' &&
          Array.from({ length: 114 }, (_, i) => i + 1).map((s) => (
            <li key={s}>
              <button className={`sh-item gt-row press${surahOfPage(page) === s ? ' on' : ''}`} onClick={() => go(surahPage(s))}>
                <span className="gt-num">{s}</span>
                <b>{meta(s).nameEn}</b>
                <span className="gt-ar" dir="rtl">
                  {plainAr(meta(s).name)}
                </span>
                <span className="gt-pg">{surahPage(s)}</span>
              </button>
            </li>
          ))}
        {tab === 'juz' &&
          juz.map((j) => (
            <li key={j.n}>
              <button className="sh-item gt-row press" onClick={() => go(j.page)}>
                <span className="gt-num">{j.n}</span>
                <b>Juz {j.n}</b>
                <span className="gt-ar">{meta(Number(j.start.split(':')[0])).nameEn} {j.start}</span>
                <span className="gt-pg">{j.page}</span>
              </button>
            </li>
          ))}
        {tab === 'bookmarks' && marks.length === 0 && <p className="tm-empty">No bookmarks yet. Tap the bookmark at the top of any page.</p>}
        {tab === 'bookmarks' &&
          marks.map((b) => (
            <li key={b.page} className="gt-mark">
              <button className="sh-item gt-row press" onClick={() => go(b.page)}>
                <span className="gt-num">{b.page}</span>
                <b>{meta(surahOfPage(b.page)).nameEn}</b>
                <span className="gt-pg">Page {b.page}</span>
              </button>
              <div className="gt-mark-edit">
                <input className="sh-input" placeholder="Add a note" value={b.note} onChange={(e) => setNote(b.page, e.target.value.slice(0, 120))} aria-label={`Note for page ${b.page}`} />
                <button className="press" onClick={() => toggleBookmark(b.page)} aria-label={`Remove the bookmark on page ${b.page}`}>
                  Remove
                </button>
              </div>
            </li>
          ))}
      </ul>
    </Sheet>
  )
}
