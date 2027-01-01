import { useMemo, useState } from 'react'
import { examsTaken } from '../exam'
import { useFinished } from '../finished'
import { setMyName, useMyName } from '../me'
import { lsPut } from '../../storage/ns'
import { TEST_KEY, activeDays, corrected, dayStreak, duePages, finishedPages, mistakes, pageMemory, usePractice } from '../practice'
import { SlideBox, type Slide } from '../SlideBox'
import { toggleTheme, useTheme } from '../theme'
import { t } from '../words'
import { MemoryMap } from './MemoryMap'
import { Beta, isArabic } from './common'
import '../home.css'
import '../me.css'

const two = (n: number) => String(n).padStart(2, '0')

/** The months from the reader's first day here to this one, twelve at most and never fewer than two, oldest first. */
export function monthsOf(days: string[], now = new Date()): { key: string; first: Date; read: Set<number>; today: number }[] {
  const from = days[0]?.split('-').map(Number)
  const back = from ? (now.getFullYear() - from[0]) * 12 + now.getMonth() + 1 - from[1] : 1
  const n = Math.min(12, Math.max(2, back + 1))
  return Array.from({ length: n }, (_, i) => {
    const first = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1)
    const key = `${first.getFullYear()}-${two(first.getMonth() + 1)}`
    return { key, first, read: new Set(days.filter((d) => d.startsWith(key)).map((d) => Number(d.slice(8)))), today: i === n - 1 ? now.getDate() : 0 }
  })
}

/** The days the reader opened the Quran here, a month to a window. */
function Calendar({ days }: { days: string[] }) {
  const streak = dayStreak(days)
  const items: Slide[] = monthsOf(days).map((m) => {
    const long = m.first.toLocaleDateString('en-GB', { month: 'long' })
    const name = isArabic() ? t(long.slice(0, 3)) : long
    const last = new Date(m.first.getFullYear(), m.first.getMonth() + 1, 0).getDate()
    return {
      key: `${m.key}/${m.read.size}`,
      tick: m.first.getMonth() + 1,
      colour: '#2f4f78',
      name: `${name}, ${t('{n} days read', { n: m.read.size })}`,
      body: (
        <span className="cal">
          <b>{name}</b>
          <small>
            {m.read.size ? t('{n} days read', { n: m.read.size }) : t('The days you read are marked here.')}
            {m.today > 0 && streak.now > 1 && ` · ${t('{n} days in a row', { n: streak.now })}`}
          </small>
          <span className="cal-days">
            {/* 1 February 2026 was a Sunday. */}
            {Array.from({ length: 7 }, (_, i) => (
              <em key={i}>{new Date(2026, 1, 1 + i).toLocaleDateString(isArabic() ? 'ar' : 'en-GB', { weekday: 'narrow' })}</em>
            ))}
            {Array.from({ length: m.first.getDay() }, (_, i) => (
              <i key={`b${i}`} />
            ))}
            {Array.from({ length: last }, (_, i) => (
              <span key={i} className={`${m.read.has(i + 1) ? 'on' : ''}${m.today === i + 1 ? ' now' : ''}`}>
                {i + 1}
              </span>
            ))}
          </span>
        </span>
      ),
    }
  })
  return <SlideBox className="me-cal" items={items} start={items.length - 1} tape={SlideBox.TAPE} label={t('Month')} />
}

export function MePage() {
  const prac = usePractice()
  const heard = useFinished()
  const name = useMyName()
  const dark = useTheme() === 'dark'
  const [naming, setNaming] = useState(false)
  const [map, setMap] = useState(false)
  const days = useMemo(activeDays, [prac.finished, prac.today, prac.khatm, heard])
  const done = finishedPages()
  const due = duePages()
  const toCorrect = mistakes().filter((m) => !corrected(m)).length
  const exams = examsTaken()
  const last = Object.entries(pageMemory()).sort((a, b) => b[1].at - a[1].at)[0]
  const next = due[0] ?? (last ? (Number(last[0]) % 604) + 1 : 604)
  const testMe = () => {
    const p = done[Math.floor(Math.random() * done.length)]
    lsPut(TEST_KEY, String(p))
    location.hash = `#/2/hifz/${p}`
  }
  return (
    <div className="nh me">
      <div className="nh-tint" aria-hidden="true" />
      <h1 className="me-h1">{t('Me')}</h1>
      <Calendar days={days} />
      <nav className="me-rows" aria-label={t('Your progress')}>
        <a className="nh-row" href={`#/2/hifz/${next}`}>
          {t('Hifz')}
          <span>{due.length ? (due.length === 1 ? t('1 page to go over') : t('{n} pages to go over', { n: due.length })) : `Page ${next}`}</span>
        </a>
        <a className="nh-row" href="#/2/fath">
          <b>
            {t('Fath')} <Beta />
          </b>
          <span>{t('Recite from memory, with help')}</span>
        </a>
        <a className="nh-row" href="#/2/mistakes">
          <b>
            {t('My mistakes')} <Beta />
          </b>
          <span>{toCorrect ? (toCorrect === 1 ? t('{n} verse to correct', { n: 1 }) : t('{n} verses to correct', { n: toCorrect })) : t('Nothing to correct')}</span>
        </a>
        <a className="nh-row" href="#/2/challenge">
          {t('Exam')}
          <span>{exams.length ? `${t('Best exam')} ${Math.max(...exams.map((e) => e.score))}%` : ''}</span>
        </a>
        {done.length > 0 && (
          <>
            <button className="nh-row" onClick={testMe}>
              {t('Test me')}
            </button>
            <button className="nh-row" onClick={() => setMap(true)}>
              {t('Memorisation map')}
              <span>{t('{n} of 604 pages', { n: done.length })}</span>
            </button>
          </>
        )}
        {naming ? (
          <form
            className="nh-row"
            onSubmit={(e) => {
              e.preventDefault()
              setMyName(String(new FormData(e.currentTarget).get('name') ?? ''))
              setNaming(false)
            }}
          >
            <input name="name" defaultValue={name} maxLength={40} autoFocus autoComplete="given-name" autoCapitalize="words" enterKeyHint="done" placeholder={t('First name')} aria-label={t('First name')} />
            <button>{t('Save')}</button>
          </form>
        ) : (
          <button className="nh-row" onClick={() => setNaming(true)}>
            {t('Name')}
            <span dir="auto" translate="no">
              {name || t('Add your name')}
            </span>
          </button>
        )}
        <button className="nh-row" onClick={toggleTheme}>
          {t('Appearance')}
          <span>{dark ? t('Dark') : t('Light')}</span>
        </button>
        <a className="nh-row" href="#/2/settings">
          {t('Settings')}
        </a>
      </nav>
      <p className="me-note">{t('Your progress is kept on this device only.')}</p>
      {map && <MemoryMap onClose={() => setMap(false)} />}
    </div>
  )
}
