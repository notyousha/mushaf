import { useMemo, useState } from 'react'
import { pagesOfJuz, surahsOnPage } from '../../mushaf/divisions'
import { examsTaken } from '../exam'
import { useFinished } from '../finished'
import { initialOf, setMyName, useMyName } from '../me'
import { activeDays, dayStreak, corrected, duePages, finishedPages, lastDays, mistakes, pageMemory, TIMES, usePractice } from '../practice'
import { t } from '../words'
import { MemoryMap } from './MemoryMap'
import { Beta, Chevron } from './common'
import '../settings.css'
import '../me.css'

/** The reader's first letter on gold, or a figure until they give a name. */
export function Avatar({ name }: { name: string }) {
  return (
    <span className={`me-face${name ? ' on' : ''}`} aria-hidden="true">
      {name ? (
        initialOf(name)
      ) : (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="8.6" r="4.1" />
          <path d="M3.9 20.4c.6-4.300 4-6.400 8.100-6.400s7.500 2.100 8.100 6.400z" />
        </svg>
      )}
    </span>
  )
}

/** The pages each surah stands on. */
const PAGES_OF: number[][] = Array.from({ length: 115 }, () => [])
for (let p = 1; p <= 604; p++) for (const s of surahsOnPage(p)) PAGES_OF[s].push(p)

function Record() {
  const prac = usePractice()
  const heard = useFinished()
  const [map, setMap] = useState(false)
  const days = useMemo(activeDays, [prac.finished, prac.today, prac.khatm, heard])
  const streak = dayStreak(days)
  const weeks = lastDays(days, 35)
  const exams = examsTaken()
  return (
    <section className="st-rec" aria-label={t('Your record')}>
      <div className="st-streak">
        <b>{streak.now}</b>
        <span>
          {streak.now === 1 ? t('day in a row') : t('days in a row')}
          <small>{streak.now ? t('Best: {n}', { n: streak.best }) : t('Read, recite or finish a surah to start one')}</small>
        </span>
      </div>
      <div className="st-days" role="img" aria-label={t('{n} of the last 35 days', { n: weeks.filter((d) => d.on).length })}>
        {weeks.map((d) => (
          <i key={d.day} className={d.on ? 'on' : ''} title={d.day} />
        ))}
      </div>
      <dl className="st-nums">
        <div>
          <dt>{t('Pages recited')}</dt>
          <dd>{prac.finished}</dd>
        </div>
        <div>
          <dt>{t('Surahs heard')}</dt>
          <dd>{heard.size}</dd>
        </div>
        <div>
          <dt>{t('Best exam')}</dt>
          <dd>{exams.length ? `${Math.max(...exams.map((e) => e.score))}%` : '0'}</dd>
        </div>
      </dl>
      {prac.finished > 0 && (
        <button className="st-map press" onClick={() => setMap(true)}>
          {t('Memorisation map')}
        </button>
      )}
      {map && <MemoryMap onClose={() => setMap(false)} />}
    </section>
  )
}

export function MePage() {
  usePractice()
  const toCorrect = mistakes().filter((m) => !corrected(m)).length
  const name = useMyName()
  const [naming, setNaming] = useState(false)
  usePractice()
  const done = new Set(finishedPages())
  const share = (pages: number[]) => pages.filter((p) => done.has(p)).length / pages.length
  const surahs = PAGES_OF.slice(1).map(share)
  const whole = surahs.filter((x) => x === 1).length
  const due = duePages()
  const last = Object.entries(pageMemory()).sort((a, b) => b[1].at - a[1].at)[0]
  const next = last ? (Number(last[0]) % 604) + 1 : 604
  const [title, text, page] = due.length
    ? [due.length === 1 ? t('1 page to go over') : t('{n} pages to go over', { n: due.length }), t('Not recited for three days or more.'), due[0]]
    : last
      ? [t('Your next page awaits'), t('A little time today is a good place to go on from.'), next]
      : [t('Begin with one page'), t('The short surahs are a good place to start. What you recite is counted here.'), next]

  return (
    <div className="sh-pad st-page me">
      <div className="me-top">
        <a className="h-icon press" href="#/2/settings" aria-label={t('Settings')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
            <circle cx="15" cy="7" r="2" />
            <circle cx="9" cy="17" r="2" />
          </svg>
        </a>
      </div>

      <header className="me-head">
        <button className="me-who press" onClick={() => setNaming(true)} aria-label={name ? t('Change your name') : t('Add your name')}>
          <Avatar name={name} />
        </button>
        {naming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setMyName(String(new FormData(e.currentTarget).get('name') ?? ''))
              setNaming(false)
            }}
          >
            <input name="name" defaultValue={name} maxLength={40} autoFocus autoComplete="given-name" autoCapitalize="words" enterKeyHint="done" placeholder={t('First name')} aria-label={t('First name')} />
            <button className="press">{t('Save')}</button>
          </form>
        ) : (
          <>
            <h1 dir="auto">{name || t('Guest')}</h1>
            {!name && (
              <button className="me-add press" onClick={() => setNaming(true)}>
                {t('Add your name')}
              </button>
            )}
          </>
        )}
        <p>{t('Your progress is kept on this device only.')}</p>
      </header>

      <a className="me-card press" href={`#/2/hifz/${page}`}>
        <small>{t('Your progress')}</small>
        <b>{title}</b>
        <span>{text}</span>
        <i aria-hidden="true">
          <Chevron />
        </i>
      </a>

      <a className="me-card press" href="#/2/mistakes">
        <small>
          {t('My mistakes')} <Beta />
        </small>
        <b>{toCorrect ? (toCorrect === 1 ? t('{n} verse to correct', { n: 1 }) : t('{n} verses to correct', { n: toCorrect })) : t('Nothing to correct')}</b>
        <span>{t('Each stays until you have read it correctly {n} times.', { n: TIMES })}</span>
        <i aria-hidden="true">
          <Chevron />
        </i>
      </a>

      <a className="me-card press" href="#/2/fath">
        <small>
          {t('Fath')} <Beta />
        </small>
        <b>{t('Recite from memory, with help')}</b>
        <span>{t('When you are stuck, the imam says the next word.')}</span>
        <i aria-hidden="true">
          <Chevron />
        </i>
      </a>

      <section className="me-card">
        <small>{t('Your Quran')}</small>
        <b>{t('{n} of 114 surahs', { n: whole })}</b>
        <span>{t('A surah turns gold when you have recited all its pages.')}</span>
        <div className="me-surahs" dir="rtl" role="img" aria-label={t('{n} of 114 surahs', { n: whole })}>
          {surahs.map((x, i) => (
            <i key={i} className={x === 1 ? 'on' : ''} style={x > 0 && x < 1 ? { ['--part' as string]: 0.25 + 0.4 * x } : undefined} />
          ))}
        </div>
      </section>

      <section className="me-card">
        <small>{t('Your thirty juz')}</small>
        <b>{t('{n} of 604 pages', { n: done.size })}</b>
        <div className="me-juz" dir="rtl" role="img" aria-label={t('{n} of 604 pages', { n: done.size })}>
          {Array.from({ length: 30 }, (_, j) => {
            const [from, to] = pagesOfJuz(j + 1)
            return <i key={j} style={{ ['--full' as string]: share(Array.from({ length: to - from + 1 }, (_, k) => from + k)) }} />
          })}
        </div>
      </section>

      <Record />
    </div>
  )
}
