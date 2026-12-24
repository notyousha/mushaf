import { lsPut } from '../../storage/ns'
import { ThemeButton } from '../ThemeButton'
import { QuranPanels, Sanctuary, useWorld } from './Sanctuary'
import { useEffect, useState } from 'react'
import { replaceHash } from '../nav'
import type { City } from '../haramain'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import type { Person } from '../people'
import { juzOfPage, surahOfPage, surahPage } from '../../mushaf/divisions'
import { useHiddenPanels } from '../homePanels'
import { t } from '../words'
import { TEST_KEY, finishedPages, resetKhatm, usePractice } from '../practice'
import { MemoryMap } from './MemoryMap'
import { LAST_PRACTICE_KEY } from './PageScreen'
import { meta, type Player, SearchIcon } from './common'

/**
 * The greeting through the year: Ramadan, the ten days of Dhul Hijjah, Eid, and Friday's Al-Kahf.
 * Dates are Umm al-Qura's, which can differ by a day from a local sighting, so nothing here names a day number.
 */
function seasonOf(d: Date): { text: string; link?: string; href?: string } | null {
  let month = 0
  let day = 0
  try {
    for (const p of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' }).formatToParts(d)) {
      if (p.type === 'month') month = Number(p.value)
      if (p.type === 'day') day = Number(p.value)
    }
  } catch {
    return null
  }
  if (month === 9) return { text: 'Ramadan Mubarak.', link: 'Taraweeh from Makkah', href: '#/2/library/makkah' }
  if (month === 10 && day <= 3) return { text: 'Eid Mubarak.' }
  if (month === 12 && day <= 10) return { text: 'The first ten days of Dhul Hijjah.' }
  if (d.getDay() === 5) return { text: 'Friday.', link: 'Read Al-Kahf', href: `#/2/mushaf/${surahPage(18)}` }
  return null
}

export function Home({
  reciters,
  byId,
  people,
  resume,
  onResume,
  player,
  open,
}: {
  reciters: Reciter[]
  byId: Map<string, Reciter>
  people: Person[]
  resume: Position | null
  onResume: (r: Reciter, surah: number, seconds: number) => void
  player: Player
  /** The mosque an address asked for (#/2/haramain/madinah). */
  open?: City
}) {
  const prac = usePractice()
  const [world, city, setWorld] = useWorld(open)
  useEffect(() => {
    if (!open) return
    setWorld(open)
    replaceHash('#/2')
  }, [open])
  const season = seasonOf(new Date())
  // The pages read and learnt belong to the mark; the other tabs hold their recordings.
  const practising = !useHiddenPanels().has('practice') && world === 'mz'
  const [map, setMap] = useState(false)
  const testMe = () => {
    const all = finishedPages()
    const p = all[Math.floor(Math.random() * all.length)]
    lsPut(TEST_KEY, String(p))
    location.hash = `#/2/hifz/${p}`
  }
  const practice = (() => {
    try {
      const v = JSON.parse(localStorage.getItem(LAST_PRACTICE_KEY) ?? '') as { mode: string; page: number }
      return (v.mode === 'recite' || v.mode === 'hifz') && v.page >= 1 && v.page <= 604 ? v : null
    } catch {
      return null
    }
  })()
  const rr = resume ? byId.get(resume.reciterId) : undefined
  const m = resume && rr ? meta(resume.surah) : null

  return (
    <div className="h-wrap">
      <header className="h-top">
        <div className="h-brand">
          <button className="h-mark press" onClick={() => setWorld('mz')} aria-label="Al Mau'iza: Quran and Hifz" />
        </div>
        <div className="h-actions">
          <ThemeButton />
          <a className="h-icon press" href="#/2/search" aria-label="Search">
            <SearchIcon />
          </a>
          <a className="h-icon press" href="#/2/settings" aria-label={t('Settings')}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
              <circle cx="15" cy="7" r="2" />
              <circle cx="9" cy="17" r="2" />
            </svg>
          </a>
        </div>
      </header>

      <p className={season ? 'h-greet' : 'h-greet h-greet-plain'}>
        {season ? (
          <>
            {season.text}{' '}
            {season.href && (
              <a href={season.href} className="h-season">
                {season.link}
              </a>
            )}
          </>
        ) : (
          <>As-salāmu ʿalaykum.{m ? ' Pick up where you left off.' : ''}</>
        )}
      </p>

      <Sanctuary player={player} reciters={reciters} byId={byId} resume={resume} onResume={onResume} world={world} city={city} onWorld={setWorld} onMap={() => setMap(true)} />

      {practice && practising && (
        <a className="h-practice press" href={`#/2/${practice.mode}/${practice.page}`}>
          <span className="h-practice-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {practice.mode === 'hifz' ? (
                <path d="M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" />
              ) : (
                <path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
              )}
            </svg>
          </span>
          <span className="h-practice-text">
            <b>{practice.mode === 'hifz' ? t('Continue Hifz') : t('Continue reciting')}</b>
            <span>
              {meta(surahOfPage(practice.page)).nameEn} · page {practice.page}
            </span>
          </span>
          <span className="h-practice-go" aria-hidden="true">
            ›
          </span>
        </a>
      )}

      {(prac.goal > 0 || prac.finished > 0) && practising && (
        <div className="h-today">
          {prac.goal > 0 && (
            <span className="h-ring" role="img" aria-label={`${prac.today} of ${prac.goal} pages today`}>
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={`${Math.min(1, prac.today / prac.goal) * 113.1} 113.1`}
                  transform="rotate(-90 22 22)"
                />
              </svg>
            </span>
          )}
          <span className="h-today-text">
            <b>{prac.goal > 0 ? (prac.today >= prac.goal ? 'Today’s pages are done' : `${prac.today} of ${prac.goal} pages today`) : `${prac.finished} ${prac.finished === 1 ? 'page' : 'pages'} recited`}</b>
            {prac.due.length > 0 && (
              <span>
                <a href={`#/2/hifz/${prac.due[0]}`}>
                  {prac.due.length} {prac.due.length === 1 ? 'page' : 'pages'} due for revision
                </a>
              </span>
            )}
            {prac.finished > 0 && (
              <span>
                <button className="h-maplink" onClick={() => setMap(true)}>
                  Memorisation map
                </button>
              </span>
            )}
            {prac.weak.length > 0 && (
              <span>
                Weakest:{' '}
                {prac.weak.map((w, i) => (
                  <a key={w.ref} href={`#/2/hifz/${w.page}`}>
                    {i ? ', ' : ''}
                    {w.ref}
                  </a>
                ))}
              </span>
            )}
          </span>
          {prac.finished > 0 && (
            <button className="h-test press" onClick={testMe}>
              {t('Test me')}
            </button>
          )}
        </div>
      )}

      {map && <MemoryMap onClose={() => setMap(false)} />}
      {prac.khatm > 0 && practising && (
        <div className="h-khatm">
          <span className="h-khatm-text">
            <b>{prac.khatm >= 604 ? 'Khatm complete' : `Khatm · juz ${juzOfPage(prac.khatm)} of 30`}</b>
            <span>Page {prac.khatm} of 604, read in order</span>
          </span>
          <span className="h-khatm-bar" aria-hidden="true">
            <i style={{ width: `${(prac.khatm / 604) * 100}%` }} />
          </span>
          <span className="h-khatm-actions">
            {prac.khatm < 604 && <a href={`#/2/mushaf/${prac.khatm + 1}`}>Continue</a>}
            <button onClick={resetKhatm}>Start a new khatm</button>
          </span>
        </div>
      )}
      {world === 'mz' && <QuranPanels />}
    </div>
  )
}
