import { Glass } from '../glass'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import { haptic, isNativeShell } from '../../native/shell'
import { juzOfPage, pagesOfJuz, surahOfPage, surahPage } from '../../mushaf/divisions'
import { bookmarks, pointAt, toggleBookmark, useBookmarks } from '../bookmarks'
import juzNames from '../../../data/juz-names.json'
import { Above } from '../AboveScene'
import { byNewest, CITY_NAME, CITY_PLACE, imamPhoto, shortName, useHaramain, type City, type Rec } from '../haramain'
import { useHiddenPanels } from '../homePanels'
import { replaceHash } from '../nav'
import type { Person } from '../people'
import { resetKhatm, usePractice } from '../practice'
import { drawnQf, familyOf, paletteOf, readyQf, type QfWord } from '../qf'
import { prayerName } from '../salah'
import { SlideBox, type Slide } from '../SlideBox'
import { clamp } from '../spring'
import { useTheme } from '../theme'
import { t } from '../words'
import { usePhotos } from './Find'
import { Published, useCity } from './Haramain'
import { KeptSurahs, RamadanNights } from './HomePanels'
import { LAST_PRACTICE_KEY, LAST_READ_KEY } from './PageScreen'
import { meta, plainAr, PlayIcon, type Player } from './common'
import '../home.css'

const CITIES: City[] = ['mk', 'md']
const CITY_AR: Record<City, string> = { mk: 'مكة', md: 'المدينة' }
const COLOURS = ['#2f4f78', '#4b4d52', '#5b1225', '#6a4818', '#74402f', '#1f5c68']
/** Al-Mulk, Al-Kahf, Ya-Sin, Al-Waqi'ah, As-Sajdah, Ar-Rahman: read by day or by week. */
const OFTEN = [67, 18, 36, 56, 32, 55]

/* Made as Home opens, not with the module: the words come in the language of the menus. */
const surahs = (): Slide[] => OFTEN.map((n, i) => {
  const m = meta(n)
  return {
    key: n,
    tick: n,
    colour: COLOURS[i],
    name: m.nameEn,
    href: `#/2/mushaf/${surahPage(n)}`,
    body: (
      <>
        <span className="sb-ar" lang="ar" dir="rtl">
          {plainAr(m.name)}
        </span>
        <b>{m.nameEn}</b>
        <small>
          {m.ayahs} {'ayahs'}
        </small>
      </>
    ),
  }
})
const juz = (): Slide[] => Array.from({ length: 30 }, (_, i) => {
  const page = pagesOfJuz(i + 1)[0]
  const name = meta(surahOfPage(page)).nameEn
  return {
    key: i,
    colour: COLOURS[Math.floor(i / 5)],
    name: `Juz ${i + 1}, page ${page}`,
    href: `#/2/mushaf/${page}`,
    body: (
      <>
        <span className="sb-juz" lang="ar" dir="rtl" translate="no">
          {juzNames[i].name}
        </span>
        <b>{name}</b>
        <small>{`Page ${page}`}</small>
      </>
    ),
  }
})

const Arrow = () => (
  <svg viewBox="0 0 20 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.500 8h16M11.500 2l6 6-6 6" />
  </svg>
)

/** The ayah asked for, or the first that begins on a page, and its words there. A page wholly inside one ayah gives that ayah. */
export function ayahOn(words: QfWord[], want?: string): { s: number; a: number; words: QfWord[] } | null {
  const asked = want ? words.findIndex((w) => w.k?.startsWith(`${want}:`)) : -1
  const at = asked >= 0 ? asked : Math.max(0, words.findIndex((w) => w.k?.endsWith(':1')))
  const k = words[at]?.k?.split(':').map(Number)
  return k ? { s: k[0], a: k[1], words: words.slice(at, at + 18) } : null
}

/** Where the reader stopped, on the ayah they marked there if they did: glass over the evening light, with the ayah itself in the print's own letters. */
function Continue() {
  const page = clamp(Number(localStorage.getItem(LAST_READ_KEY)) || 1, 1, 604)
  const mark = bookmarks().find((b) => b.ayah && b.page === page)?.ayah
  const dark = useTheme() === 'dark'
  const [data, setData] = useState(() => drawnQf('v4', page))
  const card = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let live = true
    readyQf('v4', page).then((d) => live && setData(d), () => {})
    return () => {
      live = false
    }
  }, [page])
  const ayah = useMemo(() => ayahOn((data?.page.rows ?? []).flatMap((r) => (r.kind === 'words' ? r.words : [])), mark), [data, mark])
  // Whole words only: those past the end of the line are left out, not cut through.
  useEffect(() => {
    const el = line.current
    if (!el) return
    const fit = () => {
      const edge = el.getBoundingClientRect().left
      for (const w of el.children as HTMLCollectionOf<HTMLElement>) w.style.visibility = w.getBoundingClientRect().left < edge - 1 ? 'hidden' : ''
    }
    fit()
    void document.fonts?.ready.then(fit)
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [ayah])
  // It sinks as Home scrolls. In the iPhone app its button is Apple's glass, which stands where the page has it: there it only scrolls.
  useEffect(() => {
    const el = card.current!
    const root = document.documentElement
    let gone = false
    const move = () => {
      const y = Math.max(0, scrollY)
      // From where it reaches the top of the screen.
      const g = clamp((y - el.offsetTop + 60) / 240, 0, 1)
      root.style.setProperty('--nh-far', String(clamp(y / 320, 0, 1)))
      if (!isNativeShell()) {
        el.style.transform = g ? `scale(${1 - g * 0.12})` : ''
        el.style.opacity = g ? String(1 - g) : ''
      }
      if ((g === 1) !== gone) {
        gone = g === 1
        haptic('light')
      }
    }
    addEventListener('scroll', move, { passive: true })
    return () => {
      removeEventListener('scroll', move)
      root.style.removeProperty('--nh-far')
    }
  }, [])
  const s = ayah?.s ?? surahOfPage(page)
  const m = meta(s)
  const ink = dark ? '#fbf7ee' : '#1b1a1a'
  return (
    <div
      className="nh-card sq"
      ref={card}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        e.currentTarget.style.setProperty('--lean', `${clamp((e.clientX - r.left) / r.width, 0, 1) * 96}deg`)
      }}
      onPointerLeave={(e) => e.currentTarget.style.removeProperty('--lean')}
    >
      <a className="nh-open" href={`#/2/mushaf/${page}`} aria-label={t('Continue reading')} />
      <span className="nh-ayah" dir="rtl" lang="ar" translate="no" aria-hidden="true" ref={line} style={{ fontFamily: `'${familyOf('v4', page)}'`, ['fontPalette' as string]: paletteOf(page, false, dark ? 'dark' : 'light', ink, dark ? '#1a2438' : '#ffffff') }}>
        {ayah?.words.map((w, i) => <span key={i}>{w.g}</span>)}
      </span>
      <div className="nh-foot">
        <i className="nh-done" style={{ ['--read' as string]: `${ayah ? (100 * ayah.a) / m.ayahs : 0}%` }} />
        <svg className="nh-mark" viewBox="0 0 16 22" aria-hidden="true">
          <path d="M2.6 0h10.800A2.600 2.600 0 0 1 16 2.600V21a.9.9 0 0 1-1.500.7L8 16.200 1.500 21.700A.9.9 0 0 1 0 21V2.600A2.600 2.600 0 0 1 2.600 0z" />
        </svg>
        <div>
          <b>{m.nameEn}</b>
          <small>{ayah ? `Ayah ${ayah.a} · Page ${page}` : `Page ${page}`}</small>
        </div>
        <span className="nh-go">
          <Glass className="fill" radius={22} aria-hidden="true" />
          <a href={`#/2/mushaf/${page}`} aria-hidden="true" tabIndex={-1}>
            {t('Continue')}
            <Arrow />
          </a>
        </span>
      </div>
    </div>
  )
}

const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** A mosque: its live stream, then the last two days of prayers the Presidency has published. */
function Mosque({ city, recs }: { city: City; recs: Rec[] }) {
  const photos = usePhotos()
  const [open, setOpen] = useState<string | null>(null)
  const mine = recs.filter((r) => r.c === city && r.mp4).sort(byNewest)
  const days = [...new Set(mine.map((r) => r.d))].slice(0, 2)
  return (
    <div className="nh-mosque" data-city={city} dir="auto">
      <a className="nh-live sq" href={`#/2/live/${CITY_PLACE[city]}`} aria-label={t(`Live from ${CITY_NAME[city]}`)}>
        <img src={`${import.meta.env.BASE_URL}place-${CITY_PLACE[city]}.webp`} alt="" draggable={false} />
        <em>{t('Live')}</em>
        <b>{CITY_NAME[city]}</b>
        <small>{t('Saudi Broadcasting Authority')}</small>
      </a>
      {days.map((d) => (
        <section key={d}>
          <h3>{dayName(d)}</h3>
          <ul className="nh-list sq">
            {mine
              .filter((r) => r.d === d)
              .map((r) => {
                const imam = shortName(r.im[0]) || r.who || ''
                return (
                  <li key={r.id}>
                    <button aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                      {photos && r.im[0] ? <img src={imamPhoto(r.im[0])} alt="" loading="lazy" draggable={false} /> : <i />}
                      <span>
                        <b>{prayerName(r.p)}</b>
                        <small>{imam}</small>
                      </span>
                      <PlayIcon size={18} />
                    </button>
                    {open === r.id && <Published url={r.mp4!} title={`${prayerName(r.p)}, ${imam}`} />}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Daily({ open }: { open?: City }) {
  const { feed, error, retry } = useHaramain()
  const [city, setCity] = useCity(open)
  const row = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLElement>(null)
  const show = (c: City, smooth = true) => {
    const el = row.current
    el?.scrollTo({ left: (el.children[CITIES.indexOf(c)] as HTMLElement).offsetLeft - 24, behavior: smooth ? 'smooth' : 'instant' })
  }
  useEffect(() => show(city, false), [])
  useEffect(() => {
    if (!open) return
    setCity(open)
    show(open, false)
    top.current?.scrollIntoView({ block: 'start' })
    replaceHash('#/2')
  }, [open])
  return (
    <section className="nh-daily" ref={top} aria-label={t('Daily prayers')}>
      <h2>{t('Daily prayers')}</h2>
      <div className="nh-words small" role="group" aria-label={t('Mosque')}>
        {CITIES.map((c) => (
          <button key={c} aria-pressed={city === c} onClick={() => (setCity(c), show(c))}>
            {CITY_NAME[c]}
          </button>
        ))}
      </div>
      <div
        className="nh-mosques"
        dir="ltr"
        ref={row}
        onScroll={(e) => {
          const el = e.currentTarget
          const c = CITIES[clamp(Math.round(el.scrollLeft / el.clientWidth), 0, 1)]
          if (c === city) return
          haptic('selection')
          setCity(c)
        }}
      >
        {CITIES.map((c) => (
          <Mosque key={c} city={c} recs={feed?.recs ?? []} />
        ))}
      </div>
      {error ? (
        <p role="alert">
          {error}{' '}
          <button className="nh-link" onClick={retry}>
            {t('Try again')}
          </button>
        </p>
      ) : (
        !feed && <p role="status">{t("Loading today's prayers…")}</p>
      )}
      <p>
        <a className="nh-link" href="#/2/salah">
          {t('Every day')}
        </a>{' '}
        <a className="nh-link" href="#/2/haramain/imams">
          {t('Imams')}
        </a>
      </p>
      <p>{t('Recordings: Presidency of Religious Affairs.')}</p>
    </section>
  )
}

const SHOWN = 3
/** The marked ayahs and pages, newest first, as Apple lists them: Edit brings the red buttons that take one away. */
function Marks() {
  const all = useBookmarks()
  const [edit, setEdit] = useState(false)
  const [more, setMore] = useState(false)
  if (!all.length) return null
  return (
    <section className="nh-marks">
      <div>
        <h2>{t('Bookmarks')}</h2>
        <button className="nh-link" aria-pressed={edit} onClick={() => setEdit(!edit)}>
          {edit ? t('Done') : t('Edit')}
        </button>
      </div>
      <ul className="sq">
        {(more ? all : all.slice(0, SHOWN)).map((b) => {
          const [s, a] = b.ayah?.split(':').map(Number) ?? [surahOfPage(b.page)]
          return (
            <li key={b.ayah ?? b.page}>
              {edit && (
                <button className="nh-cut" onClick={() => toggleBookmark(b.page, b.ayah)} aria-label={`${t('Remove bookmark')}: ${meta(s).nameEn} ${a ?? b.page}`}>
                  <i />
                </button>
              )}
              <a href={`#/2/mushaf/${b.page}`} onClick={() => pointAt(b.ayah)}>
                <svg viewBox="0 0 16 22" aria-hidden="true">
                  <path d="M2.6 0h10.8A2.600 2.600 0 0 1 16 2.600V21a.9.9 0 0 1-1.500.7L8 16.200 1.500 21.700A.9.9 0 0 1 0 21V2.600A2.600 2.600 0 0 1 2.600 0z" />
                </svg>
                <span>
                  <b>{meta(s).nameEn}</b>
                  <small>{a ? `Ayah ${a} · Page ${b.page}` : `Page ${b.page}`}</small>
                  {b.note && <small dir="auto">{b.note}</small>}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
      {all.length > SHOWN && !more && (
        <button className="nh-link" onClick={() => setMore(true)}>
          {t('Show all')}
        </button>
      )}
    </section>
  )
}

/** What the reader was practising, and how far their reading in order has come. */
function Practice() {
  const prac = usePractice()
  let last: { mode: string; page: number } | null = null
  try {
    const v = JSON.parse(localStorage.getItem(LAST_PRACTICE_KEY) ?? '') as { mode: string; page: number }
    if ((v.mode === 'recite' || v.mode === 'hifz') && v.page >= 1 && v.page <= 604) last = v
  } catch {
    /* Nothing practised yet. */
  }
  if (!last && !prac.khatm) return null
  return (
    <section className="nh-practice">
      {last && (
        <a className="nh-row" href={`#/2/${last.mode}/${last.page}`}>
          {last.mode === 'hifz' ? t('Continue Hifz') : t('Continue reciting')}
          <span>{`${meta(surahOfPage(last.page)).nameEn} · Page ${last.page}`}</span>
        </a>
      )}
      {prac.khatm > 0 && (
        <>
          <a className="nh-row" href={`#/2/mushaf/${Math.min(604, prac.khatm + 1)}`}>
            {t('Khatm')}
            <span>{prac.khatm >= 604 ? t('Khatm complete') : `Juz ${juzOfPage(prac.khatm)}, page ${prac.khatm}`}</span>
          </a>
          <button className="nh-link" onClick={resetKhatm}>
            {t('Start a new khatm')}
          </button>
        </>
      )}
    </section>
  )
}

export function Home({
  byId,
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
  const hidden = useHiddenPanels()
  const [by, setBy] = useState<'surah' | 'juz'>('surah')
  const items = useMemo(() => (by === 'surah' ? surahs() : juz()), [by])
  const friday = new Date().getDay() === 5
  return (
    <div className="nh">
      <Above player={player} open={open} />
      <Continue />
      <div className="nh-words" role="group" aria-label={t('Choose by')}>
        <button aria-pressed={by === 'surah'} onClick={() => setBy('surah')}>
          {t('Surah')}
        </button>
        <button aria-pressed={by === 'juz'} onClick={() => setBy('juz')}>
          {t('Juz')}
        </button>
      </div>
      {by === 'surah' ? (
        <SlideBox key="surah" items={items} start={friday ? 1 : 0} tape={SlideBox.TAPE} label={t('Surah')} />
      ) : (
        <SlideBox key="juz" items={items} start={juzOfPage(clamp(Number(localStorage.getItem(LAST_READ_KEY)) || 1, 1, 604)) - 1} tape={SlideBox.TAPE} label={t('Juz')} />
      )}
      <Marks />
      {!hidden.has('taraweeh') && (
        <div className="nh-places">
          {CITIES.map((c) => (
            <a key={c} className="sq" data-city={c} href={`#/2/library/${CITY_PLACE[c]}`} aria-label={t(`Taraweeh from ${CITY_NAME[c]}`)}>
              <span lang="ar" dir="rtl">
                {CITY_AR[c]}
              </span>
              <b>{CITY_NAME[c]}</b>
            </a>
          ))}
        </div>
      )}
      <RamadanNights city="mk" place="makkah" />
      {!hidden.has('latest') && <Daily open={open} />}
      <a className="nh-row nh-khutbah" href="#/2/khutbah">
        {t('Khutbahs')}
        <span>{t('Makkah and Madinah')}</span>
      </a>
      <a className="nh-row nh-duas" href="#/2/duas">
        {t('Witr duas')}
        <span>{t('Makkah and Madinah')}</span>
      </a>
      {!hidden.has('kept') && <KeptSurahs byId={byId} player={player} except="" onResume={onResume} />}
      {!hidden.has('practice') && <Practice />}
    </div>
  )
}
