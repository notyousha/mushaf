import { Glass } from '../glass'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import type { Reciter } from '../../catalog/types'
import type { Position } from '../../db/prefs'
import { haptic, isNativeShell } from '../../native/shell'
import { timedReader } from '../../mushaf/data'
import { juzOfPage, pagesOfJuz, surahOfPage, surahPage } from '../../mushaf/divisions'
import { lightPage, runLight } from '../ayahLight'
import { bookmarks, pointAt, toggleBookmark, useBookmarks } from '../bookmarks'
import juzNames from '../../../data/juz-names.json'
import { Above } from '../AboveScene'
import { dateOf, faceOf, isDua, loadKhutbahs, loadNewest, withNewest, type Khutbahs } from '../khutbah'
import { byNewest, CITY_NAME, CITY_PLACE, imamPhoto, shortName, useHaramain, type City, type Rec } from '../haramain'
import { useHiddenPanels } from '../homePanels'
import { lastAtOrBefore, seekFor } from '../follow'
import { replaceHash, slid } from '../nav'
import type { Person } from '../people'
import { resetKhatm, usePractice } from '../practice'
import { drawnQf, familyOf, paletteOf, plainQf, readyQf, useScript, warmReader, type Drawn, type QfWord } from '../qf'
import { loadTranslation } from '../../mushaf/translations'
import { meaningOf } from '../offline'
import { inkOn, paperNow, useReader } from '../readerPrefs'
import { prayerName } from '../salah'
import { SlideBox, type Slide } from '../SlideBox'
import { calm, clamp } from '../spring'
import { useTheme } from '../theme'
import { t, useLang } from '../words'
import { usePhotos } from './Find'
import { useCity, usePlayRec } from './Haramain'
import { KeptSurahs, RamadanNights } from './HomePanels'
import { LAST_PRACTICE_KEY } from './PageScreen'
import { LAST_AYAH_KEY, LAST_READ_KEY, PLACED } from '../stopped'
import { meta, PauseIcon, plainAr, PlayIcon, type Player } from './common'
import '../home.css'

const CITIES: City[] = ['mk', 'md']
const CITY_AR: Record<City, string> = { mk: 'مكة', md: 'المدينة' }
const COLOURS = ['#2f4f78', '#4b4d52', '#5b1225', '#6a4818', '#74402f', '#1f5c68']
/** Al-Mulk, Al-Kahf, Ya-Sin, Al-Waqi'ah, As-Sajdah, Ar-Rahman: read by day or by week. */
const OFTEN = [67, 18, 36, 56, 32, 55]

/* Made as Home opens, not with the module: the words come in the language of the menus. */
export const surahs = (of = OFTEN): Slide[] => of.map((n, i) => {
  const m = meta(n)
  return {
    key: n,
    tick: n,
    colour: COLOURS[i % COLOURS.length],
    name: m.nameEn,
    href: `#/2/mushaf/${surahPage(n)}`,
    body: (
      <>
        <span className="sb-ar" lang="ar" dir="rtl">
          {plainAr(m.name)}
        </span>
        <b>{m.nameEn}</b>
        <small>
          {m.ayahs} ayahs
        </small>
      </>
    ),
  }
})
export const juz = (): Slide[] => Array.from({ length: 30 }, (_, i) => {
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

/** The page's words, each with the ayah it is of ("18:57"): the number that ends an ayah has no key of its own. */
type Said = { w: QfWord; ref: string }
export function saidOn(words: QfWord[]): Said[] {
  let ref = ''
  return words.map((w) => ({ w, ref: (ref = w.k?.split(':').slice(0, 2).join(':') ?? ref) }))
}

/**
 * Where the reader goes on: a window on the real page, in their own paper and ink, on the ayah after the one they stopped at, else the
 * first that begins on it. Light runs through it as it comes into view. It opens into the whole page, and can be heard, each
 * word lit as it is recited where the reciter's words are timed.
 */
const placeKept = () => {
  const last = Number(localStorage.getItem(LAST_READ_KEY))
  const page = clamp(last || 1, 1, 604)
  return { last, page, asked: [localStorage.getItem(LAST_AYAH_KEY), bookmarks().find((b) => b.ayah && b.page === page)?.ayah] }
}
function Continue({ player, readers }: { player: Player; readers: Reciter[] }) {
  const [{ last, page, asked }, setPlace] = useState(placeKept)
  const dark = useTheme() === 'dark'
  const paper = paperNow(dark)
  const reader = useReader()
  const ink = inkOn(paper, reader.ink)
  const tajweed = useScript() === 'tajweed'
  const palette = (colour: string) => paletteOf(page, tajweed, paper.dim ? 'dark' : 'light', colour, paper.bg)
  const [data, setData] = useState(() => drawnQf('v4', page))
  /** Drawn in the app's own letters, the printed page's not being had. */
  const [plain, setPlain] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const rows = useRef<HTMLDivElement>(null)
  const before = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    let live = true
    const show = (own: boolean) => (d: Drawn) => {
      if (!live) return
      setPlain(own)
      setData(d)
    }
    readyQf('v4', page).then(show(false), () => plainQf(page).then(show(true))).catch(() => {})
    return () => {
      live = false
    }
  }, [page])
  // Continue opens on a page that is ready, not one that begins to load.
  const lang = useLang()
  useEffect(() => void warmReader(page, reader.view, reader.glossLang, () => loadTranslation(meaningOf(reader.meaning, lang))).catch(() => {}), [page, reader.view, reader.glossLang, reader.meaning, lang])
  const { ayah, said, at } = useMemo(() => {
    const words = (data?.page.rows ?? []).flatMap((r) => (r.kind === 'words' ? r.words : []))
    const ayah = ayahOn(words, asked.find((k) => k && words.some((w) => w.k?.startsWith(`${k}:`))) ?? undefined)
    const said = saidOn(words)
    return { ayah, said, at: Math.max(0, said.findIndex((x) => x.ref === `${ayah?.s}:${ayah?.a}`)) }
  }, [data, asked])
  const ref = ayah ? `${ayah.s}:${ayah.a}` : ''

  // The end of the ayah before it, as many whole words as a line holds.
  useLayoutEffect(() => {
    const el = before.current
    if (!el) return
    const fit = () => {
      let room = el.clientWidth
      const words = [...el.children] as HTMLElement[]
      for (const w of words) w.style.display = ''
      const wide = words.map((w) => w.offsetWidth)
      for (let i = words.length - 1; i >= 0; i--) {
        room -= wide[i]
        if (room < 0) words[i].style.display = 'none'
      }
    }
    fit()
    void document.fonts?.ready.then(fit)
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [said, at])

  // The reciter who is on, where this surah is timed for them; the words follow the sound itself.
  const now = player.now
  const here = !!now && now.view.surah === ayah?.s
  const [timed, setTimed] = useState<{ id: string; rows: [number, number[]][] } | null>(null)
  useEffect(() => {
    if (!here || !ayah) return
    let live = true
    void timedReader([now.reciter.id], ayah.s, ayah.a).then((x) => live && setTimed(x))
    return () => {
      live = false
    }
  }, [here, now?.reciter.id, ayah])
  const [word, setWord] = useState('')
  const on = here && player.playing
  useEffect(() => {
    if (!here) return setWord('')
    if (!on || !timed || timed.id !== now.reciter.id) return
    const marks = timed.rows.flatMap(([a, starts]) => starts.map((ms, i) => ({ ms, key: starts.length > 1 ? `${ayah!.s}:${a}:${i + 1}` : `${ayah!.s}:${a}` })))
    const starts = marks.map((x) => x.ms)
    let raf = 0
    const tick = () => {
      setWord(marks[lastAtOrBefore(starts, player.clock() * 1000)]?.key ?? '')
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [here, on, timed, player.clock])
  const saying = said.some((x) => x.ref === word || x.w.k === word) ? word : ''
  // The card moves on with the place: not under the words being followed, but once they leave it or the sound stops.
  const busy = on && !!saying
  useEffect(() => {
    if (busy) return
    let live = true
    const moved = () => {
      const next = placeKept()
      if (next.page === page && next.asked[0] === asked[0]) return
      void readyQf('v4', next.page).then((d) => {
        if (!live) return
        setPlain(false)
        setData(d)
        setPlace(next)
      }, () => {})
    }
    moved()
    addEventListener(PLACED, moved)
    return () => {
      live = false
      removeEventListener(PLACED, moved)
    }
  }, [busy, page, asked])
  const spot = said.findIndex((x) => x.ref === saying || x.w.k === saying)
  useLayoutEffect(() => {
    const el = rows.current?.querySelector<HTMLElement>('[data-now]')
    rows.current?.style.setProperty('--up', String(el ? Math.max(0, Math.round((el.offsetTop - 9) / 47) - 1) : 0))
  }, [saying])
  const who = [...(now ? [now.reciter] : []), ...readers]
  const find = async () => ayah && timedReader(who.map((r) => r.id), ayah.s, ayah.a, said.filter((x) => x.ref === ref && x.w.k).length)
  /** Looked for once the card is seen, so that a tap is answered at once. */
  const ready = useRef(find)
  ready.current = find
  const [finding, setFinding] = useState(false)
  const play = async () => {
    if (!ayah || finding) return
    if (on || (here && saying)) return player.toggle()
    setFinding(true)
    const found = await find().finally(() => setFinding(false))
    const r = found && who.find((x) => x.id === found.id)
    // Nobody is timed there: the page itself, rather than the wrong ayah.
    if (!found || !r) return open()
    await player.play(r, ayah.s, seekFor(found.rows.find(([a]) => a === ayah.a)![1][0]))
  }

  const lit = useRef(false)
  const dim = paper.dim
  useEffect(() => {
    const el = rows.current
    if (!el || !ayah || lit.current) return
    const seen = new IntersectionObserver(
      ([x]) => {
        if (!x.isIntersecting || document.documentElement.dataset.opening !== undefined) return
        seen.disconnect()
        lit.current = true
        // After the light has run: reading the times takes a moment of its own.
        setTimeout(() => void ready.current().catch(() => {}), 1600)
        const all = [...el.querySelectorAll<HTMLElement>('.nh-w')]
        const mine = all.filter((w) => w.dataset.mine !== undefined)
        if (last) runLight(mine.filter((w) => w.dataset.k), mine.find((w) => !w.dataset.k) ?? null, [], dim, palette)
      },
      // Seen is seen above the tab bar.
      { threshold: [0.7, 0.9, 1], rootMargin: '0px 0px -110px' },
    )
    seen.observe(el.parentElement!)
    return () => seen.disconnect()
  }, [ayah])

  // The card's paper spreads to the edges of the screen, and is the page.
  const open = (e?: MouseEvent) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey)) return
    e?.preventDefault()
    const to = `#/2/mushaf/${page}`
    if (calm()) return void (location.hash = to)
    const r = rows.current!.parentElement!.getBoundingClientRect()
    const sheet = document.createElement('div')
    sheet.className = 'nh-spread'
    sheet.style.background = paper.bg
    document.body.append(sheet)
    haptic('light')
    const gone = () => void sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished.then(() => sheet.remove())
    void sheet
      .animate([{ clipPath: `inset(${Math.max(0, r.top)}px ${innerWidth - r.right}px ${Math.max(0, innerHeight - r.bottom)}px ${r.left}px round 40px)` }, { clipPath: 'inset(0 0 0 0 round 0)' }], { duration: 260, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' })
      .finished.then(() => {
        slid()
        location.hash = to
        if (last && ref) lightPage(ref, dim, palette, gone)
        else setTimeout(gone, 120)
      })
  }
  // It sinks as Home scrolls. In the iPhone app its button is Apple's glass, which stands where the page has it: there it only scrolls.
  useEffect(() => {
    const el = card.current!
    let gone = false
    const move = () => {
      const y = Math.max(0, scrollY)
      // From where it reaches the top of the screen.
      const g = clamp((y - el.offsetTop + 60) / 240, 0, 1)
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
    return () => removeEventListener('scroll', move)
  }, [])
  const s = ayah?.s ?? surahOfPage(page)
  const m = meta(s)
  const print = (x: Said, i: number) => {
    const mine = x.ref === ref
    const n = said.indexOf(x)
    return (
      <span key={i} className="nh-w" data-k={x.w.k} data-mine={mine ? '' : undefined} data-now={saying && (x.w.k === saying || (x.ref === saying && x.w.k)) ? '' : undefined} data-dim={(saying ? n > spot && x.ref !== saying : !mine) ? '' : undefined}>
        {x.w.g}
      </span>
    )
  }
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
      <a className="nh-open" href={`#/2/mushaf/${page}`} onClick={open} aria-label={last ? t('Continue reading') : t('Open the Mushaf')} />
      <div className="nh-paper" dir="rtl" lang="ar" translate="no" aria-hidden="true" style={{ background: paper.bg, color: ink, ['--paper' as string]: paper.bg }}>
        <div className={`nh-rows word-glass ${paper.dim ? 'on-dark' : 'on-light'} is-${reader.cursor}${plain ? ' is-plain' : ''}`} ref={rows} style={plain ? undefined : { fontFamily: `'${familyOf('v4', page)}'`, ['fontPalette' as string]: palette(ink) }}>
          {/* Each line says its own way: in Arabic menus one that does not runs from the left, its words in reverse (tokens.css). */}
          {at > 0 && (
            <p className="nh-before" dir="rtl" ref={before}>
              {said.slice(Math.max(0, at - 16), at).map(print)}
            </p>
          )}
          <p dir="rtl">{said.slice(at).map((x, i) => print(x, at + i))}</p>
        </div>
      </div>
      <div className="nh-foot">
        {!!last && <i className="nh-done" style={{ ['--read' as string]: `${ayah ? (100 * ayah.a) / m.ayahs : 0}%` }} />}
        <div>
          <b>{m.nameEn}</b>
          <small>{last && ayah ? `Ayah ${ayah.a} · Page ${page}` : `Page ${page}`}</small>
        </div>
        {ayah && (
          <Glass className="g-round nh-say">
            <button className="press" onClick={() => void play()} aria-busy={finding} aria-label={`${t(on ? 'Pause' : 'Play')}: ${m.nameEn}, ${ayah.a}`}>
              {on ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </button>
          </Glass>
        )}
        <span className="nh-go">
          <Glass className="fill" radius={22} aria-hidden="true" />
          <a href={`#/2/mushaf/${page}`} onClick={open} aria-hidden="true" tabIndex={-1}>
            {last ? t('Continue') : t('Read')}
            <Arrow />
          </a>
        </span>
      </div>
    </div>
  )
}

const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** A mosque: its newest prayer, then the last two days of them, as the Presidency has published them. They are heard; only the live channel is seen. */
function Mosque({ city, recs, player }: { city: City; recs: Rec[]; player: Player }) {
  const photos = usePhotos()
  const rp = usePlayRec(player)
  const mine = recs.filter((r) => r.c === city && r.mp4).sort(byNewest)
  const last = mine[0]
  const imamOf = (r: Rec) => shortName(r.im[0]) || r.who || ''
  const sounding = (r: Rec) => rp.on(r) && player.playing
  const days = [...new Set(mine.map((r) => r.d))].slice(0, 2)
  return (
    <div className="nh-mosque" data-city={city} dir="auto">
      <div className="nh-live sq">
        <span className={`from-above ${CITY_PLACE[city]}`} aria-hidden="true" />
        {last ? (
          <button aria-label={`${CITY_NAME[city]}, ${prayerName(last.p)}, ${imamOf(last)}`} aria-pressed={sounding(last)} onClick={() => rp.play(last)}>
            <em>{t('Latest')}</em>
            <b>{CITY_NAME[city]}</b>
            <small>
              {prayerName(last.p)} · {imamOf(last)}
            </small>
            <i>{sounding(last) ? <PauseIcon size={20} /> : <PlayIcon size={20} />}</i>
          </button>
        ) : (
          <b>{CITY_NAME[city]}</b>
        )}
        <a href={`#/2/live/${CITY_PLACE[city]}`}>{t('Watch live')}</a>
      </div>
      {days.map((d) => (
        <section key={d}>
          <h3>{dayName(d)}</h3>
          <ul className="nh-list sq">
            {mine
              .filter((r) => r.d === d)
              .map((r) => {
                const imam = imamOf(r)
                const on = sounding(r)
                return (
                  <li key={r.id}>
                    <button aria-pressed={on} onClick={() => rp.play(r)}>
                      {photos && r.im[0] ? <img src={imamPhoto(r.im[0])} alt="" draggable={false} /> : <i />}
                      <span>
                        <b>{prayerName(r.p)}</b>
                        <small>{imam}</small>
                      </span>
                      {on ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
                    </button>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Daily({ open, player }: { open?: City; player: Player }) {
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
          <Mosque key={c} city={c} recs={feed?.recs ?? []} player={player} />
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
      <div className="nh-tiles">
        <a className="sq press" href="#/2/salah">
          <Icon d="M4.5 8.5h15M8 3.500v3M16 3.500v3M6.500 5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
          {t('Every day')}
        </a>
        <a className="sq press" href="#/2/haramain/imams">
          <Icon d="M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c.6-4 3.500-6 7.500-6s6.900 2 7.500 6" />
          {t('Imams')}
        </a>
      </div>
      <p>{t('Recordings: Presidency of Religious Affairs.')}</p>
    </section>
  )
}

const Icon = ({ d }: { d: string }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

/** The newest khutbah of each mosque. Their list is half a megabyte, so it is asked for only as this comes near. */
function Sermons() {
  const box = useRef<HTMLElement>(null)
  const photos = usePhotos()
  const lang = useLang()
  const [all, setAll] = useState<Khutbahs | null>(null)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    let live = true
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        const show = (x: Khutbahs) => void (live && setAll(x))
        // Away from the internet the cards still lead to the list; only the newest titles are missing.
        loadKhutbahs().then((d) => (show(d), loadNewest().then((n) => show(withNewest(d, n)))), () => {}).catch(() => {})
      },
      { rootMargin: '900px' },
    )
    io.observe(box.current!)
    return () => ((live = false), io.disconnect())
  }, [])
  return (
    <section className="nh-sermons" ref={box} aria-label={t('Khutbahs')}>
      <h2>{t('Khutbahs')}</h2>
      <div className="nh-pair">
        {CITIES.map((c, place) => {
          const k = all?.items.find((x) => x.place === place && !isDua(x))
          const who = k && all?.sheikhs[k.who[0]]
          return (
            <a key={c} className="nh-sermon sq press" href={k ? `#/2/khutbah/${k.id}` : '#/2/khutbah'}>
              <span className={`from-above ${CITY_PLACE[c]}`} aria-hidden="true" />
              {photos && who && <img src={faceOf(who)} alt="" decoding="async" draggable={false} />}
              <small>{CITY_NAME[c]}</small>
              {k && (
                <>
                  <b dir="rtl" lang="ar">
                    {k.title}
                  </b>
                  <small>{[who && t(who.e), dateOf(k.date, lang === 'ar')].filter(Boolean).join(' · ')}</small>
                </>
              )}
            </a>
          )
        })}
      </div>
      <div className="nh-tiles">
        <a className="sq press nh-khutbah" href="#/2/khutbah">
          <Icon d="M12 14.500a3.500 3.500 0 0 0 3.500-3.500V6.500a3.500 3.500 0 1 0-7 0V11a3.500 3.500 0 0 0 3.500 3.500ZM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500v3M8.500 20.500h7" />
          {t('All khutbahs')}
        </a>
        <a className="sq press nh-duas" href="#/2/duas">
          <Icon d="M20 14.500A8.300 8.300 0 0 1 9.500 4 8.300 8.300 0 1 0 20 14.500Z" />
          {t('Witr duas')}
        </a>
      </div>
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
  const hidden = useHiddenPanels()
  // Who may read the last ayah out: the reciter last heard, then those timed word by word.
  const readers = useMemo(() => [resume?.reciterId, 'budair', 'qdc-husary', 'qdc-minshawi', 'qdc-afasy', 'qdc-sudais'].flatMap((id) => (id && byId.get(id)) || []), [byId, resume?.reciterId])
  const [by, setBy] = useState<'surah' | 'juz'>('surah')
  const items = useMemo(() => (by === 'surah' ? surahs() : juz()), [by])
  const friday = new Date().getDay() === 5
  return (
    <div className="nh">
      <Above player={player} open={open} />
      <Continue player={player} readers={readers} />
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
      {!hidden.has('latest') && <Daily open={open} player={player} />}
      <Sermons />
      {!hidden.has('kept') && <KeptSurahs byId={byId} player={player} except="" onResume={onResume} />}
      {!hidden.has('practice') && <Practice />}
    </div>
  )
}
