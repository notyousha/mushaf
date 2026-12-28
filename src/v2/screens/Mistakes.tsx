import { useEffect, useState } from 'react'
import { loadLayout, type Layout } from '../../mushaf/data'
import { dropAllVoice, dropVoice } from '../myVoice'
import { HearWord } from '../OwnVoice'
import { clearMistakes, corrected, dropPast, mendedBy, mistakes, takeBack, TIMES, toMend, usePractice, type Slip, type SlipKind } from '../practice'
import { t } from '../words'
import { Back, Beta, meta } from './common'
import '../me.css'

const locale = () => (document.documentElement.dataset.v2Lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB')
const day = (at: number) => new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })
const when = (x: Slip) => new Date(x.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })

/** The words of an ayah, from the app's own layout. */
const wordsOf = (layout: Layout, of: string, page: number) =>
  layout.pages
    .slice(Math.max(0, page - 2), page + 1)
    .flat()
    .flatMap((l) => l.w)
    .filter(([, k]) => k?.startsWith(`${of}:`))
    .map(([text]) => text)
/** The reader's own voice at these words, where it was kept. */
const Hear = ({ layout, of, page, words }: { layout: Layout; of: string; page: number; words: number[] }) => {
  const text = wordsOf(layout, of, page)
  return (
    <div className="mk-hears">
      {words.map((w) => (
        <HearWord key={w} k={`${of}:${w}`} word={text[w - 1] ?? ''} />
      ))}
    </div>
  )
}

/** The ayah with the words slipped on in colour, its text from the app's own layout. A long one shows what stands round them. */
function Words({ layout, of, page, marked }: { layout: Layout; of: string; page: number; marked: Map<number, SlipKind> }) {
  const words = wordsOf(layout, of, page)
  const at = [...marked.keys()]
  const from = words.length > 16 && at.length ? Math.max(0, Math.min(...at) - 5) : 0
  const to = words.length > 16 ? Math.min(words.length, (at.length ? Math.max(...at) : 12) + 4) : words.length
  return (
    <p className="mk-ayah" dir="rtl" lang="ar" translate="no">
      {from > 0 && '… '}
      {words.slice(from, to).map((w, i) => (
        <span key={i} className={marked.get(from + i + 1)}>
          {w}{' '}
        </span>
      ))}
      {to < words.length && '…'}
    </p>
  )
}

/** The words of a slip, sure or only possible. */
const wordsIn = (s: Slip) => [...s.w, ...s.v, ...(s.p ?? [])]
/** No later slip has the word: the sound kept for it is this one's. */
const isLatest = (m: { slips: Slip[] }, s: Slip, w: number) => !m.slips.some((x) => x.at > s.at && wordsIn(x).includes(w))

/** A round tick, on the row it picks. */
const Tick = ({ on }: { on: boolean }) => (
  <svg className="mk-tick" data-on={on || undefined} width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
    <circle cx="13" cy="13" r="11.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="m8 13.4 3.4 3.4L18.2 10" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** Every slip kept until it is mended, and the history of all of them. On this device only. */
export function Mistakes() {
  usePractice()
  const [layout, setLayout] = useState<Layout | null>(null)
  const [past, setPast] = useState(false)
  /** Picking several to delete at once: the rows picked, by ayah or, in the history, by ayah and time. */
  const [picked, setPicked] = useState<Set<string> | null>(null)
  /** Asked before anything goes, for it cannot be brought back. */
  const [ask, setAsk] = useState<'picked' | 'all' | null>(null)
  const stop = () => {
    setPicked(null)
    setAsk(null)
  }
  const show = (history: boolean) => {
    stop()
    setPast(history)
  }
  useEffect(() => void loadLayout().then(setLayout, () => {}), [])
  const all = mistakes()
  const open = all.filter((m) => !corrected(m))
  // Slips and corrections as they happened, the latest first.
  const events = all
    .flatMap((m) => [
      ...m.slips.map((s) => ({ at: s.at, m, s: s as Slip | null })),
      ...m.fixed.map((at) => ({ at, m, s: null })),
    ])
    .sort((a, b) => b.at - a.at)
  /** A correction goes with the slips it put right, so only one with none left is picked by itself. */
  const pickable = past ? events.filter((e) => e.s || !mendedBy(e.m, e.at).length).map((e) => `${e.m.ref}@${e.at}`) : open.map((m) => m.ref)
  const chosen = pickable.filter((k) => picked?.has(k))
  const pick = (k: string) => {
    setAsk(null)
    setPicked((p) => {
      const n = new Set(p)
      if (!n.delete(k)) n.add(k)
      return n
    })
  }
  const remove = () => {
    if (ask === 'all' && past) {
      clearMistakes()
      void dropAllVoice()
    } else if (past) {
      const going = events.filter((e) => chosen.includes(`${e.m.ref}@${e.at}`))
      void dropVoice(going.flatMap(({ m, s }) => (s ? wordsIn(s).filter((w) => isLatest(m, s, w)).map((w) => `${m.ref}:${w}`) : [])))
      dropPast(chosen.map((k) => ({ ref: k.split('@')[0], at: Number(k.split('@')[1]) })))
    } else {
      const going = ask === 'all' ? open : open.filter((m) => chosen.includes(m.ref))
      void dropVoice(going.flatMap((m) => [...toMend(m).keys()].map((w) => `${m.ref}:${w}`)))
      going.forEach((m) => takeBack(m.ref))
    }
    stop()
  }
  const count = ask === 'all' ? pickable.length : chosen.length
  const question =
    ask === 'all' && past
      ? open.length
        ? t('Delete the whole history? The {n} still to correct go too. This cannot be undone.', { n: open.length })
        : t('Delete the whole history? This cannot be undone.')
      : count === 1
        ? t('Delete 1 mistake? This cannot be undone.')
        : t('Delete {n} mistakes? This cannot be undone.', { n: count })
  const place = (ref: string) => `${t(meta(Number(ref.split(':')[0])).nameEn)} ${ref}`
  return (
    <div className="sh-pad st-page mk">
      <Back to="#/2/me" />
      <h1 className="h-h1">
        {t('My mistakes')} <Beta />
      </h1>
      <p className="h-sub">
        {t('A mistake stays marked on the page until you have read its verse correctly {n} times, by itself or with the page.', { n: TIMES })} {t('Mistake detection is still being tested and can be wrong.')}
      </p>
      <div className="mk-tabs" role="group" aria-label={t('My mistakes')}>
        <button className="press" aria-pressed={!past} onClick={() => show(false)}>
          {t('To correct')} {open.length > 0 && <small>{open.length}</small>}
        </button>
        <button className="press" aria-pressed={past} onClick={() => show(true)}>
          {t('History')}
        </button>
      </div>
      {pickable.length > 0 && (
        <div className="mk-tools">
          {ask ? (
            <div className="mk-ask" role="alertdialog" aria-label={question}>
              <p>{question}</p>
              <button className="press mk-red" onClick={remove}>
                {t('Delete')}
              </button>
              <button className="press" onClick={() => setAsk(null)} autoFocus>
                {t('Cancel')}
              </button>
            </div>
          ) : picked ? (
            <>
              <button className="press mk-red" disabled={!chosen.length} onClick={() => setAsk('picked')}>
                {t('Delete')} {chosen.length > 0 && <small>{chosen.length}</small>}
              </button>
              <button className="press" onClick={() => setPicked(new Set(chosen.length === pickable.length ? [] : pickable))}>
                {chosen.length === pickable.length ? t('Select none') : t('Select all')}
              </button>
              <button className="press" onClick={stop}>
                {t('Cancel')}
              </button>
            </>
          ) : (
            <>
              <button className="press" onClick={() => setPicked(new Set())}>
                {t('Select')}
              </button>
              <button className="press" onClick={() => setAsk('all')}>
                {t('Clear all')}
              </button>
            </>
          )}
        </div>
      )}
      {!past &&
        (open.length ? (
          <ul className="mk-list">
            {open.map((m) => {
              const name = place(m.ref)
              const on = !!picked?.has(m.ref)
              return (
                <li key={m.ref} className={`me-card${on ? ' on' : ''}`} onClick={picked ? () => pick(m.ref) : undefined}>
                  {picked ? (
                    <button className="mk-pick press" role="checkbox" aria-checked={on} aria-label={name}>
                      <b>{name}</b> <Tick on={on} />
                    </button>
                  ) : (
                    <b>{name}</b>
                  )}
                  {layout && <Words layout={layout} of={m.ref} page={m.page} marked={toMend(m)} />}
                  {!picked && layout && <Hear layout={layout} of={m.ref} page={m.page} words={[...toMend(m).keys()].sort((a, b) => a - b)} />}
                  <span className="mk-count">
                    <i aria-hidden="true">
                      {Array.from({ length: TIMES }, (_, i) => (
                        <u key={i} className={i < m.right.length ? 'on' : undefined} />
                      ))}
                    </i>
                    {t('Read correctly {n} of {of} times', { n: m.right.length, of: TIMES })}
                  </span>
                  {!picked && <div className="mk-do">
                    <a className="press" href={`#/2/recite/${m.page}`}>
                      {t('Recite it')}
                    </a>
                    <a className="press" href={`#/2/hifz/${m.page}`}>
                      {t('From memory')}
                    </a>
                    <button className="press" onClick={() => (void dropVoice([...toMend(m).keys()].map((w) => `${m.ref}:${w}`)), takeBack(m.ref))} aria-label={`${t('Not a mistake')}: ${name}`}>
                      {t('Not a mistake')}
                    </button>
                  </div>}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mk-none">{all.length ? t('All corrected. Your history keeps what you have worked on.') : t('Nothing to correct. Slips you make while reciting will be kept here.')}</p>
        ))}
      {past &&
        (events.length ? (
          <ol className="mk-past">
            {events.map(({ at, m, s: slip }, i) => {
              const name = place(m.ref)
              const id = `${m.ref}@${at}`
              const on = !!picked?.has(id)
              const row = (
                <>
                  <span>
                    <b>{name}</b> <small>{slip ? when(slip) : t('Corrected')}</small>
                  </span>
                  {slip && layout && <Words layout={layout} of={m.ref} page={m.page} marked={new Map<number, SlipKind>([...(slip.p ?? []).map((w) => [w, 'maybe'] as const), ...slip.v.map((w) => [w, 'vowel'] as const), ...slip.w.map((w) => [w, 'word'] as const)])} />}
                </>
              )
              return (
                <li key={`${m.ref}-${at}-${i}`}>
                  {(!i || day(events[i - 1].at) !== day(at)) && <h2 className="h-h2">{day(at)}</h2>}
                  {!picked ? (
                    <a className="press" href={`#/2/mushaf/${m.page}`}>
                      {row}
                    </a>
                  ) : pickable.includes(id) ? (
                    <button className="mk-row press" role="checkbox" aria-checked={on} aria-label={`${name}, ${slip ? when(slip) : t('Corrected')}`} onClick={() => pick(id)}>
                      <span>{row}</span> <Tick on={on} />
                    </button>
                  ) : (
                    <div className="mk-row off">
                      <span>{row}</span>
                    </div>
                  )}
                  {/* Only the latest saying of a word is kept, so it stands by its latest slip. */}
                  {!picked && slip && layout && <Hear layout={layout} of={m.ref} page={m.page} words={wordsIn(slip).filter((w) => isLatest(m, slip, w))} />}
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="mk-none">{t('No history yet.')}</p>
        ))}
    </div>
  )
}
