import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { loan, setPlaybackState, setPosition } from '../../player/mediaSession'
import { lsKey } from '../../storage/ns'
import { useAwake } from '../awake'
import { bringTo, Cursor, movedAt, useWordBox } from '../Cursor'
import { dateOf, faceOf, isDua, monthOf, yearOf, interpreted, titleOf, KINDS, loadKhutbahs, loadNewest, loadText, MOSQUES, searcher, site, tonguesOf, withNewest, type Khutbah, type Khutbahs, type Para, type Text, type Tongue, type Word } from '../khutbah'
import { Glass } from '../glass'
import { Lens, LensOn, ScrubLens } from '../Lens'
import { goBack, replaceHash } from '../nav'
import { quiet } from '../playTime'
import { loadWords } from '../qf'
import { setReader, useReader } from '../readerPrefs'
import { trouble } from '../trouble'
import { addNames, t, useLang } from '../words'
import { loadLayout, pageForKey } from '../../mushaf/data'
import { versesOf } from '../Verses'
import { RATES } from '../Playback'
import { Choices } from '../Choices'
import { grabRange } from '../swipe'
import { fmt, go, PauseIcon, PlayIcon } from './common'
import { lastCity, Toggle } from './Haramain'
import '../player.css'
import '../khutbah.css'

const RING = ['#e0b252', '#46b98a']
const ring = (k: Khutbah) => ({ '--ring': RING[k.place] }) as CSSProperties
/** Fifteen seconds back, or on: an arrow round the number. */
const Skip = ({ back }: { back?: boolean }) => (
  <svg width="42" height="42" viewBox="0 0 38 38" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? 'M12.5 8.2A13 13 0 1 1 6.7 15M17.5 3.7 12.3 8.3l5 4.6' : 'M25.5 8.2A13 13 0 1 0 31.3 15M20.5 3.7 25.7 8.3l-5 4.6'} />
    <text x="19" y="24.6" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="-apple-system, system-ui, sans-serif" fill="currentColor" stroke="none">
      {'15'}
    </text>
  </svg>
)
const Ic = ({ d, size = 24 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)
const Arrow = () => (
  <svg className="chev-back" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </svg>
)

/** The list as last seen, so going from it to a khutbah and back shows it at once. */
let seen: Khutbahs | null = null
function useKhutbahs() {
  const [all, setAll] = useState(seen)
  const [failed, setFailed] = useState(false)
  const get = useCallback(() => {
    setFailed(false)
    loadKhutbahs().then(
      (d) => {
        const show = (x: Khutbahs) => {
          addNames([...x.sheikhs, ...x.topics].map((n) => [n.e, n.n] as const))
          setAll((seen = x))
        }
        if (!seen) show(d)
        // Without the internet, or with the server away, the list is the one the app came with.
        loadNewest().then(
          (n) => show(withNewest(d, n)),
          () => {},
        )
      },
      () => setFailed(true),
    )
  }, [])
  useEffect(get, [get])
  return { all, failed, get }
}
const Failed = ({ children, again }: { children: ReactNode; again?: () => void }) => (
  <p className="kh-note" role="alert">
    {children}
    {again && (
      <button className="press" onClick={again}>
        Try again
      </button>
    )}
  </p>
)

/** What each list was showing, kept for the way back from a khutbah or a dua. */
const fresh = () => ({ kind: -1, sheikh: -1, topic: -1, year: '', place: -1, top: 0, shown: 40, query: '', open: false })
const lists = { khutbahs: fresh(), duas: fresh() }
/** Rows drawn at first, and at each coming near the end of them. */
const STEP = 40
/** The tab of khutbahs with an Urdu interpreter. */
const URDU = 8

export function KhutbahList({ duas = false }: { duas?: boolean }) {
  const was = lists[duas ? 'duas' : 'khutbahs']
  const { all, failed, get } = useKhutbahs()
  const mine = useMemo(() => (all?.items ?? []).filter((k) => isDua(k) === duas), [all, duas])
  const lang = useLang()
  const hasUrdu = useMemo(() => !!all && mine.some((k) => tonguesOf(all, k).includes('ur')), [all, mine])
  const [pick, setPick] = useState({ kind: was.kind, sheikh: was.sheikh, topic: was.topic, year: was.year, place: was.place < 0 ? (lastCity() === 'md' ? 1 : 0) : was.place })
  const [query, setQuery] = useState(was.query)
  const [open, setOpen] = useState(was.open)
  const [more, setMore] = useState(STEP)
  const search = useMemo(() => all && searcher(all), [all])
  const list = useMemo(
    () => mine.filter((k) => k.place === pick.place && (pick.kind === -1 || (pick.kind === 9 ? !!k.en : pick.kind === URDU ? tonguesOf(all!, k).includes('ur') : k.kind === pick.kind)) && (pick.sheikh < 0 || k.who.includes(pick.sheikh)) && (pick.topic < 0 || k.about.includes(pick.topic)) && (!pick.year || yearOf(k.date) === pick.year)),
    [all, mine, pick],
  )
  // Typed, it looks through both mosques and every kind.
  const found = useMemo(() => (search && query.trim() ? mine.filter(search(query)) : []), [search, mine, query])
  const count = useMemo(() => {
    const n = { who: new Map<number, number>(), about: new Map<number, number>(), year: new Map<string, number>() }
    for (const k of mine) {
      for (const f of ['who', 'about'] as const) for (const i of k[f]) n[f].set(i, (n[f].get(i) ?? 0) + 1)
      const y = yearOf(k.date)
      if (y) n.year.set(y, (n.year.get(y) ?? 0) + 1)
    }
    return n
  }, [mine])
  const years = useMemo(() => [...count.year.keys()].sort((a, b) => Number(b) - Number(a)), [count])
  useEffect(() => void Object.assign(was, pick, { query, open }), [was, pick, query, open])
  const choose = (p: Partial<typeof pick>) => {
    was.top = 0
    was.shown = STEP
    setPick((x) => ({ ...x, ...p }))
  }
  /** Chosen from the search. Where this mosque has none of it, the other is shown. */
  const from = (p: Partial<typeof pick>) => {
    const to = { kind: -1, sheikh: -1, topic: -1, year: '', ...p }
    const has = (place: number) => mine.some((k) => k.place === place && (to.sheikh < 0 || k.who.includes(to.sheikh)) && (to.topic < 0 || k.about.includes(to.topic)) && (!to.year || yearOf(k.date) === to.year))
    choose({ ...to, place: has(pick.place) ? pick.place : 1 - pick.place })
    setQuery('')
    setOpen(false)
  }
  const arabic = lang === 'ar'
  const chosen = all && (pick.sheikh >= 0 ? all.sheikhs[pick.sheikh].e : pick.topic >= 0 ? all.topics[pick.topic].e : null)
  return (
    <div className="kh">
      <header className="kh-top">
        <a className="kh-ico press" href="#/2" aria-label={t('Back')} onClick={goBack}>
          <Arrow />
        </a>
        <nav className="kh-names" aria-label={t('Khutbahs or duas')}>
          {([[false, 'Khutbahs'], [true, 'Witr duas']] as const).map(([d, name]) => (
            <a key={name} href={d ? '#/2/duas' : '#/2/khutbah'} aria-current={d === duas ? 'page' : undefined} onClick={(e) => (e.preventDefault(), replaceHash(e.currentTarget.href))}>
              {name}
            </a>
          ))}
        </nav>
      </header>
      <form className="kh-seek" role="search" onSubmit={(e) => (e.preventDefault(), (document.activeElement as HTMLElement | null)?.blur())}>
        <Glass radius={24} className="un-find">
          <Ic d="M10.8 4.5a6.3 6.3 0 1 0 0 12.6 6.3 6.3 0 0 0 0-12.6M15.5 15.5l4.5 4.5" size={21} />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            placeholder={t(duas ? 'Sheikh or year' : 'Sheikh, topic or date')}
            aria-label={t(duas ? 'Search the duas' : 'Search the khutbahs')}
            onFocus={() => setOpen(true)}
            onChange={(e) => (setQuery(e.target.value), setMore(STEP))}
          />
        </Glass>
        {open && (
          <button type="button" className="kh-done press" onClick={() => (setOpen(false), setQuery(''))}>
            Done
          </button>
        )}
      </form>
      {failed ? (
        <Failed again={get}>The khutbahs could not be loaded. Check your connection.</Failed>
      ) : !all ? (
        <p className="kh-note" role="status">
          Loading the khutbahs…
        </p>
      ) : open ? (
        <div className="kh-find">
          {query.trim() ? (
            <>
              <p className="kh-count" role="status">
                {found.length === 1 ? t('One found') : found.length ? t('{n} found', { n: found.length }) : t(duas ? 'Nothing found. Try a sheikh or a year.' : 'No khutbah found. Try a sheikh, a topic or a year.')}
              </p>
              {found.slice(0, more).map((k) => (
                <Row key={k.id} k={k} all={all} arabic={arabic} where />
              ))}
              {found.length > more && (
                <button className="kh-more press" onClick={() => setMore((x) => x + STEP)}>
                  Show more
                </button>
              )}
            </>
          ) : (
            <>
              <h2>By year</h2>
              <div className="kh-topics kh-years">
                {years.map((y) => (
                  <button key={y} className="press" onClick={() => from({ year: y })}>
                    <span>{y}</span> <small>{count.year.get(y)}</small>
                  </button>
                ))}
              </div>
              {count.about.size > 0 && <h2>Topics</h2>}
              <div className="kh-topics">
                {all.topics
                  .map((s, i) => ({ s, i, n: count.about.get(i) ?? 0 }))
                  .filter((x) => x.n)
                  .sort((a, b) => b.n - a.n)
                  .map(({ s, i, n }) => (
                    <button key={i} className="press" onClick={() => from({ topic: i })}>
                      <span>{s.e}</span> <small>{n}</small>
                    </button>
                  ))}
              </div>
              <h2>Sheikhs</h2>
              <div className="kh-faces">
                {all.sheikhs
                  .map((s, i) => ({ s, i, n: count.who.get(i) ?? 0 }))
                  .filter((x) => x.n)
                  .sort((a, b) => b.n - a.n)
                  .map(({ s, i, n }) => (
                    <button key={i} className="press" onClick={() => from({ sheikh: i })}>
                      <img src={faceOf(s)} alt="" decoding="async" loading="lazy" />
                      <b>{s.e}</b>
                      <small>{n}</small>
                    </button>
                  ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <List key={Object.values(pick).join()} was={was} list={list} all={all} arabic={arabic}>
          <Toggle city={pick.place ? 'md' : 'mk'} onChange={(c) => choose({ place: c === 'md' ? 1 : 0 })} />
          <nav className="kh-kinds" aria-label={t('Kind')}>
            {([[-1, 'All'], [9, 'Word by word'], ...(hasUrdu ? [[URDU, 'In Urdu']] : []), ...(duas ? [4, 5] : [0, 1, 2, 3]).map((i) => [i, KINDS[i]])] as [number, string][]).map(([i, x]) => (
              <button key={i} className="press" aria-pressed={pick.kind === i} onClick={() => choose({ kind: i })}>
                {x}
              </button>
            ))}
            <select aria-label={t('Year')} className={pick.year ? 'on' : ''} value={pick.year} onChange={(e) => choose({ year: e.target.value })}>
              <option value="">{t('Any year')}</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </nav>
          {chosen && (
            <button className="kh-chosen press" aria-label={t('Show all')} onClick={() => choose({ sheikh: -1, topic: -1 })}>
              <span>{chosen}</span> <small>{list.length}</small> <i aria-hidden="true">×</i>
            </button>
          )}
        </List>
      )}
    </div>
  )
}

const Face = ({ k, all, big }: { k: Khutbah; all: Khutbahs; big?: boolean }) => <span className="kh-frame">{k.who.length > 0 && <img src={faceOf(all.sheikhs[k.who[0]], big)} alt="" decoding="async" loading={big ? undefined : 'lazy'} />}</span>
/** `where`: with its mosque, where both are in one list. `brief`: at the head of the player, where the bar says the minutes. */
const Line = ({ k, all, arabic, brief, where }: { k: Khutbah; all: Khutbahs; arabic: boolean; brief?: boolean; where?: boolean }) => (
  <small>
    {[...(isDua(k) ? [t(KINDS[k.kind])] : k.who.map((i) => t(all.sheikhs[i].e))), ...(where || brief ? [t(MOSQUES[k.place])] : []), dateOf(k.date, arabic), ...(brief || k.secs < 60 ? [] : [t('{n} min', { n: Math.round(k.secs / 60) })])].filter(Boolean).join(' · ')}
  </small>
)
const Title = ({ k, all, arabic }: { k: Khutbah; all: Khutbahs; arabic: boolean }) => (
  <b dir={arabic ? 'rtl' : 'ltr'} lang={arabic ? 'ar' : 'en'}>
    {titleOf(k, all, arabic)}
  </b>
)
const Row = memo(function Row({ k, all, arabic, where }: { k: Khutbah; all: Khutbahs; arabic: boolean; where?: boolean }) {
  return (
    <a className="kh-hit" href={`#/2/khutbah/${k.id}`} style={ring(k)}>
      <Face k={k} all={all} />
      <span>
        <Title k={k} all={all} arabic={arabic} />
        <Line k={k} all={all} arabic={arabic} where={where} />
      </span>
    </a>
  )
})

/**
 * The newest in the mosque's own picture, and the rest under it by month: an ordinary list the phone scrolls by itself.
 * It was a stage redrawn at every step of the scroll, which a phone could not keep up with (owner, 1 January 2027).
 */
function List({ was, list, all, arabic, children }: { was: { top: number; shown: number }; list: Khutbah[]; all: Khutbahs; arabic: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(was.shown)
  useLayoutEffect(() => {
    const el = box.current!
    el.scrollTop = was.top
    const on = () => void (was.top = el.scrollTop)
    el.addEventListener('scroll', on, { passive: true })
    return () => el.removeEventListener('scroll', on)
  }, [was])
  useEffect(() => {
    was.shown = shown
    if (shown >= list.length || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && startTransition(() => setShown((n) => n + STEP)), { root: box.current, rootMargin: '1600px' })
    io.observe(end.current!)
    return () => io.disconnect()
  }, [shown, list, was])
  const months = useMemo(() => {
    const out: { name: string; items: Khutbah[] }[] = []
    for (const k of list.slice(1, shown)) {
      const name = monthOf(k.date)
      if (out.at(-1)?.name !== name) out.push({ name, items: [] })
      out.at(-1)!.items.push(k)
    }
    return out
  }, [list, shown])
  const k = list[0]
  return (
    <div className="kh-list" ref={box} tabIndex={0} aria-label={t('Newest first')}>
      {children}
      {k ? (
        <a className="kh-now press" href={`#/2/khutbah/${k.id}`} style={ring(k)}>
          <span className={`from-above ${k.place ? 'madinah' : 'makkah'}`} aria-hidden="true" />
          <Face k={k} all={all} big />
          <span>
            <Title k={k} all={all} arabic={arabic} />
            <Line k={k} all={all} arabic={arabic} />
            <em>
              {k.video && <span>Video</span>} {k.en && <span>Word by word</span>} {tonguesOf(all, k).includes('ur') && <span>In Urdu</span>}
            </em>
          </span>
        </a>
      ) : (
        <Failed>There is nothing of this kind here.</Failed>
      )}
      {months.map((m, i) => (
        <section key={`${m.name}${i}`}>
          <h2>{dateOf(m.name, arabic)}</h2>
          {m.items.map((x) => (
            <Row key={x.id} k={x} all={all} arabic={arabic} />
          ))}
        </section>
      ))}
      <div ref={end} />
    </div>
  )
}

type Mode = 'words' | 'sentences' | 'arabic' | 'meaning'
const MODE = lsKey('khutbah-mode')
const RATE = lsKey('khutbah-rate')
const MODES: [Mode, string][] = [
  ['words', 'Words'],
  ['sentences', 'Sentences'],
  ['arabic', 'Arabic'],
  ['meaning', 'English'],
]
const modeNow = (): Mode => {
  const m = localStorage.getItem(MODE)
  return MODES.find((x) => x[0] === m)?.[0] ?? 'words'
}

/** The words of the Quran and their meanings, from the app's own text: the khutbah's file only says which they are. */
async function quranIn(p: Para[], lang: 'en' | 'ur'): Promise<Map<string, [string, string]>> {
  const keys = new Set(p.flatMap((x) => x.w.flatMap((w) => (w[3] ? [w[3]] : []))))
  const out = new Map<string, [string, string]>()
  if (!keys.size) return out
  for (const v of versesOf((await loadLayout()).pages.flat())) for (const [text, k] of v.w) if (keys.has(k)) out.set(k, [text, ''])
  const pages = new Set(await Promise.all([...keys].map(pageForKey)))
  await Promise.all(
    [...pages].map((n) =>
      loadWords(n, lang).then(
        (ws) => ws.forEach((w) => w.k && out.has(w.k) && (out.get(w.k)![1] = w.m)),
        // Without the internet the ayah is still there, only its meanings are not.
        () => {},
      ),
    ),
  )
  return out
}

export function KhutbahPlayer({ id }: { id: string }) {
  const { all, failed, get } = useKhutbahs()
  const k = all?.items.find((x) => x.id === id)
  if (all && k) return <Player k={k} all={all} />
  return (
    <div className="kh">
      <header className="kh-top">
        <a className="kh-ico press" href="#/2/khutbah" aria-label={t('Back')} onClick={goBack}>
          <Arrow />
        </a>
      </header>
      {failed ? <Failed again={get}>The khutbahs could not be loaded. Check your connection.</Failed> : all ? <Failed>This khutbah is not in the list.</Failed> : null}
    </div>
  )
}

function Player({ k, all }: { k: Khutbah; all: Khutbahs }) {
  const lang = useLang()
  const reader = useReader()
  const to = reader.glossLang
  const tongues = tonguesOf(all, k)
  // Chosen from the Urdu tab, it opens in Urdu.
  const [tongue, setTongue] = useState<Tongue | ''>(lists.khutbahs.kind === URDU && tongues.includes('ur') ? 'ur' : '')
  // The interpreter is not in step with the film or the words: with him there is only the imam's portrait.
  const film = !!k.video && !tongue
  const worded = !!k.en && !tongue
  const [kept, setMode] = useState(modeNow)
  // The menus in Arabic: the Arabic alone.
  const mode: Mode = lang === 'ar' ? 'arabic' : kept
  const [text, setText] = useState<Text | null>(null)
  const [lost, setLost] = useState(false)
  const [quran, setQuran] = useState<Map<string, [string, string]> | null>(null)
  const [on, setOn] = useState(false)
  const [wait, setWait] = useState(false)
  const [bad, setBad] = useState(false)
  const [sec, setSec] = useState(0)
  const [len, setLen] = useState(k.secs)
  const [word, setWord] = useState(-1)
  const [sheet, setSheet] = useState(false)
  const [rate, setRate] = useState(() => Number(localStorage.getItem(RATE)) || 1)
  /** When it stops by itself (ms since epoch), and the minutes chosen. */
  const [sleep, setSleep] = useState<{ min: number; until: number } | null>(null)
  useEffect(() => {
    if (!sleep) return
    const id = window.setTimeout(() => (media.current?.pause(), setSleep(null)), Math.max(0, sleep.until - Date.now()))
    return () => clearTimeout(id)
  }, [sleep])
  const media = useRef<HTMLVideoElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  useAwake(on)

  const getText = useCallback(() => {
    if (!k.en) return
    setLost(false)
    loadText(k).then(setText, () => setLost(true))
  }, [k])
  useEffect(getText, [getText])
  useEffect(() => {
    let live = true
    if (text) void quranIn(text.p, to).then((q) => live && setQuran(q), () => live && setLost(true))
    return () => void (live = false)
  }, [text, to])

  /** Every word's time, and where each paragraph begins among them. */
  const flat = useMemo(() => {
    const times: number[] = []
    const first: number[] = []
    for (const p of text?.p ?? []) {
      first.push(times.length)
      p.w.forEach((_, i) => times.push(p.t[i] ?? NaN))
    }
    // A heading he does not say has no time: it takes the next word's, and so is never lit itself.
    for (let i = times.length - 1; i >= 0; i--) if (Number.isNaN(times[i])) times[i] = times[i + 1] ?? Infinity
    return { times, first }
  }, [text])
  const wordAt = useCallback(
    (s: number) => {
      let a = 0
      let b = flat.times.length
      while (a < b) {
        const m = (a + b) >> 1
        if (flat.times[m] <= s) a = m + 1
        else b = m
      }
      return a - 1
    },
    [flat],
  )
  useEffect(() => {
    const el = media.current
    if (!el) return
    let id = 0
    const look = () => {
      setSec(Math.floor(el.currentTime))
      setWord(wordAt(el.currentTime + 0.06))
      if (on) id = requestAnimationFrame(look)
    }
    look()
    el.addEventListener('seeked', look)
    return () => {
      cancelAnimationFrame(id)
      el.removeEventListener('seeked', look)
    }
  }, [on, wordAt])

  const play = useCallback(() => {
    const el = media.current
    if (!el) return
    quiet.now()
    setBad(false)
    if (el.error) el.load()
    el.play().catch((e: Error) => e.name !== 'AbortError' && setBad(true))
  }, [])
  const seek = useCallback((s: number) => {
    const el = media.current
    if (!el) return
    el.currentTime = Math.max(0, Math.min(s, el.duration || s))
    setSec(Math.floor(el.currentTime))
  }, [])
  const hear = useCallback(
    (i: number) => {
      seek(flat.times[i])
      if (page.current) movedAt.delete(page.current)
      play()
    },
    [flat, seek, play],
  )

  const names = k.who.map((i) => t(all.sheikhs[i].e)).join(', ')
  useEffect(() => {
    const step = (d: number) => seek((media.current?.currentTime ?? 0) + d * 15)
    loan.current = { play, pause: () => media.current?.pause(), stop: () => media.current?.pause(), seek, step, next: () => step(1), prev: () => step(-1) }
    const session = (navigator as { mediaSession?: MediaSession }).mediaSession
    const had = session?.metadata ?? null
    if (session && typeof MediaMetadata !== 'undefined')
      session.metadata = new MediaMetadata({ title: titleOf(k, all, lang === 'ar'), artist: names, album: t(MOSQUES[k.place]), artwork: k.who.length ? [{ src: new URL(faceOf(all.sheikhs[k.who[0]], true), location.href).href }] : [] })
    return () => {
      loan.current = null
      if (session) session.metadata = had
    }
  }, [k, all, names, play, seek])

  // The words stay under the eye as he speaks.
  useEffect(() => {
    const box = page.current
    // Without the words the sentence itself is followed.
    const el = root.current?.querySelector(mode === 'meaning' ? 'section.now' : `[data-i="${word}"]`)
    if (!box || !el || !on) return
    const r = el.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    if (r.top < b.top + 40 || r.bottom > b.top + b.height * 0.62) bringTo(box, r.top - b.top - b.height * 0.24)
  }, [word, mode, on, quran])
  const box = useWordBox(root, reader.cursor === 'glass' && word >= 0 ? `[data-i="${word}"] > b` : null, [mode, to, quran, text])

  /**
   * While he speaks the controls melt away and his words have the screen, the meaning under them (owner, 1 January 2027:
   * two lines were left of them). First they fade, then they give up their room; a tap brings them back.
   */
  const [alone, setAlone] = useState<'' | 'going' | 'gone'>('')
  const [touched, setTouched] = useState(0)
  const stay = () => {
    setAlone('')
    setTouched((n) => n + 1)
  }
  const melts = on && worded && !sheet && !wait && !bad
  useEffect(() => {
    setAlone('')
    if (!melts) return
    const a = setTimeout(() => setAlone('going'), 4000)
    const b = setTimeout(() => setAlone('gone'), 4300)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [melts, touched, mode])
  // The room above the words goes too: they are held where they were, and then led on from there.
  const top = useRef(0)
  useLayoutEffect(() => {
    const el = page.current
    if (!el) return
    const y = el.getBoundingClientRect().top
    if (top.current) el.scrollTop += y - top.current
    top.current = y
  }, [alone])

  const moved = () => page.current && movedAt.set(page.current, performance.now())
  const now = word < 0 ? -1 : flat.first.filter((x) => x <= word).length - 1
  const src = tongue ? interpreted(k, tongue) : site(k.video || k.sound)
  // Another recording in the element goes back to its usual speed.
  useEffect(() => {
    const el = media.current
    if (el) el.defaultPlaybackRate = el.playbackRate = rate
  }, [rate, src])
  const out = media.current as (HTMLVideoElement & { webkitShowPlaybackTargetPicker?: () => void; webkitEnterFullscreen?: () => void }) | null
  const canAirPlay = typeof HTMLMediaElement !== 'undefined' && 'webkitShowPlaybackTargetPicker' in HTMLMediaElement.prototype
  const his = () => {
    Object.assign(lists[isDua(k) ? 'duas' : 'khutbahs'], fresh(), { sheikh: k.who[0], place: k.place })
    go(isDua(k) ? 'duas' : 'khutbah')
  }
  const speak = (l: Tongue | '') => {
    if (l === tongue) return
    // Drawn within the tap, so that the phone lets the new recording begin.
    flushSync(() => {
      setTongue(l)
      setBad(false)
      setSec(0)
      setWord(-1)
      if (!l) setLen(k.secs)
    })
    quiet.now()
    const el = media.current!
    el.play().catch((e: Error) => e.name !== 'AbortError' && setBad(true))
  }
  const by = (
    <div className="kh-by">
      <h1>
        <span dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
          {titleOf(k, all, lang === 'ar')}
        </span>
      </h1>
      <Line k={k} all={all} arabic={lang === 'ar'} brief />
    </div>
  )
  return (
    <div
      className={`kh kh-play${film ? ' film' : ''}${worded ? '' : ' mute'}${alone ? ` ${alone}` : ''}`}
      style={ring(k)}
      data-light={reader.cursor}
      onPointerDown={() => !alone && stay()}
      onKeyDown={stay}
      onClickCapture={(e) => {
        // The first tap only brings the controls back: it lands on no word.
        if (!alone) return
        e.stopPropagation()
        e.preventDefault()
        stay()
      }}
    >
      {film ? null : <i className="kh-lamp" aria-hidden="true" />}
      <header className="kh-top">
        <a className="kh-ico press" href={isDua(k) ? '#/2/duas' : '#/2/khutbah'} aria-label={t('Back')} onClick={goBack}>
          <Arrow />
        </a>
        {(film || worded) && by}
      </header>
      {sheet && (
        <Choices label={t('Playback')} onClose={() => setSheet(false)}>
          <h2 className="h-h2">Speed</h2>
          <div className="pb-row even" style={{ '--n': RATES.length } as CSSProperties} role="group" aria-label={t('Speed')}>
            {RATES.map((r) => (
              <button key={r} className="press" aria-pressed={rate === r} onClick={() => (setRate(r), localStorage.setItem(RATE, String(r)))}>{`${r}×`}</button>
            ))}
          </div>
          <h2 className="h-h2">Sleep timer</h2>
          <div className="pb-row even" style={{ '--n': 5 } as CSSProperties} role="group" aria-label={t('Sleep timer')}>
            {[0, 15, 30, 45, 60].map((m) => (
              <button key={m} className="press" aria-pressed={(sleep?.min ?? 0) === m} onClick={() => setSleep(m ? { min: m, until: Date.now() + m * 60_000 } : null)}>
                {m ? t('{n} min', { n: m }) : t('Off')}
              </button>
            ))}
          </div>
          {worded && lang !== 'ar' && (
            <>
              <h2 className="h-h2">Translation</h2>
              <div className="pb-row even" style={{ '--n': 2 } as CSSProperties} role="group" aria-label={t('Translation')}>
                <button lang="en" className="press" aria-pressed={to === 'en'} onClick={() => setReader({ glossLang: 'en' })}>
                  {'English'}
                </button>
                <button lang="ur" className="press" aria-pressed={to === 'ur'} onClick={() => setReader({ glossLang: 'ur' })}>
                  Urdu
                </button>
              </div>
              <h2 className="h-h2">How the words light</h2>
              <div className="pb-row even" style={{ '--n': 2 } as CSSProperties} role="group" aria-label={t('How the words light')}>
                <button className="press" aria-pressed={reader.cursor === 'glass'} onClick={() => setReader({ cursor: 'glass' })}>
                  Glass
                </button>
                <button className="press" aria-pressed={reader.cursor === 'glow'} onClick={() => setReader({ cursor: 'glow' })}>
                  Glow
                </button>
              </div>
            </>
          )}
          {worded && tongues.length > 0 && (
            <>
              <h2 className="h-h2">{t('Listen in')}</h2>
              <div className="pb-row even" style={{ '--n': tongues.length + 1 } as CSSProperties} role="group" aria-label={t('Listen in')}>
                {(['', ...tongues] as const).map((l) => (
                  <button key={l} data-tongue={l || 'ar'} className="press" aria-pressed={tongue === l} onClick={() => speak(l)}>
                    {t({ '': 'In Arabic', ur: 'In Urdu', en: 'In English' }[l])}
                  </button>
                ))}
              </div>
            </>
          )}
        </Choices>
      )}
      {!worded && <i className={`from-above kh-above ${k.place ? 'madinah' : 'makkah'}`} aria-hidden="true" />}
      <div className="kh-face">
        {/* A sound plays in the same element: it only has no picture. */}
        <video
          ref={media}
          src={src}
          poster={film && k.who.length ? faceOf(all.sheikhs[k.who[0]], true) : undefined}
          preload="metadata"
          playsInline
          className={film ? '' : 'kh-sound'}
          onLoadedMetadata={(e) => {
            // Past the adhan; the bar still goes back to it.
            const from = tongue ? all.sounds[`${k.id}-${tongue}`] : 0
            if (from) e.currentTarget.currentTime = from
          }}
          onPlay={() => (setOn(true), setPlaybackState('playing'))}
          onPause={() => (setOn(false), setWait(false), setPlaybackState('paused'))}
          onWaiting={() => setWait(true)}
          onPlaying={() => (setWait(false), setBad(false))}
          onError={() => (setBad(true), setOn(false), setWait(false))}
          onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setLen(e.currentTarget.duration)}
          onTimeUpdate={(e) => setPosition(e.currentTarget as unknown as HTMLAudioElement)}
        />
        {!film && !worded && (
          <>
            <Face k={k} all={all} big />
            {by}
          </>
        )}
      </div>
      {worded && lang !== 'ar' && (
        <nav className="hr-toggle kh-modes" data-glass-host="" aria-label={t('How to read it')}>
          <Lens value={mode} />
          {MODES.map(([m, name]) => (
            <button
              key={m}
              aria-pressed={mode === m}
              className={mode === m ? 'on' : ''}
              onClick={() => {
                localStorage.setItem(MODE, m)
                setMode(m)
              }}
            >
              {mode === m && <LensOn />}
              {m === 'meaning' && to === 'ur' ? 'Urdu' : name}
            </button>
          ))}
        </nav>
      )}
      {worded && (
        <div className="kh-text" ref={page} tabIndex={0} aria-label={t('His words')} onWheel={moved} onTouchMove={moved} onPointerDown={moved}>
          {lost ? (
            <Failed again={getText}>The words could not be loaded. Check your connection.</Failed>
          ) : (
            text &&
            quran && (
              <div className={`kh-words is-${mode} word-glass`} ref={root} dir="rtl">
                <Cursor at={box} />
                {text.p.map((p, i) => (
                  <Paragraph key={i} p={p} first={flat.first[i]} at={i === now ? word : i < now ? Infinity : -1} mode={mode} to={to} quran={quran} hear={hear} />
                ))}
                <p className="kh-src" dir="auto">
                  {t(text.from ? 'The recording is from the Presidency of Religious Affairs, and the Arabic from khutabaa.com. AI translated it, and it may hold mistakes.' : text.ai ? 'The recording is from the Presidency of Religious Affairs. AI wrote down the Arabic and translated it, and it may hold mistakes.' : 'The recording and the Arabic are from the Presidency of Religious Affairs. AI translated it, and it may hold mistakes.')}
                </p>
              </div>
            )
          )}
        </div>
      )}
      {!worded && tongues.length > 0 && (
        <nav className="hr-toggle kh-tongues" data-glass-host="" aria-label={t('Listen in')}>
          <Lens value={tongue} />
          {(['', ...tongues] as const).map((l) => (
            <button key={l} data-tongue={l || 'ar'} aria-pressed={tongue === l} className={tongue === l ? 'on' : ''} onClick={() => speak(l)}>
              {tongue === l && <LensOn />}
              {t({ '': 'In Arabic', ur: 'In Urdu', en: 'In English' }[l])}
            </button>
          ))}
        </nav>
      )}
      {alone && <i className="kh-thin" style={{ '--p': Math.min(1, sec / Math.max(1, len)) } as CSSProperties} aria-hidden="true" />}
      <footer className="kh-foot">
        {(bad || tongue) && (
          <p className="kh-ai" role={bad ? 'alert' : undefined}>
            {bad ? t(trouble('')) : t("The Presidency's own interpreter")}
          </p>
        )}
        <label className="pl-scrub" style={{ '--p': Math.min(1, sec / Math.max(1, len)) } as CSSProperties} onPointerDown={(e) => grabRange(e.nativeEvent, e.currentTarget, () => {}, () => {})}>
          <span className="pl-track" data-track="" aria-hidden="true">
            <i />
            <span className="pl-at">
              <b data-knob="" />
            </span>
          </span>
          <input type="range" min={0} max={Math.max(1, Math.floor(len))} step={1} value={sec} aria-label={t('Place in the recording')} aria-valuetext={fmt(sec)} onChange={(e) => seek(Number(e.target.value))} />
          <ScrubLens />
        </label>
        <div className="pl-times" dir="ltr">
          <span>{fmt(sec)}</span>
          <span>{len > 0 && `−${fmt(len - sec)}`}</span>
        </div>
        <div className="pl-controls" dir="ltr">
          <Glass className="g-round pl-round">
            <button className="press" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-label={`Playback speed, ${rate}×`}>
              {rate}×
            </button>
          </Glass>
          <button className="pl-surah press" aria-label={t('Back 15 seconds')} onClick={() => seek((media.current?.currentTime ?? 0) - 15)}>
            <Skip back />
          </button>
          <button className={`pl-play kh-pp press${wait ? ' wait' : ''}`} aria-label={t(on ? 'Pause' : 'Play')} onClick={() => (on ? media.current?.pause() : play())}>
            {on ? <PauseIcon size={58} w={5} /> : <PlayIcon size={58} />}
          </button>
          <button className="pl-surah press" aria-label={t('Forward 15 seconds')} onClick={() => seek((media.current?.currentTime ?? 0) + 15)}>
            <Skip />
          </button>
          <Glass className="g-round pl-round">
            <button className={`press${sleep ? ' on' : ''}`} onClick={() => setSheet(true)} aria-haspopup="dialog" aria-label={sleep ? t('Sleep timer: {n} min', { n: sleep.min }) : t('Sleep timer')}>
              <Ic d="M20 14.5A8.3 8.3 0 0 1 9.5 4 8.3 8.3 0 1 0 20 14.5Z" size={22} />
            </button>
          </Glass>
        </div>
        <Glass radius={30} className="pl-bar">
          {k.who.length > 0 && (
            <button className="press" onClick={his} aria-label={t('More from this sheikh')}>
              <Ic d="M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 19.5c.5-3.3 3-5.2 6.5-5.200s6 1.9 6.5 5.200M16.5 6h5M16.5 10h5M18.5 14h3" />
            </button>
          )}
          {worded && (
            <button className="kh-aa press" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-label={t('How the words light, and their language')}>
              Aa
            </button>
          )}
          {film && (
            <button className="press" aria-label={t('Full screen')} onClick={() => (out?.requestFullscreen ? void out.requestFullscreen().catch(() => {}) : out?.webkitEnterFullscreen?.())}>
              <Ic d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </button>
          )}
          {canAirPlay && (
            <button className="press" aria-label="AirPlay" onClick={() => out?.webkitShowPlaybackTargetPicker?.()}>
              <Ic d="M6.5 16.5h-1a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-1M12 14.5l4.5 5.5h-9z" />
            </button>
          )}
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button className="press" aria-label={t('Share')} onClick={() => void navigator.share({ title: titleOf(k, all, lang === 'ar'), url: location.href }).catch(() => {})}>
              <Ic d="M12 14.500V3.500M8 7l4-3.500L16 7M7 10.500H5.500v10h13v-10H17" />
            </button>
          )}
        </Glass>
      </footer>
    </div>
  )
}

/** `at`: the word being said, -1 before the paragraph is reached, Infinity once it is past. */
const Paragraph = memo(function Paragraph({ p, first, at, mode, to, quran, hear }: { p: Para; first: number; at: number; mode: Mode; to: 'en' | 'ur'; quran: Map<string, [string, string]>; hear: (i: number) => void }) {
  const say = (w: Word, j: number) => {
    const i = first + j
    const q = w[3] ? quran.get(w[3]) : undefined
    return (
      <button key={j} type="button" data-i={i} className={`${i < at ? 'said' : i === at ? 'at' : ''}${w[3] ? ' q' : ''}`} onClick={() => hear(i)}>
        <b lang="ar">{q ? q[0] : w[0]}</b>
        {mode === 'words' && (
          <small lang={to} dir={to === 'ur' ? 'rtl' : 'ltr'}>
            {q ? q[1] : w[to === 'ur' ? 2 : 1]}
          </small>
        )}
      </button>
    )
  }
  const state = at === Infinity ? 'past' : at >= 0 ? 'now' : ''
  if (mode === 'words' || mode === 'arabic') return <div className={`kh-p ${state}`}>{p.w.map(say)}</div>
  return (
    <>
      {p.s.map((s, n) => {
        const end = p.s[n + 1]?.[0] ?? p.w.length
        const mine = at >= first + s[0] && at < first + end
        return (
          <section key={n} className={at >= first + end ? 'past' : mine ? 'now' : ''}>
            {mode === 'sentences' && <div className="kh-p">{p.w.slice(s[0], end).map((w, j) => say(w, s[0] + j))}</div>}
            <p className="kh-s" lang={to} dir={to === 'ur' ? 'rtl' : 'ltr'} onClick={() => hear(first + s[0])}>
              {s[to === 'ur' ? 2 : 1]}
            </p>
          </section>
        )
      })}
    </>
  )
})
