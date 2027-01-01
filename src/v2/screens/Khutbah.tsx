import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { loan, setPlaybackState, setPosition } from '../../player/mediaSession'
import { lsKey } from '../../storage/ns'
import { useAwake } from '../awake'
import { bringTo, Cursor, movedAt, useWordBox } from '../Cursor'
import { dateOf, isDua, interpreted, KHUTBAH_SITE, KINDS, latin, loadKhutbahs, loadNewest, loadText, MOSQUES, searcher, tonguesOf, withNewest, type Khutbah, type Khutbahs, type Para, type Text, type Tongue, type Word } from '../khutbah'
import { imamPhoto } from '../haramain'
import { goBack, replaceHash } from '../nav'
import { quiet } from '../playTime'
import { loadWords } from '../qf'
import { setReader, useReader } from '../readerPrefs'
import { trouble } from '../trouble'
import { addNames, t, useLang } from '../words'
import { loadLayout, pageForKey } from '../../mushaf/data'
import { versesOf } from '../Verses'
import { fmt, PauseIcon, PlayIcon } from './common'
import '../khutbah.css'

const RING = ['#e0b252', '#46b98a']
const site = (path: string) => KHUTBAH_SITE + encodeURI(decodeURI(path))
/** His portrait as the Haramain pages have it, in the app and sharp: the Presidency's own, all there is for anyone new, is 192 px across. */
const FACES: Record<string, string> = {
  'Abdul Bari Ath-Thubaiti': 'thubaity', 'Usamah Khayyat': 'khayyat-usama', 'Saleh bin Humaid': 'binhumaid', 'Ali Al-Hudhaify': 'hudhaify', 'Ahmad Al-Hudhaify': 'hudhaify-ahmad',
  'Abdullah Al-Juhany': 'juhany', 'Khalid Al-Muhanna': 'muhanna', 'Abdul Rahman As-Sudais': 'sudais', 'Abdullah Al-Buayjan': 'buayjan', 'Faisal Ghazzawi': 'ghazzawi', 'Salah Al-Budair': 'budair',
  'Yasser Al-Dosari': 'dosari', 'Abdul Muhsin Al-Qasim': 'qasim', 'Bandar Baleelah': 'baleelah', 'Hussain Al Ash-Sheikh': 'alalsheikh', 'Maher Al-Muaiqly': 'muaiqly', 'Saleh Al-Maghamsi': 'maghamsi',
  'Muhammad Burhaji': 'barhaji', 'Al-Waleed Ash-Shamsan': 'shamsaan', 'Badr At-Turki': 'turki', 'Abdullah Al-Qarafi': 'quraafi',
}
export const faceOf = (s: { e: string; p?: string }, big = false) => (FACES[s.e] ? imamPhoto(FACES[s.e], big) : site(s.p!))
const ring = (k: Khutbah) => ({ '--ring': RING[k.place] }) as CSSProperties
/** Fifteen seconds back, or on: an arrow round the number. */
const Skip = ({ back }: { back?: boolean }) => (
  <svg width="38" height="38" viewBox="0 0 38 38" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g transform={back ? undefined : 'matrix(-1 0 0 1 38 0)'}>
      <path d="M12.500 8.200A13 13 0 1 1 6.700 15" />
      <path d="M17.500 3.700 12.300 8.300l5 4.600" />
    </g>
    <text x="19" y="24.300" textAnchor="middle" fontSize="11.500" fontWeight="700" fill="currentColor" stroke="none">
      {'15'}
    </text>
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
const fresh = () => ({ kind: -1, sheikh: -1, topic: -1, top: 0, query: '', open: false })
const lists = { khutbahs: fresh(), duas: fresh() }
const STEP = 76
/** The tab of khutbahs with an Urdu interpreter. */
const URDU = 8

export function KhutbahList({ duas = false }: { duas?: boolean }) {
  const was = lists[duas ? 'duas' : 'khutbahs']
  const { all, failed, get } = useKhutbahs()
  const mine = useMemo(() => (all?.items ?? []).filter((k) => isDua(k) === duas), [all, duas])
  const lang = useLang()
  const hasUrdu = useMemo(() => !!all && mine.some((k) => tonguesOf(all, k).includes('ur')), [all, mine])
  const [pick, setPick] = useState({ kind: was.kind, sheikh: was.sheikh, topic: was.topic })
  const [query, setQuery] = useState(was.query)
  const [open, setOpen] = useState(was.open)
  const [more, setMore] = useState(40)
  const search = useMemo(() => all && searcher(all), [all])
  const list = useMemo(
    () => mine.filter((k) => (pick.kind === -1 || (pick.kind === 9 ? !!k.en : pick.kind === URDU ? tonguesOf(all!, k).includes('ur') : k.kind === pick.kind)) && (pick.sheikh < 0 || k.who.includes(pick.sheikh)) && (pick.topic < 0 || k.about.includes(pick.topic))),
    [all, mine, pick],
  )
  const found = useMemo(() => (search && query.trim() ? list.filter(search(query)) : []), [search, list, query])
  const count = useMemo(() => {
    const n = { who: new Map<number, number>(), about: new Map<number, number>() }
    for (const k of mine) for (const f of ['who', 'about'] as const) for (const i of k[f]) n[f].set(i, (n[f].get(i) ?? 0) + 1)
    return n
  }, [mine])
  useEffect(() => void Object.assign(was, pick, { query, open }), [was, pick, query, open])
  const choose = (p: Partial<typeof pick>) => {
    was.top = 0
    setPick((x) => ({ ...x, ...p }))
  }
  const from = (p: Partial<typeof pick>) => {
    choose(p)
    setQuery('')
    setOpen(false)
  }
  const chosen = all && (pick.sheikh >= 0 ? all.sheikhs[pick.sheikh] : pick.topic >= 0 ? all.topics[pick.topic] : null)
  return (
    <div className="kh">
      <header className="kh-top">
        <a className="kh-ico press" href="#/2" aria-label={t('Back')} onClick={goBack}>
          <Arrow />
        </a>
        <form role="search" onSubmit={(e) => (e.preventDefault(), (document.activeElement as HTMLElement | null)?.blur())}>
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            placeholder={t(duas ? 'Sheikh or year' : 'Khutbah, sheikh or topic')}
            aria-label={t(duas ? 'Search the duas' : 'Search the khutbahs')}
            onFocus={() => setOpen(true)}
            onChange={(e) => (setQuery(e.target.value), setMore(40))}
          />
        </form>
        {open && (
          <button className="kh-done press" onClick={() => (setOpen(false), setQuery(''))}>
            Done
          </button>
        )}
      </header>
      <nav className="kh-names" aria-label={t('Khutbahs or duas')}>
        {([[false, 'Khutbahs'], [true, 'Witr duas']] as const).map(([d, name]) => (
          <a key={name} href={d ? '#/2/duas' : '#/2/khutbah'} aria-current={d === duas ? 'page' : undefined} onClick={(e) => (e.preventDefault(), replaceHash(e.currentTarget.href))}>
            {name}
          </a>
        ))}
      </nav>
      <nav className="kh-kinds" aria-label={t('Kind')}>
        {([[-1, 'All'], [9, 'Word by word'], ...(hasUrdu ? [[URDU, 'In Urdu']] : []), ...(duas ? [4, 5] : [0, 1, 2, 3]).map((i) => [i, KINDS[i]])] as [number, string][]).map(([i, x]) => (
          <button key={i} aria-pressed={pick.kind === i} onClick={() => choose({ kind: i })}>
            {x}
          </button>
        ))}
      </nav>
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
                <a key={k.id} className="kh-hit press" href={`#/2/khutbah/${k.id}`} style={ring(k)}>
                  <Face k={k} all={all} />
                  <span>
                    <b dir="rtl" lang="ar">
                      {k.title}
                    </b>
                    <Line k={k} all={all} arabic={lang === 'ar' || lang === 'ur'} />
                  </span>
                </a>
              ))}
              {found.length > more && (
                <button className="kh-more press" onClick={() => setMore((x) => x + 40)}>
                  Show more
                </button>
              )}
            </>
          ) : (
            <>
              <h2>Sheikhs</h2>
              <div className="kh-faces">
                {all.sheikhs
                  .map((s, i) => ({ s, i, n: count.who.get(i) ?? 0 }))
                  .filter((x) => x.n)
                  .sort((a, b) => b.n - a.n)
                  .map(({ s, i, n }) => (
                    <button key={i} className="press" onClick={() => from({ sheikh: i, topic: -1 })}>
                      <img src={faceOf(s)} alt="" />
                      <b>{s.e}</b>
                      <small>{n}</small>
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
                    <button key={i} className="press" onClick={() => from({ topic: i, sheikh: -1 })}>
                      <span>{s.e}</span> <small>{n}</small>
                    </button>
                  ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {chosen && (
            <button className="kh-chosen press" aria-label={t('Show all')} onClick={() => choose({ sheikh: -1, topic: -1 })}>
              <span>{chosen.e}</span> <small>{list.length}</small> <i aria-hidden="true">×</i>
            </button>
          )}
          {list.length ? <Drum key={Object.values(pick).join()} was={was} list={list} all={all} arabic={lang === 'ar' || lang === 'ur'} /> : <Failed>There is nothing of this kind here.</Failed>}
        </>
      )}
    </div>
  )
}

const Face = ({ k, all, big }: { k: Khutbah; all: Khutbahs; big?: boolean }) => <span className="kh-frame">{k.who.length > 0 && <img src={faceOf(all.sheikhs[k.who[0]], big)} alt="" />}</span>
/** `brief`: at the head of the player, where the ring says the mosque and the bar the minutes. */
/** Urdu menus have the figures of English. */
const digitsHere = (date: string) => (document.documentElement.dataset.v2Lang === 'ur' ? latin(date) : date)
const Line = ({ k, all, arabic, brief }: { k: Khutbah; all: Khutbahs; arabic: boolean; brief?: boolean }) => (
  <small>
    {[...k.who.map((i) => t(all.sheikhs[i].e)), ...(brief ? [] : [t(MOSQUES[k.place])]), digitsHere(dateOf(k.date, arabic)), ...(brief ? [] : [t('{n} min', { n: Math.max(1, Math.round(k.secs / 60)) })])].filter(Boolean).join(' · ')}
  </small>
)

/** Where the scroll comes to rest. All of them, always: with marks that came and went, the browser returned to the last one it had rested on. */
const Marks = memo(function Marks({ n }: { n: number }) {
  return (
    <div style={{ height: (n - 1) * STEP }} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className="kh-snap" style={{ top: i * STEP }} />
      ))}
    </div>
  )
})

/** One khutbah in place, large, and the rest waiting under it; the phone's own scroll moves them. */
function Drum({ was, list, all, arabic }: { was: { top: number }; list: Khutbah[]; all: Khutbahs; arabic: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [f, setF] = useState(() => Math.min(was.top, (list.length - 1) * STEP) / STEP)
  useLayoutEffect(() => {
    const el = box.current!
    el.scrollTop = was.top
    const on = () => {
      was.top = el.scrollTop
      setF(Math.max(0, el.scrollTop / STEP))
    }
    el.addEventListener('scroll', on, { passive: true })
    return () => el.removeEventListener('scroll', on)
  }, [was])
  const at = Math.min(list.length - 1, Math.round(f))
  const off = f - at
  const k = list[at]
  return (
    <div className="kh-drum" ref={box} tabIndex={0} aria-label={t('Newest first')}>
      <div className="kh-stage">
        <a className="kh-now" key={k.id} href={`#/2/khutbah/${k.id}`} style={{ ...ring(k), opacity: 1 - Math.abs(off) * 1.7, transform: `translateY(${-off * STEP}px)` }}>
          <b dir="rtl" lang="ar">
            {k.title}
          </b>
          <span className="kh-info">
            <Face k={k} all={all} />
            <span>
              {k.en && <strong>{k.en}</strong>}
              <Line k={k} all={all} arabic={arabic} />
              <em>
                {k.video && <span>Video</span>} {k.en && <span>Word by word</span>} {tonguesOf(all, k).includes('ur') && <span>In Urdu</span>}
              </em>
            </span>
          </span>
        </a>
        {list.slice(at + 1, at + 9).map((x, i) => {
          const d = at + 1 + i - f
          return (
            <a key={x.id} className={`kh-row${isDua(x) ? ' who' : ''}`} dir="rtl" lang="ar" href={`#/2/khutbah/${x.id}`} style={{ transform: `translateY(${d * STEP}px)`, opacity: Math.min(1, Math.max(0, (d - 0.45) * 2)) * Math.max(0.25, 1 - d * 0.11) }}>
              {/* The duas share two titles between them: what tells them apart is who and when. */}
              {isDua(x) && x.who.length ? [all.sheikhs[x.who[0]].n, digitsHere(x.date)].filter(Boolean).join(' · ') : x.title}
            </a>
          )
        })}
      </div>
      <Marks n={list.length} />
    </div>
  )
}

type Mode = 'words' | 'sentences' | 'arabic'
const MODE = lsKey('khutbah-mode')
const MODES: [Mode, string][] = [
  ['words', 'Word by word'],
  ['sentences', 'Sentences'],
  ['arabic', 'Arabic only'],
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
  const [mode, setMode] = useState(modeNow)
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
      session.metadata = new MediaMetadata({ title: k.title, artist: names, album: t(MOSQUES[k.place]), artwork: k.who.length ? [{ src: new URL(faceOf(all.sheikhs[k.who[0]], true), location.href).href }] : [] })
    return () => {
      loan.current = null
      if (session) session.metadata = had
    }
  }, [k, all, names, play, seek])

  // The words stay under the eye as he speaks.
  useEffect(() => {
    const box = page.current
    const el = root.current?.querySelector(`[data-i="${word}"]`)
    if (!box || !el || !on) return
    const r = el.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    if (r.top < b.top + 40 || r.bottom > b.top + b.height * 0.62) bringTo(box, r.top - b.top - b.height * 0.24)
  }, [word, mode, on, quran])
  const box = useWordBox(root, reader.cursor === 'glass' && word >= 0 ? `[data-i="${word}"] > b` : null, [mode, to, quran, text])

  const moved = () => page.current && movedAt.set(page.current, performance.now())
  const now = word < 0 ? -1 : flat.first.filter((x) => x <= word).length - 1
  const src = tongue ? interpreted(k, tongue) : site(k.video || k.sound)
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
      <h1>{k.en ? <span>{k.en}</span> : <span dir="rtl" lang="ar">{k.title}</span>}</h1>
      <Line k={k} all={all} arabic={lang === 'ar' || lang === 'ur'} brief />
    </div>
  )
  return (
    <div className={`kh kh-play${film ? ' film' : ''}${worded ? '' : ' mute'}`} style={ring(k)} data-light={reader.cursor}>
      {film ? null : <i className="kh-lamp" aria-hidden="true" />}
      <header className="kh-top">
        <a className="kh-ico press" href={isDua(k) ? '#/2/duas' : '#/2/khutbah'} aria-label={t('Back')} onClick={goBack}>
          <Arrow />
        </a>
        {(film || worded) && by}
        {worded && (
          <button className="kh-aa press" aria-label={t('How the words light, and their language')} aria-expanded={sheet} onClick={() => setSheet((x) => !x)}>
            Aa
          </button>
        )}
      </header>
      {sheet && (
        <>
          <button className="kh-shut" aria-label={t('Close')} onClick={() => setSheet(false)} />
          <div className="kh-sheet">
            <div role="group" aria-label={t('How the words light')}>
              <button aria-pressed={reader.cursor === 'glass'} onClick={() => setReader({ cursor: 'glass' })}>
                Glass
              </button>
              <button aria-pressed={reader.cursor === 'glow'} onClick={() => setReader({ cursor: 'glow' })}>
                Glow
              </button>
            </div>
            <div role="group" aria-label={t('Translation')}>
              <button lang="en" aria-pressed={to === 'en'} onClick={() => setReader({ glossLang: 'en' })}>
                {'English'}
              </button>
              <button lang="ur" aria-pressed={to === 'ur'} onClick={() => setReader({ glossLang: 'ur' })}>
                {'اردو'}
              </button>
            </div>
          </div>
        </>
      )}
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
      {worded && (
        <nav className="kh-modes" aria-label={t('How to read it')}>
          {MODES.map(([m, name]) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                localStorage.setItem(MODE, m)
                setMode(m)
              }}
            >
              {name}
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
      {tongues.length > 0 && (
        <nav className="kh-tongues" aria-label={t('Listen in')}>
          {(['', ...tongues] as const).map((l) => (
            <button key={l} lang={l || 'ar'} aria-pressed={tongue === l} onClick={() => speak(l)}>
              {{ '': 'العربية', ur: 'اردو', en: 'English' }[l]}
            </button>
          ))}
        </nav>
      )}
      <footer className="kh-foot">
        <p className="kh-ai" role={bad ? 'alert' : undefined}>
          {bad ? t(trouble('')) : tongue ? t("The Presidency's own interpreter") : worded && mode !== 'arabic' ? t('AI translation, not official') : ''}
        </p>
        <input type="range" min={0} max={Math.max(1, Math.floor(len))} value={sec} aria-label={t('Place in the recording')} aria-valuetext={fmt(sec)} style={{ '--at': `${(sec / Math.max(1, len)) * 100}%` } as CSSProperties} onChange={(e) => seek(Number(e.target.value))} />
        <div className="kh-times" dir="ltr">
          <span>{fmt(sec)}</span>
          <span>{fmt(len)}</span>
        </div>
        <div className="kh-keys" dir="ltr">
          <button className="kh-15 press" aria-label={t('Back 15 seconds')} onClick={() => seek((media.current?.currentTime ?? 0) - 15)}>
            <Skip back />
          </button>
          <button className={`kh-pp press${wait ? ' wait' : ''}`} aria-label={t(on ? 'Pause' : 'Play')} onClick={() => (on ? media.current?.pause() : play())}>
            {on ? <PauseIcon size={34} /> : <PlayIcon size={34} />}
          </button>
          <button className="kh-15 press" aria-label={t('Forward 15 seconds')} onClick={() => seek((media.current?.currentTime ?? 0) + 15)}>
            <Skip />
          </button>
        </div>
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
  if (mode !== 'sentences') return <div className={`kh-p ${state}`}>{p.w.map(say)}</div>
  return (
    <>
      {p.s.map((s, n) => {
        const end = p.s[n + 1]?.[0] ?? p.w.length
        const mine = at >= first + s[0] && at < first + end
        return (
          <section key={n} className={at >= first + end ? 'past' : mine ? 'now' : ''}>
            <div className="kh-p">{p.w.slice(s[0], end).map((w, j) => say(w, s[0] + j))}</div>
            <p className="kh-s" lang={to} dir={to === 'ur' ? 'rtl' : 'ltr'}>
              {s[to === 'ur' ? 2 : 1]}
            </p>
          </section>
        )
      })}
    </>
  )
})
