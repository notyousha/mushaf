import { useEffect, useState } from 'react'
import { loadLayout, type Layout } from '../../mushaf/data'
import { dropVoice } from '../myVoice'
import { HearWord } from '../OwnVoice'
import { corrected, mistakes, takeBack, TIMES, toMend, usePractice, type Slip } from '../practice'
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
function Words({ layout, of, page, marked }: { layout: Layout; of: string; page: number; marked: Map<number, 'word' | 'vowel'> }) {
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

/** Every slip kept until it is mended, and the history of all of them. On this device only. */
export function Mistakes() {
  usePractice()
  const [layout, setLayout] = useState<Layout | null>(null)
  const [past, setPast] = useState(false)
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
        <button className="press" aria-pressed={!past} onClick={() => setPast(false)}>
          {t('To correct')} {open.length > 0 && <small>{open.length}</small>}
        </button>
        <button className="press" aria-pressed={past} onClick={() => setPast(true)}>
          {t('History')}
        </button>
      </div>
      {!past &&
        (open.length ? (
          <ul className="mk-list">
            {open.map((m) => {
              const name = place(m.ref)
              return (
                <li key={m.ref} className="me-card">
                  <b>{name}</b>
                  {layout && <Words layout={layout} of={m.ref} page={m.page} marked={toMend(m)} />}
                  {layout && <Hear layout={layout} of={m.ref} page={m.page} words={[...toMend(m).keys()].sort((a, b) => a - b)} />}
                  <span className="mk-count">
                    <i aria-hidden="true">
                      {Array.from({ length: TIMES }, (_, i) => (
                        <u key={i} className={i < m.right.length ? 'on' : undefined} />
                      ))}
                    </i>
                    {t('Read correctly {n} of {of} times', { n: m.right.length, of: TIMES })}
                  </span>
                  <div className="mk-do">
                    <a className="press" href={`#/2/recite/${m.page}`}>
                      {t('Recite it')}
                    </a>
                    <a className="press" href={`#/2/hifz/${m.page}`}>
                      {t('From memory')}
                    </a>
                    <button className="press" onClick={() => (void dropVoice([...toMend(m).keys()].map((w) => `${m.ref}:${w}`)), takeBack(m.ref))} aria-label={`${t('Not a mistake')}: ${name}`}>
                      {t('Not a mistake')}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mk-none">{all.length ? t('All corrected. Your history keeps what you have worked on.') : t('Nothing to correct. Slips you make while reciting will be kept here.')}</p>
        ))}
      {!past && !open.length && (
        <div className="mk-do">
          <a className="press" href="#/2/recite">
            {t('Recite')}
          </a>
        </div>
      )}
      {past &&
        (events.length ? (
          <ol className="mk-past">
            {events.map(({ at, m, s: slip }, i) => {
              const name = place(m.ref)
              return (
                <li key={`${m.ref}-${at}-${i}`}>
                  {(!i || day(events[i - 1].at) !== day(at)) && <h2 className="h-h2">{day(at)}</h2>}
                  <a className="press" href={`#/2/mushaf/${m.page}`}>
                    <span>
                      <b>{name}</b> <small>{slip ? when(slip) : t('Corrected')}</small>
                    </span>
                    {slip && layout && <Words layout={layout} of={m.ref} page={m.page} marked={new Map([...slip.v.map((w) => [w, 'vowel'] as const), ...slip.w.map((w) => [w, 'word'] as const)])} />}
                  </a>
                  {/* Only the latest saying of a word is kept, so it stands by its latest slip. */}
                  {slip && layout && <Hear layout={layout} of={m.ref} page={m.page} words={[...slip.w, ...slip.v].filter((w) => !m.slips.some((x) => x.at > slip.at && (x.w.includes(w) || x.v.includes(w))))} />}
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
