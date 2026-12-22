import { lastAtOrBefore, seekFor } from '../follow'
import { ReciteModes } from '../ReciteModes'
import { cloneElement, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement } from 'react'
import { lsKey } from '../../storage/ns'
import { tintEdge, useTheme } from '../theme'
import type { Reciter } from '../../catalog/types'
import { ayahsOfSurah, loadLayout, loadSurahTimings, pageForKey, timingGranularity, wordSchedule, type Layout, type Timings } from '../../mushaf/data'
import { ListenPill } from '../ListenPill'
import { ReadingPage } from '../ReadingPage'
import { QfPage } from '../QfPage'
import { PAGES, SCRIPTS, loadQf, qfPageOf, setScript, useScript, type QfPage as QfData } from '../qf'
import { toggleBookmark, useBookmarks } from '../bookmarks'
import { TEST_KEY, readInOrder, recordFinished, recordSlip } from '../practice'
import { GoTo } from './GoTo'
import { useRecitation } from '../useRecitation'
import { awayFrom, vowelSlip, voiceMarks } from '../voiceMarks'
import { goBack } from '../nav'
import { EyeOffIcon, PauseIcon, PlayIcon, SearchIcon, meta, type Player } from './common'
import { PAPERS, PAPER_KEY, VERSE_SIZES, setReader, useReader, type PaperId } from '../readerPrefs'
import { TRANSLATIONS } from '../../mushaf/translations'
import { Verses, versesOf } from '../Verses'
import { TranslationView } from '../TranslationView'
import { meaningOf } from '../offline'
import { juzOfPage } from '../../mushaf/divisions'
import '../reader.css'
import { t, useLang } from '../words'
import { usePlayTime } from '../playTime'
import { wrongSound } from '../sounds'
import { haptic, publishChrome } from '../../native/shell'

export type Mode = 'read' | 'recite' | 'hifz'

const SIZE_KEY = lsKey('v2-quran-size')
const SIZES = [20, 22, 24]
const COLOURS_KEY = lsKey('v2-mistake-colours')
/** Where the reader last recited or practised, for Home's "Continue reciting". */
export const LAST_PRACTICE_KEY = lsKey('v2-last-practice')
/** The last page opened to read, for Home's Continue reading. */
export const LAST_READ_KEY = lsKey('v2-last-read')
/** This session's recitation, page by page: words recited and mistakes, for the counts under the page. In memory only. */
const SESSION = new Map<number, { words: number; mistakes: number }>()
/** Pages finished this session, so a finished page is counted (and buzzes) once. */
const FINISHED = new Set<number>()
/** Ayahs already counted as slipped this session, so one bad recitation counts once, not once per word. */
const SLIPPED = new Set<string>()
/** Pages finished in a row without a mistake, and the best run: kept on this device. */
const STREAK_KEY = lsKey('v2-streak')
type Streak = { now: number; best: number }
const readStreak = (): Streak => {
  try {
    const v = JSON.parse(localStorage.getItem(STREAK_KEY) ?? '') as Streak
    return typeof v.now === 'number' && typeof v.best === 'number' ? v : { now: 0, best: 0 }
  } catch {
    return { now: 0, best: 0 }
  }
}


// Wide enough for two pages side by side: a desktop window, a tablet in landscape, or a foldable opened out
// (its inner screen is near-square, about 670 to 880 px wide), or any device that reports a hinge.
const WIDE = '(min-width: 1100px), (horizontal-viewport-segments: 2), (min-width: 640px) and (min-height: 520px) and (min-aspect-ratio: 4/5)'
const subscribeWide = (f: () => void) => {
  const q = matchMedia(WIDE)
  q.addEventListener('change', f)
  return () => q.removeEventListener('change', f)
}
const isWide = () => typeof matchMedia !== 'undefined' && matchMedia(WIDE).matches

/**
 * The playback position snapped to the last boundary passed (a word or ayah start), checked every frame while
 * playing. Snapping means the page re-renders only when the word changes, not sixty times a second.
 */
function useBoundaryClock(bounds: number[], player: Player): number {
  const [at, setAt] = useState(-1)
  const { playing, clock } = player
  useEffect(() => {
    if (!playing || !bounds.length) return
    let raf = 0
    const tick = () => {
      setAt(lastAtOrBefore(bounds, clock() * 1000))
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(raf)
      setAt(-1)
    }
  }, [playing, bounds, clock])
  const time = usePlayTime()
  // Paused, or before the first frame: the coarse time is exact enough (pause and seek both report it).
  return playing && at >= 0 ? bounds[at] : time.t * 1000
}

/**
 * One printed page, three ways: reading (the bubble follows a word-timed
 * recitation), reciting with the text visible, and hidden for hifz.
 */
export function PageScreen({ mode, page: opened, player, model }: { mode: Mode; page: number; player: Player; model?: Reciter }) {
  // The translation view is one long scroll: the page it has reached is kept here, and put in the address without a
  // screen change, so Back, a refresh and the bookmark all know it. Any real navigation wins over it.
  const [scrolled, setScrolled] = useState<number | null>(null)
  const [jump, setJump] = useState(0)
  useEffect(() => {
    const on = () => {
      setScrolled(null)
      setJump((n) => n + 1)
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const page = scrolled ?? opened
  const [layout, setLayout] = useState<Layout | null>(null)
  const [timings, setTimings] = useState<Timings | null>(null)
  const [size, setSize] = useState(() => Number(localStorage.getItem(SIZE_KEY)) || 20)
  const marked = useBookmarks()
  const [goTo, setGoTo] = useState(false)
  // Never chosen: follow the phone's light or dark setting. Reading, Recite and Hifz all share the one paper.
  // Automatic (never chosen, or chosen as Automatic): cream by day, dark once the phone turns dark at night.
  const [auto, setAuto] = useState(() => (localStorage.getItem(PAPER_KEY) ?? 'auto') === 'auto')
  // The app's theme (theme.ts), which itself follows the phone when set to Auto.
  const phoneDark = useTheme() === 'dark'
  const [chosen, setPaper] = useState<PaperId>(
    () => PAPERS.find((x) => x.id === localStorage.getItem(PAPER_KEY))?.id ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'cream'),
  )
  const paper: PaperId = auto ? (phoneDark ? 'dark' : 'cream') : chosen

  const [panel, setPanel] = useState<'closed' | 'open' | 'closing'>('closed')
  const closePanel = () => setPanel((p) => (p === 'open' ? 'closing' : p))
  const pickSize = (n: number) => {
    localStorage.setItem(SIZE_KEY, String(n))
    setSize(n)
  }
  const [shown, setShown] = useState<Set<string>>(() => new Set())
  const reader = useReader()
  /** Ayahs with their meaning, in the Mushaf only: Recite and Hifz keep the printed page. */
  const tv = mode === 'read' && reader.view === 'translation'
  const meaning = meaningOf(reader.meaning, useLang())
  const pageEl = useRef<HTMLDivElement>(null)
  useEffect(() => {
    void loadLayout().then(setLayout)
  }, [])
  const rid = player.now?.reciter.id
  const playingSurah = player.now?.view.surah ?? null
  useEffect(() => {
    setTimings(null)
    if (rid) void loadSurahTimings(rid, playingSurah).then(setTimings, () => setTimings(null))
  }, [rid, playingSurah])
  useEffect(() => setShown(new Set()), [page, mode])

  const lines = layout?.pages[page - 1] ?? null
  // Reading on a wide screen shows the open mushaf: the odd page on the right, the even page on the left.
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false)
  const spread = wide && mode === 'read' && !tv
  const partner = spread ? (page % 2 ? page + 1 : page - 1) : 0
  useEffect(() => {
    if (mode !== 'read') return
    readInOrder(page)
    if (partner) readInOrder(Math.max(page, partner))
  }, [mode, page, partner])
  const partnerLines = partner >= 1 && partner <= 604 ? (layout?.pages[partner - 1] ?? null) : null

  // The script the Mushaf is read in. The King Fahd faces load online; a page that cannot load shows the app's own.
  const script = useScript()
  const [qfFail, setQfFail] = useState(false)
  useEffect(() => setQfFail(false), [script, page])
  const onQfFail = useCallback(() => setQfFail(true), [])
  useEffect(() => {
    // Back on the internet: the chosen print returns.
    const on = () => setQfFail(false)
    addEventListener('online', on)
    return () => removeEventListener('online', on)
  }, [])
  const qfEd = script !== 'amiri' && !tv && !qfFail ? (script === 'indopak' ? 'indopak' : 'v4') : null
  // IndoPak paginates in 610 pages: it keeps its own page, and the app's page follows the ayah at its top.
  const [ip, setIp] = useState<number | null>(null)
  const ipPin = useRef<{ ip: number; page: number } | null>(null)
  const topAyah = lines?.flatMap((l) => l.w).find((w) => w[1])?.[1]?.split(':').slice(0, 2).join(':') ?? null
  useEffect(() => {
    if (qfEd !== 'indopak' || !topAyah || ipPin.current?.page === page) return
    let live = true
    qfPageOf('indopak', topAyah, Math.round((page * PAGES.indopak) / 604)).then(
      (n) => {
        if (!live) return
        ipPin.current = { ip: n, page }
        setIp(n)
      },
      () => live && setQfFail(true),
    )
    return () => {
      live = false
    }
  }, [qfEd, topAyah, page])
  const basmala = useMemo(() => (layout ? layout.pages[0].flatMap((l) => l.w).filter((w) => w[1]?.startsWith('1:1:')).map((w) => w[0]) : []), [layout])
  // The words on the page shown, line by line: the King Fahd print's own on its page (37 of its pages break differently
  // from our layout), so Recite, Hifz and following expect exactly the words in front of the reader.
  const [qfData, setQfData] = useState<QfData | null>(null)
  const qfN = qfEd === 'indopak' ? ip : qfEd === 'v4' ? page : null
  useEffect(() => {
    if (!qfEd || !qfN) return setQfData(null)
    let live = true
    loadQf(qfEd, qfN).then(
      (p) => live && setQfData(p),
      () => live && setQfFail(true),
    )
    return () => {
      live = false
    }
  }, [qfEd, qfN])
  const keyLines = useMemo(
    () =>
      qfEd && qfData?.ed === qfEd && qfData.n === qfN
        ? qfData.rows.flatMap((r) => (r.kind === 'words' ? [r.words.flatMap((w) => (w.k ? [w.k] : []))] : []))
        : (lines?.map((l) => l.w.map((w) => w[1]).filter((k): k is string => !!k)) ?? null),
    [qfEd, qfData, qfN, lines],
  )
  const keys = useMemo(() => keyLines?.flat() ?? [], [keyLines])
  const pageOf = useCallback((k: string) => pageForKey(k).then((p) => (qfEd === 'v4' && p ? qfPageOf('v4', k, p) : p)), [qfEd])
  const firstSurah = keys.length ? Number(keys[0].split(':')[0]) : null
  const lastSurah = keys.length ? Number(keys[keys.length - 1].split(':')[0]) : null

  // Following: only a word-timed recitation moves the bubble, and only within the surah it times.
  const surah = player.now?.view.surah ?? null
  const follows = mode === 'read' && !!rid && !!timings && timingGranularity(rid, surah) === 'word'
  const schedule = useMemo(() => (follows ? wordSchedule(timings, surah) : []), [follows, timings, surah])
  const playT = usePlayTime()
  const ms = playT.t * 1000
  // When words and ayahs change, read off the audio every frame (as lyric and Quran players do) rather than the
  // ~4 Hz timeupdate, which left the bubble up to a quarter second behind before it even began to glide.
  const ayahStarts = useMemo(() => {
    if (mode !== 'read' || !rid || !timings || !surah || timingGranularity(rid, surah) !== 'ayah') return []
    return (timings.surahs[String(surah)] ?? []).map(([a, starts]) => ({ at: starts[0], a })).sort((x, y) => x.at - y.at)
  }, [mode, rid, timings, surah])
  const bounds = useMemo(() => [...schedule.map((x) => x.at), ...ayahStarts.map((x) => x.at)].sort((a, b) => a - b), [schedule, ayahStarts])
  const fine = useBoundaryClock(bounds, player)
  let current: string | null = null
  const scheduleAt = useMemo(() => schedule.map((x) => x.at), [schedule])
  if (schedule.length && (player.playing || fine > 0)) {
    const at = lastAtOrBefore(scheduleAt, fine)
    current = at >= 0 ? schedule[at].key : null
  }
  // A tap on a word while its recitation is followed: play from that word. The bubble jumps there rather than
  // gliding from the word it was on (`leap`), and the seek lands just past the word's start (follow.ts).
  const [leap, setLeap] = useState(0)
  const startOf = useMemo(() => new Map(schedule.map((x) => [x.key, x.at])), [schedule])
  // A recitation timed per ayah (the most there is for most reciters, and all the Taraweeh we align): the ayah
  // being recited is coloured instead of a word being boxed.
  let ayahNow: string | null = null
  let ayahIdx = -1
  if (ayahStarts.length && (player.playing || fine > 0)) {
    for (let i = 0; i < ayahStarts.length && ayahStarts[i].at <= fine; i++) ayahIdx = i
    if (ayahIdx >= 0) ayahNow = `${surah}:${ayahStarts[ayahIdx].a}`
  }
  // Repeat an ayah: back to its start each time the next one begins, so many times, then on as normal.
  const [repeat, setRepeat] = useState<{ ayah: string; from: number; to: number; left: number; stop?: boolean } | null>(null)
  useEffect(() => {
    if (!repeat || ms < repeat.to || surah !== Number(repeat.ayah.split(':')[0])) return
    if (repeat.left > 1) {
      player.seek(repeat.from / 1000)
      setRepeat({ ...repeat, left: repeat.left - 1 })
    } else {
      if (repeat.stop && player.playing) player.toggle()
      setRepeat(null)
    }
  }, [ms, repeat, player, surah])
  // Mistake replay: the ayah slipped on, in the playing reciter's voice where it is timed, else Budair's.
  const hear = async (ref: string) => {
    const [s, a] = ref.split(':').map(Number)
    const own = player.now && (await loadSurahTimings(player.now.reciter.id, s).catch(() => null))?.surahs[String(s)]
    const r = own ? player.now!.reciter : model
    if (!r) return
    const verses = (await loadSurahTimings(r.id, s).catch(() => null))?.surahs[String(s)]
    const i = verses?.findIndex(([n]) => n === a) ?? -1
    if (!verses || i < 0) return
    const from = verses[i][1][0]
    const to = verses[i + 1]?.[1][0] ?? Infinity
    await player.play(r, s, from / 1000)
    setRepeat({ ayah: ref, from, to, left: 1, stop: true })
  }
  // Reciting and hifz: the voice moves the bubble, inside the passage declared from this page.
  const voice = useRecitation(mode !== 'read')
  // A page can hold several surahs (604 holds three). One is followed at a time: the first, the next once the
  // last word of one is heard, or the one whose word the reader taps in Recite.
  const pageSurahs = useMemo(() => [...new Set(keys.map((k) => Number(k.split(':')[0])))], [keys])
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => setPicked(null), [page, mode])
  const passageOf = useCallback(
    (s: number) => {
      const first = keys.find((k) => k.startsWith(`${s}:`))
      return { surah: s, fromAyah: first ? Number(first.split(':')[1]) : 1, toAyah: meta(s).ayahs }
    },
    [keys],
  )
  const followed = picked !== null && pageSurahs.includes(picked) ? picked : pageSurahs[0]
  const passage = useMemo(() => (followed === undefined ? null : passageOf(followed)), [followed, passageOf])
  const follow = useCallback(
    (s: number) => {
      setPicked(s)
      voice.retarget(passageOf(s))
    },
    [voice.retarget, passageOf],
  )
  const listening = voice.phase === 'listening'
  useEffect(() => {
    if (!listening || !passage) return
    const next = pageSurahs[pageSurahs.indexOf(passage.surah) + 1]
    const last = [...keys].reverse().find((k) => k.startsWith(`${passage.surah}:`))
    if (next !== undefined && last && voice.heard.has(last)) follow(next)
  }, [listening, passage, pageSurahs, keys, voice.heard, follow])
  const voiceKey = listening && voice.pos && voice.pos.state !== 'lost' ? voice.pos.key : null
  const away = listening ? awayFrom(passage, voice.pos) : null
  if (mode !== 'read') current = voiceKey
  const isAway = !!away
  // The highlighter: mistake colours on the page, on by default. Off, they are still counted and still tappable nowhere.
  const [colours, setColours] = useState(() => localStorage.getItem(COLOURS_KEY) !== '0')
  // Mistakes the reader has undone on this page (tapped, read, and cleared).
  const [undone, setUndone] = useState<Set<string>>(() => new Set())
  const [why, setWhy] = useState<string | null>(null)
  /** The word asked about is low on the page: its card opens at the top, and the other way round. */
  const [high, setHigh] = useState(false)
  // Hifz: holding the eye button shows the page for as long as it is held.
  const [peek, setPeek] = useState(false)
  // Reading: a long press on a word opens its ayah, to copy or share.
  const [ayah, setAyah] = useState<{ s: number; a: number } | null>(null)
  const [copied, setCopied] = useState(false)
  const holdTimer = useRef(0)
  useEffect(() => {
    if (mode !== 'read') localStorage.setItem(LAST_PRACTICE_KEY, JSON.stringify({ mode, page }))
    else localStorage.setItem(LAST_READ_KEY, String(page))
  }, [mode, page])
  // The card leaves the way it came: the last one stays a moment, frozen, while it slides down.
  const lastCard = useRef<ReactElement | null>(null)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    if (why || !lastCard.current) return setLeaving(false)
    setLeaving(true)
    const t = setTimeout(() => {
      lastCard.current = null
      setLeaving(false)
    }, 200)
    return () => clearTimeout(t)
  }, [why])
  useEffect(() => {
    setUndone(new Set())
    setWhy(null)
  }, [page])
  const marks = useMemo(() => {
    // Mistakes stay after the microphone stops, so the reading can be gone over; the live cues do not.
    if (mode === 'read') return {}
    const m = voiceMarks(mode, voice.mistakes, listening ? voice.pos : null, voice.heard, keys, isAway)
    for (const k of undone) if (m[k] === 'mistake' || m[k] === 'harakat') delete m[k]
    return m
  }, [mode, voice.mistakes, voice.pos, voice.heard, listening, keys, isAway, undone])
  // Where this page's reading began: the first word heard here, or the playing surah's first word on the page.
  const trail =
    !current || mode === 'hifz'
      ? null
      : mode === 'recite'
        ? (keys.find((k) => voice.heard.has(k)) ?? current)
        : (keys.find((k) => k.startsWith(`${current.split(':')[0]}:`)) ?? current)
  // Hifz: what was recited shows, a slip shows in red, and starting partway down the page shows everything above the start.
  const shownAll = useMemo(() => {
    if (mode !== 'hifz') return null
    const start = keys.findIndex((k) => voice.heard.has(k))
    // Every marked word shows, so a skipped word or ayah is filled in, in red, rather than left blank.
    const slips = Object.keys(marks).filter((k) => marks[k] === 'mistake' || marks[k] === 'harakat')
    return new Set([...shown, ...voice.heard, ...slips, ...(start > 0 ? keys.slice(0, start) : [])])
  }, [mode, shown, voice.heard, marks, keys])
  const route = mode === 'read' ? 'mushaf' : mode
  /** The page number printed on the page in front of the reader: IndoPak counts its own 610. */
  const shownPage = qfEd === 'indopak' && ip ? ip : page
  // IndoPak keeps its own page; the app's page (the URL) follows the ayah at its top.
  const goIp = (n: number, replace = false) => {
    setIp(n)
    void loadQf('indopak', n)
      .then((p) => pageForKey(`${p.first}:1`))
      .then((p) => {
        ipPin.current = { ip: n, page: p }
        const href = `#/2/${route}/${p}`
        if (p && p !== page) replace ? location.replace(href) : (location.hash = href)
      }, onQfFail)
  }
  const reach = (p: number) => {
    setScrolled(p)
    history.replaceState(history.state, '', `#/2/mushaf/${p}`)
  }
  const onScrolled = (p: number) => {
    reach(p)
    if (followKey && player.playing) setDetached(true)
  }
  const onMenu = useCallback((s: number, a: number, low: boolean) => {
    setCopied(false)
    setHigh(low)
    setAyah({ s, a })
  }, [])
  const surahHead = useCallback((n: number) => `Surah ${meta(n).nameEn}`, [])
  // Turn to the page holding a word the voice or the recitation has moved on to, in whichever print is shown.
  const turnTo = (k: string) =>
    tv
      ? pageForKey(k).then((p) => p && p !== page && reach(p))
      : qfEd === 'indopak'
      ? qfPageOf('indopak', k, ip ?? Math.round((page * PAGES.indopak) / 604)).then((n) => n !== ip && goIp(n, true), onQfFail)
      : pageOf(k).then((p) => {
          if (p && p !== page) location.replace(`#/2/${route}/${p}`)
        })
  // The voice reads on past this page: turn to where it is.
  useEffect(() => {
    if (!voiceKey || keys.includes(voiceKey)) return
    void turnTo(voiceKey)
  }, [voiceKey, keys])

  // Turn the page when the recitation moves past it.
  const turning = useRef('')
  const followKey = current ?? (ayahNow ? `${ayahNow}:1` : null)
  // Turning a page by hand while following lets the reader browse: the recitation stops pulling them back
  // until they tap "Back to …" or return to its page themselves.
  const [detached, setDetached] = useState(false)
  useEffect(() => {
    if (detached && followKey && keys.includes(followKey)) setDetached(false)
  }, [detached, followKey, keys])
  useEffect(() => {
    if (!followKey || !player.playing || detached || keys.includes(followKey) || turning.current === followKey) return
    turning.current = followKey
    void turnTo(followKey)
  }, [followKey, keys, player.playing, detached])

  // Page turning: swipe as in a printed mushaf (the next page lies to the left), or arrow keys.
  const turn = (d: number) => {
    if (qfEd === 'indopak' && ip) {
      const n = Math.min(PAGES.indopak, Math.max(1, ip + d))
      if (n !== ip) goIp(n)
      if (mode === 'read' && followKey && player.playing) setDetached(true)
      return
    }
    // A spread turns a whole opening: from the right-hand (odd) page of this one to that of the next.
    const from = spread && page % 2 === 0 ? page - 1 : page
    const p = Math.min(604, Math.max(1, from + d * (spread ? 2 : 1)))
    if (p !== page) location.hash = `#/2/${mode === 'read' ? 'mushaf' : mode}/${p}`
    if (mode === 'read' && followKey && player.playing) setDetached(true)
  }
  const swipe = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') turn(1)
      if (e.key === 'ArrowRight') turn(-1)
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  // Hide by line: a swipe down uncovers the next line, as a card slid down a printed page.
  const nextLine = () => {
    const line = keyLines?.find((l) => l.some((k) => !shownAll?.has(k)))
    if (line) setShown((s) => new Set([...s, ...line]))
  }
  const nextWord = () => {
    const k = keys.find((x) => !shownAll?.has(x))
    if (k) setShown(new Set(shown).add(k))
  }

  const name = firstSurah ? meta(lastSurah ?? firstSurah).nameEn : ''
  const warning =
    voice.error ||
    (away && `You are reciting ${meta(away.s).nameEn} ${away.s}:${away.a}, not this page. Go back to the marked word, or turn to that page.`) ||
    ''
  const verses = useMemo(() => {
    if (reader.view !== 'verses' || !layout) return null
    // The words of the page shown, from our layout: the King Fahd and IndoPak prints break some pages a line or more away.
    const want = new Set(keys)
    return versesOf(layout.pages.slice(Math.max(0, page - 3), page + 2).flat()).map((x) => ({ ...x, w: x.w.filter(([, k]) => want.has(k)) })).filter((x) => x.w.length)
  }, [reader.view, layout, keys, page])
  const dim = PAPERS.find((x) => x.id === paper)!.dim

  // The counts under the page: this page live, the session's other pages as they were left.
  const slipped = keys.filter((k) => marks[k] === 'mistake' || marks[k] === 'harakat')
  const recited = keys.filter((k) => voice.heard.has(k) || marks[k] === 'mistake' || marks[k] === 'harakat').length
  useEffect(() => {
    if (mode === 'read') return
    if (recited) SESSION.set(page, { words: recited, mistakes: slipped.length })
  }, [mode, page, recited, slipped.length])
  const others = [...SESSION].filter(([p]) => p !== page).map(([, v]) => v)
  const pages = others.length + (recited ? 1 : 0)
  const totalMistakes = others.reduce((a, v) => a + v.mistakes, 0) + slipped.length
  const totalWords = others.reduce((a, v) => a + v.words, 0) + recited
  const accuracy = totalWords ? Math.round(100 * (1 - totalMistakes / totalWords)) : 100
  const done = mode !== 'read' && keys.length > 0 && recited === keys.length
  const [streak, setStreak] = useState(readStreak)
  // A page finished: one soft gold light across the lines, at the same moment as the vibration.
  const [glow, setGlow] = useState(0)
  useEffect(() => {
    if (!done || FINISHED.has(page)) return
    FINISHED.add(page)
    recordFinished(page, slipped.length === 0)
    setGlow(Date.now())
    // Apple's success for a clean page, a warning otherwise. The native app plays it on iPhone too.
    haptic(slipped.length ? 'warning' : 'success')
    const s = readStreak()
    const now = slipped.length ? 0 : s.now + 1
    const next = { now, best: Math.max(s.best, now) }
    localStorage.setItem(STREAK_KEY, JSON.stringify(next))
    setStreak(next)
  }, [done, page, slipped.length])
  useEffect(() => {
    for (const k of slipped) {
      const ref = k.split(':').slice(0, 2).join(':')
      if (SLIPPED.has(ref)) continue
      SLIPPED.add(ref)
      recordSlip(ref, page)
    }
  }, [slipped.join(), page])
  // A new slip while reciting is heard and felt as well as seen: a moment later, so one taken back at once stays silent.
  const slipCount = slipped.length
  const sounded = useRef(0)
  useEffect(() => {
    if (!listening || slipCount <= sounded.current) return void (sounded.current = slipCount)
    const t = setTimeout(() => {
      sounded.current = slipCount
      wrongSound()
      haptic('warning')
    }, 250)
    return () => clearTimeout(t)
  }, [listening, slipCount])
  // "Test me" from Home: the text shows down to a random ayah on this page, and the reader carries on from it.
  const [testFrom, setTestFrom] = useState<string | null>(null)
  useEffect(() => {
    if (mode !== 'hifz' || !keys.length || localStorage.getItem(TEST_KEY) !== String(page)) return
    localStorage.removeItem(TEST_KEY)
    const ayahs = [...new Set(keys.map((k) => k.split(':').slice(0, 2).join(':')))]
    const pick = ayahs[Math.floor(Math.random() * ayahs.length)]
    const at = keys.findIndex((k) => k.startsWith(`${pick}:`))
    setShown(new Set(keys.slice(0, at)))
    setTestFrom(pick)
  }, [mode, keys, page])
  // When the microphone stops after some recitation: a short summary of the session.
  const [summary, setSummary] = useState(false)
  const lastPhase = useRef(voice.phase)
  // Time spent listening this session: summed over each stretch the microphone was on.
  const listened = useRef({ ms: 0, since: 0 })
  useEffect(() => {
    const l = listened.current
    if (voice.phase === 'listening' && !l.since) l.since = Date.now()
    if (voice.phase !== 'listening' && l.since) {
      l.ms += Date.now() - l.since
      l.since = 0
    }
    if (lastPhase.current === 'listening' && voice.phase === 'ready' && totalWords > 0) setSummary(true)
    lastPhase.current = voice.phase
  }, [voice.phase, totalWords])
  const slipAyahs = (() => {
    const by = new Map<string, number>()
    for (const k of slipped) {
      const ref = k.split(':').slice(0, 2).join(':')
      by.set(ref, (by.get(ref) ?? 0) + 1)
    }
    return [...by].sort((a, b) => b[1] - a[1]).map(([r]) => r)
  })()
  const worst = slipAyahs[0] ?? null
  // "Practise these": in Hifz the text shows down to that ayah and the reader recites on from it; in Recite it is heard.
  const practise = (ref: string) => {
    setSummary(false)
    if (mode !== 'hifz') return void hear(ref)
    const at = keys.findIndex((k) => k.startsWith(`${ref}:`))
    if (at < 0) return
    setShown(new Set(keys.slice(0, at)))
    setTestFrom(ref)
  }
  const startOver = () => {
    setShown(new Set())
    setUndone(new Set())
    setWhy(null)
    voice.resetHeard()
    SESSION.delete(page)
    FINISHED.delete(page)
    setTestFrom(null)
    setSummary(false)
    listened.current = { ms: 0, since: 0 }
  }

  // What went wrong with a marked word: the engine's own finding, or what the page worked out from what it heard.
  const whyOf = (k: string) => {
    const all = Object.values(voice.mistakes)
    const e = all.find((x) => x.key === k)
    if (e?.kind === 'harakat') return { kind: e.kind, heard: '', vowel: vowelSlip(e.expected, e.observed) }
    if (e) return { kind: e.kind, heard: e.observed && /^[\u0600-\u06ff\s]+$/.test(e.observed) ? e.observed : '' }
    const i = keys.indexOf(k)
    if (all.some((x) => x.kind === 'skipped' && keys.indexOf(x.key) >= 0 && keys.indexOf(x.key) < i)) return { kind: 'skipped' as const, heard: '' }
    return { kind: away ? ('away' as const) : ('missed' as const), heard: '' }
  }
  const WHY = {
    wrong: ['Wrong word', 'Wrong words'],
    omitted: ['Missed word', 'Missed words'],
    added: ['Added word', 'Added words'],
    skipped: ['Skipped', 'Skipped'],
    harakat: ['Tashkeel', 'Tashkeel'],
    missed: ['Missed word', 'Missed words'],
    away: ['Left here', 'Left here'],
  } as const
  // The run of marked words a tap belongs to: neighbours in the same ayah with the same mark.
  const runOf = (k: string) => {
    const i = keys.indexOf(k)
    const ayah = k.slice(0, k.lastIndexOf(':') + 1)
    const same = (j: number) => j >= 0 && j < keys.length && keys[j].startsWith(ayah) && marks[keys[j]] === marks[k]
    let a = i
    let b = i
    while (same(a - 1)) a--
    while (same(b + 1)) b++
    return keys.slice(a, b + 1)
  }
  const undo = (run: string[]) => {
    setUndone((u) => new Set([...u, ...run]))
    // In hifz the words stay in view: they were recited, or the reader has now seen them.
    setShown((s) => new Set([...s, ...run]))
    setWhy(null)
  }
  // Hifz used to be always dark; it now takes the reader's paper, and its night styling only on a dark one.
  const night = mode === 'hifz' && dim
  // The strip behind the phone's clock continues the paper.
  const edge = night ? '#101114' : PAPERS.find((x) => x.id === paper)!.bg
  useEffect(() => tintEdge(edge), [edge])
  useEffect(() => () => tintEdge(null), [])
  const bookmarkOn = marked.some((b) => b.page === page)
  // Double-tap a word to see it large: the word's own text from the layout, never retyped.
  const lastTap = useRef<{ k: string; t: number } | null>(null)
  const [zoom, setZoom] = useState<{ text: string; x: number; y: number } | null>(null)
  // Tap the page to read with nothing else on screen, as Apple Books does; tap again for the bars.
  const [bare, setBare] = useState(false)
  const bareTimer = useRef(0)
  // A tap that only closes a card or panel should not also hide the bars.
  const wasBusy = useRef(false)
  useEffect(() => setBare(false), [mode])
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('is-bare', bare)
    publishChrome(bare)
    if (!bare) return
    // Keyboard and switch users get the bars back from any key.
    const back = () => setBare(false)
    addEventListener('keydown', back)
    return () => {
      removeEventListener('keydown', back)
      root.classList.remove('is-bare')
    }
  }, [bare])
  useEffect(() => () => clearTimeout(bareTimer.current), [])
  // Stable props, so the memoised page re-renders only when what it shows changes.
  const pageMarks = useMemo(() => (colours ? marks : Object.fromEntries(Object.entries(marks).filter(([, v]) => v !== 'mistake' && v !== 'harakat'))), [colours, marks])
  const onWord = useCallback(
    (k: string) => {
      if (marks[k] === 'mistake' || marks[k] === 'harakat') {
        const el = pageEl.current?.querySelector(`[data-k="${k}"]`)
        setHigh(!!el && el.getBoundingClientRect().top > innerHeight * 0.5)
        setWhy(k)
      }
      else if (mode === 'recite') {
        const s = Number(k.split(':')[0])
        if (s !== passage?.surah && pageSurahs.includes(s)) follow(s)
      }
    },
    [marks, mode, passage, pageSurahs, follow],
  )
  useEffect(() => setZoom(null), [page, mode])

  return (
    <div className={`pg rd pg-mode-${mode}${night ? ' pg-night' : ''}${dim ? ' pg-dim' : ''}${reader.focus ? ' rd-focus' : ''}`} data-paper={paper}>
      <header className="rd-top">
        <a className="rd-ico press" href={mode === 'read' ? '#/2' : `#/2/mushaf/${page}`} onClick={goBack} aria-label="Back">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 5.5 8 12l6.5 6.5" />
          </svg>
        </a>
        {mode !== 'read' ? (
          <ReciteModes mode={mode} page={page} />
        ) : detached && followKey && player.now && !keys.includes(followKey) ? (
          <button
            className="rd-title back press"
            onClick={() => {
              setDetached(false)
              turning.current = ''
            }}
          >
            <b>{t('Back to {name}', { name: player.now.reciter.nameEn })}</b>
            <span>{t('Page {n}', { n: shownPage })}</span>
          </button>
        ) : (
          <button className="rd-title press" onClick={() => setGoTo(true)} aria-label={`${name}, page ${page}. Go to another surah, juz, page or bookmark`}>
            <b>{name}</b>
            <span>
              {(follows || ayahNow) && <i className="pg-live" />}
              {partnerLines ? `Pages ${Math.min(page, partner)}–${Math.max(page, partner)}` : tv ? `${t('Page {n}', { n: page })} · ${t('Juz {n}', { n: juzOfPage(page) })}` : t('Page {n}', { n: shownPage })}
              {(follows || ayahNow) && !tv ? ` · ${player.now!.reciter.nameEn}` : ''}
            </span>
          </button>
        )}
        <div className="rd-acts">
          {/* Only for a recitation this page can follow (word or ayah timings for this surah): elsewhere it would play unseen. */}
          {mode === 'read' && player.now && (schedule.length > 0 || ayahStarts.length > 0) ? (
            <button className="rd-ico press" onClick={player.toggle} aria-label={player.playing ? 'Pause recitation' : 'Play recitation'}>
              {player.playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
            </button>
          ) : (
            mode === 'read' && (
              <a className="rd-ico press" href="#/2/search" aria-label="Search">
                <SearchIcon />
              </a>
            )
          )}
          {mode === 'read' && (
            <button className={`rd-ico rd-tv press${tv ? ' on' : ''}`} aria-label={t('Translation under each ayah')} aria-pressed={tv} onClick={() => setReader({ view: tv ? 'page' : 'translation' })}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M8 5.5h12M4 10h16" />
                <path d="M4 15h9M4 19h6" opacity="0.6" />
              </svg>
            </button>
          )}
          <button className="rd-ico press" aria-label="Display: view, text size and page colour" aria-expanded={panel === 'open'} onClick={() => setPanel((p) => (p === 'open' ? 'closing' : 'open'))}>
            Aa
          </button>
          {mode === 'read' && (
            <button className="rd-ico press" aria-label={bookmarkOn ? 'Remove bookmark' : 'Bookmark this page'} aria-pressed={bookmarkOn} onClick={() => toggleBookmark(page)}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill={bookmarkOn ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M6.5 4h11v16l-5.5-4-5.5 4z" />
              </svg>
            </button>
          )}
        </div>
      </header>
      {mode === 'read' && (
        <div className="pg-edges" aria-hidden="true">
          {/* The book's thickness: pages already read gather on the right, as in a mushaf opened from the right. */}
          <i style={{ width: Math.max(1, Math.round((page / 604) * 7)) }} />
          <i style={{ width: Math.max(1, Math.round(((604 - page) / 604) * 7)) }} />
        </div>
      )}
      {mode === 'read' && bookmarkOn && <span key={page} className="pg-ribbon" aria-hidden="true" />}
      {glow > 0 && <i key={glow} className="pg-glow" aria-hidden="true" onAnimationEnd={() => setGlow(0)} />}
      {zoom && (
        <button className="pg-zoom pglass" style={{ left: zoom.x, top: zoom.y }} onClick={() => setZoom(null)} aria-label="Close">
          <span dir="rtl">{zoom.text}</span>
        </button>
      )}
      <div
        ref={pageEl}
        className={`rd-page pg-page${partnerLines && !verses ? ' pg-spread' : ''}`}
        dir={partnerLines && !verses ? 'rtl' : undefined}
        style={partnerLines && !verses ? { flexDirection: page % 2 ? 'row' : 'row-reverse' } : undefined}
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY }
          wasBusy.current = panel === 'open' || !!why || !!ayah || !!zoom
          closePanel()
          setWhy(null)
          setAyah(null)
          const k = mode === 'read' ? (e.target as Element).closest('[data-k]')?.getAttribute('data-k') : null
          if (k) {
            holdTimer.current = window.setTimeout(() => {
              const [s, a] = k.split(':').map(Number)
              swipe.current = null
              setCopied(false)
              setHigh(e.clientY > innerHeight * 0.5)
              setAyah({ s, a })
              haptic('medium')
            }, 480)
          }
        }}
        onPointerMove={(e) => {
          const s = swipe.current
          if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) clearTimeout(holdTimer.current)
        }}
        onPointerCancel={() => clearTimeout(holdTimer.current)}
        onPointerUp={(e) => {
          clearTimeout(holdTimer.current)
          const s = swipe.current
          swipe.current = null
          if (!s) return
          const dx = e.clientX - s.x
          const dy = e.clientY - s.y
          if (!tv && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx > 0 ? 1 : -1)
          // Only at the top of the page, so a drag that scrolls up never uncovers a line.
          else if (mode === 'hifz' && dy > 60 && dy > Math.abs(dx) * 1.5 && (pageEl.current?.scrollTop ?? 0) < 4) nextLine()
          else if (mode === 'read') {
            const el = (e.target as Element).closest<HTMLElement>('[data-k]')
            const k = el?.dataset.k
            const t = performance.now()
            if (el && k && lastTap.current?.k === k && t - lastTap.current.t < 320) {
              clearTimeout(bareTimer.current)
              const r = el.getBoundingClientRect()
              setZoom({ text: (el.dataset.t || el.textContent || '').replaceAll('\u200c', ''), x: Math.min(Math.max(r.left + r.width / 2, 110), innerWidth - 110), y: Math.max(r.top - 12, 140) })
              lastTap.current = null
            } else if (k && !wasBusy.current && startOf.has(k)) {
              lastTap.current = { k, t }
              setZoom(null)
              clearTimeout(bareTimer.current)
              player.seek(seekFor(startOf.get(k)!))
              setLeap((n) => n + 1)
              if (!player.playing) player.toggle()
            } else {
              lastTap.current = k ? { k, t } : null
              setZoom(null)
              if (!wasBusy.current) {
                // On a word, wait out the double-tap that would zoom it; on bare paper, answer at once.
                clearTimeout(bareTimer.current)
                if (k) bareTimer.current = window.setTimeout(() => setBare((b) => !b), 320)
                else setBare((b) => !b)
              }
            }
          }
          // A tap on a marked word opens what went wrong, and does not reveal the next word.
          else if (mode === 'hifz' && !(e.target as Element).closest('.rp-mistake, .rp-harakat')) nextWord()
        }}
      >
        {!lines && (
          <div className="pg-skel" aria-label="Loading the page" role="status">
            {Array.from({ length: 15 }, (_, i) => (
              <i key={i} style={{ animationDelay: `${i * 40}ms` }} />
            ))}
          </div>
        )}
        {tv && layout && (
          <TranslationView layout={layout} page={page} jump={jump} size={reader.verseSize} meaning={meaning} current={current} ayahNow={ayahNow} onPage={onScrolled} onMenu={onMenu} heading={surahHead} />
        )}
        {verses && (
          <Verses
            ayahs={verses}
            size={reader.verseSize}
            marks={pageMarks}
            shown={peek ? null : shownAll}
            current={current}
            ayahNow={ayahNow}
            meaning={reader.meaning}
            heading={(n) => `Surah ${meta(n).nameEn}`}
            onWord={mode === 'read' ? undefined : onWord}
          />
        )}
        {!verses && lines && qfEd && (qfEd === 'v4' || ip) && (
          <QfPage
            ed={qfEd}
            n={qfEd === 'indopak' ? (ip ?? 0) : page}
            tajweed={script === 'tajweed'}
            tone={dim ? 'dark' : paper === 'gold' ? 'sepia' : 'light'}
            ink={PAPERS.find((x) => x.id === paper)!.ink}
            bg={PAPERS.find((x) => x.id === paper)!.bg}
            current={current}
            ayahNow={ayahNow}
            trail={trail}
            marks={pageMarks}
            shown={peek ? null : shownAll}
            onWord={mode === 'read' ? undefined : onWord}
            onFail={onQfFail}
          />
        )}
        {!verses && lines && qfEd === 'v4' && partnerLines && partner >= 1 && partner <= 604 && (
          <QfPage
            ed="v4"
            n={partner}
            tajweed={script === 'tajweed'}
            tone={dim ? 'dark' : paper === 'gold' ? 'sepia' : 'light'}
            ink={PAPERS.find((x) => x.id === paper)!.ink}
            bg={PAPERS.find((x) => x.id === paper)!.bg}
            current={current}
            ayahNow={ayahNow}
            onFail={onQfFail}
          />
        )}
        {!verses && !tv && lines && !qfEd && (
          <ReadingPage
            key={`${page}-${size}`}
            page={lines}
            basmala={basmala}
            ayahNow={ayahNow}
            current={current}
            marks={pageMarks}
            shown={peek ? null : shownAll}
            night={night}
            base={size}
            // The short glide everywhere: the reader asked for the bubble to land as the word is heard.
            quick
            leap={leap}
            trail={trail}
            onWord={mode === 'read' ? undefined : onWord}
          />
        )}
        {!verses && lines && partnerLines && !qfEd && (
          <ReadingPage
            key={`${partner}-${size}`}
            page={partnerLines}
            basmala={basmala}
            ayahNow={ayahNow}
            current={current}
            shown={null}
            night={night}
            base={size}
            quick
            // The trail belongs to the page it began on; the partner page only shows the word being read, if it is there.
            trail={current && partnerLines.some((l) => l.w.some((w) => w[1] === current)) ? (partnerLines.flatMap((l) => l.w).find((w) => w[1]?.startsWith(`${current.split(':')[0]}:`))?.[1] ?? current) : null}
          />
        )}
      </div>

      {why
        ? (lastCard.current = (() => {
          const w = whyOf(why)
          const run = runOf(why)
          const title = WHY[w.kind][run.length > 1 ? 1 : 0]
          const [sa, aa] = why.split(':')
          // The ayah around the mistake, a few words either side, as the reader recited it.
          const ayah = keys.filter((k) => k.startsWith(`${sa}:${aa}:`))
          const from = Math.max(0, ayah.indexOf(run[0]) - 3)
          const to = Math.min(ayah.length, ayah.indexOf(run[run.length - 1]) + 4)
          // From our layout, never the King Fahd data: this page and its neighbours, as the 1441 print moves some ayahs a page.
          const text = new Map((layout?.pages.slice(Math.max(0, page - 2), page + 1) ?? []).flat().flatMap((l) => l.w).filter((x) => x[1]).map((x) => [x[1]!, x[0]] as [string, string]))
          return (
            <div className={`pg-why pglass${high ? ' high' : ''}`} role="dialog" aria-label={`${title}, ${sa}:${aa}`} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
              <div className="pg-why-head">
                <span className="pg-why-ref">
                  {sa}:{aa}
                </span>
                <b>{title}</b>
                <button className="pg-why-btn press" onClick={() => undo(run)} aria-label="Undo mistake" title="Undo mistake" autoFocus>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 14 4 9l5-5" />
                    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                  </svg>
                </button>
                <button className="pg-why-btn press" onClick={() => setWhy(null)} aria-label="Close">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <p className="pg-why-ayah" dir="rtl" lang="ar">
                {from > 0 && '… '}
                {ayah.slice(from, to).map((k) => (
                  <span key={k} className={run.includes(k) ? `pg-why-${marks[k]}` : undefined}>
                    {text.get(k)}{' '}
                  </span>
                ))}
                {to < ayah.length && '…'}
              </p>
              {'vowel' in w && w.vowel && <p className="pg-why-heard">{w.vowel}</p>}
              {w.heard && (
                <p className="pg-why-heard">
                  Heard: <span dir="rtl" lang="ar">{w.heard}</span>
                </p>
              )}
            </div>
          )
        })())
        : leaving && lastCard.current && cloneElement(lastCard.current, { className: `pg-why pglass out${high ? ' high' : ''}`, 'aria-hidden': true })}

      {ayah &&
        (() => {
          const text = ayahsOfSurah(layout, ayah.s).find((x) => x.ayah === ayah.a)?.text ?? ''
          const ref = `${meta(ayah.s).nameEn} ${ayah.s}:${ayah.a}`
          const full = `${text}\n(${ref})`
          return (
            <div className={`pg-why pglass pg-ayah${high ? ' high' : ''}`} role="dialog" aria-label={ref} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
              <div className="pg-why-head">
                <span className="pg-why-ref">
                  {ayah.s}:{ayah.a}
                </span>
                <b>{meta(ayah.s).nameEn}</b>
                <button className="pg-why-btn press" onClick={() => setAyah(null)} aria-label="Close">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <p className="pg-why-ayah pg-ayah-text" dir="rtl" lang="ar">
                {text}
              </p>
              <div className="pg-ayah-actions">
                <button
                  className="press"
                  onClick={() =>
                    void navigator.clipboard?.writeText(full).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    )
                  }
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
                {!(ayahStarts.length > 0 && surah === ayah.s) && !(schedule.length > 0 && surah === ayah.s) && (
                  <button
                    className="press"
                    onClick={() => {
                      void hear(`${ayah.s}:${ayah.a}`)
                      setAyah(null)
                    }}
                  >
                    {t('Hear it')}
                  </button>
                )}
                {ayahStarts.length > 0 && surah === ayah.s && (() => {
                  const i = ayahStarts.findIndex((x) => x.a === ayah.a)
                  if (i < 0) return null
                  const from = ayahStarts[i].at
                  const to = ayahStarts[i + 1]?.at ?? playT.d * 1000
                  return (
                    <>
                      <button
                        className="press"
                        onClick={() => {
                          player.seek(from / 1000)
                          if (!player.playing) player.toggle()
                          setAyah(null)
                        }}
                      >
                        Play from here
                      </button>
                      <button
                        className="press"
                        onClick={() => {
                          player.seek(from / 1000)
                          if (!player.playing) player.toggle()
                          setRepeat({ ayah: `${ayah.s}:${ayah.a}`, from, to, left: 3 })
                          setAyah(null)
                        }}
                      >
                        Repeat ×3
                      </button>
                    </>
                  )
                })()}
                {'share' in navigator && (
                  <button className="press" onClick={() => void navigator.share({ text: full }).catch(() => {})}>
                    Share
                  </button>
                )}
              </div>
            </div>
          )
        })()}

      {goTo && <GoTo page={page} onClose={() => setGoTo(false)} />}

      {panel !== 'closed' && (
        <div
          className={`pg-pop pglass${panel === 'closing' ? ' closing' : ''}`}
          role="dialog"
          aria-label="Page colour and text size"
          onAnimationEnd={() => panel === 'closing' && setPanel('closed')}
        >
          <div className={`rd-two${mode === 'read' ? ' three' : ''}`} role="group" aria-label="View">
            <button aria-pressed={reader.view !== 'verses' && !tv} onClick={() => setReader({ view: 'page' })}>
              {t('Printed page')}
            </button>
            <button aria-pressed={reader.view === 'verses'} onClick={() => setReader({ view: 'verses' })}>
              {t('Large ayahs')}
            </button>
            {mode === 'read' && (
              <button aria-pressed={tv} onClick={() => setReader({ view: 'translation' })}>
                {t('Translation')}
              </button>
            )}
          </div>
          {reader.view !== 'verses' && !tv && (
            <div className="pg-scripts" role="group" aria-label="Script">
              {SCRIPTS.map((x) => (
                <button key={x.id} className="press" aria-pressed={script === x.id} onClick={() => setScript(x.id)}>
                  {x.label}
                </button>
              ))}
              {script !== 'amiri' && <p className="pg-credit">Quran fonts and page data provided by the Quran Foundation. With no internet, the Classic page shows instead.</p>}
            </div>
          )}
          {/* The printed pages (King Fahd, Tajweed, IndoPak) are sized to fill the screen whole, so a size
              control there would do nothing; only Classic reflows. Two testers found the dead buttons. */}
          {reader.view === 'verses' || tv ? (
            <>
              <div className="pg-pop-size">
                <button className="press" style={{ fontSize: 16 }} disabled={reader.verseSize === VERSE_SIZES[0]} onClick={() => setReader({ verseSize: VERSE_SIZES[VERSE_SIZES.indexOf(reader.verseSize) - 1] })} aria-label="Smaller text">
                  A
                </button>
                <span className="pg-pop-dots" aria-label={`Text size ${VERSE_SIZES.indexOf(reader.verseSize) + 1} of ${VERSE_SIZES.length}`}>
                  {VERSE_SIZES.map((n) => (
                    <i key={n} className={n === reader.verseSize ? 'on' : ''} />
                  ))}
                </span>
                <button className="press" style={{ fontSize: 24 }} disabled={reader.verseSize === VERSE_SIZES[VERSE_SIZES.length - 1]} onClick={() => setReader({ verseSize: VERSE_SIZES[VERSE_SIZES.indexOf(reader.verseSize) + 1] })} aria-label="Larger text">
                  A
                </button>
              </div>
              <label className="rd-row">
                {t('Meaning')}
                <select value={tv ? meaning : reader.meaning} onChange={(e) => setReader({ meaning: e.target.value })}>
                  {!tv && <option value="">{t('Off')}</option>}
                  {TRANSLATIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : qfEd ? (
            <p className="pg-credit pg-size-note">
              The printed page always fills the screen.{' '}
              <button className="pg-size-go press" onClick={() => setReader({ view: 'verses' })}>
                For larger text, use Large ayahs
              </button>
            </p>
          ) : (
          <div className="pg-pop-size">
            <button className="press" style={{ fontSize: 16 }} disabled={size === SIZES[0]} onClick={() => pickSize(SIZES[SIZES.indexOf(size) - 1])} aria-label="Smaller text">
              A
            </button>
            <span className="pg-pop-dots" aria-label={`Text size ${SIZES.indexOf(size) + 1} of ${SIZES.length}`}>
              {SIZES.map((n) => (
                <i key={n} className={n === size ? 'on' : ''} />
              ))}
            </span>
            <button className="press" style={{ fontSize: 24 }} disabled={size === SIZES[SIZES.length - 1]} onClick={() => pickSize(SIZES[SIZES.indexOf(size) + 1])} aria-label="Larger text">
              A
            </button>
          </div>
          )}
          <div className="rd-row">
            <span id="rd-focus">{t('Dim all but the line being read')}</span>
            <button className="rd-switch" role="switch" aria-checked={reader.focus} aria-labelledby="rd-focus" onClick={() => setReader({ focus: !reader.focus })} />
          </div>
          {mode !== 'read' && (
            <div className="rd-row">
              <span id="rd-colours">{t('Colour mistakes on the page')}</span>
              <button
                className="rd-switch"
                role="switch"
                aria-checked={colours}
                aria-labelledby="rd-colours"
                onClick={() => {
                  localStorage.setItem(COLOURS_KEY, colours ? '0' : '1')
                  setColours(!colours)
                }}
              />
            </div>
          )}
          <button
            className={`pg-auto press${auto ? ' on' : ''}`}
            aria-pressed={auto}
            onClick={() => {
              localStorage.setItem(PAPER_KEY, auto ? paper : 'auto')
              setAuto(!auto)
            }}
          >
            {t('Automatic: cream by day, dark at night')}
          </button>
          <div className="pg-papers" role="group" aria-label="Page colour">
            {PAPERS.map((x) => (
              <button
                key={x.id}
                className="pg-paper"
                aria-pressed={!auto && paper === x.id}
                onClick={() => {
                  localStorage.setItem(PAPER_KEY, x.id)
                  setPaper(x.id)
                  setAuto(false)
                }}
              >
                <span className="pg-swatch press" style={{ background: x.bg, color: x.ink }} aria-hidden="true">
                  ب
                </span>
                {t(x.label)}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode !== 'read' && (
        <footer className="rd-foot">
          <div className="rd-info">
            {warning ? (
              <p className="warn" role="alert">
                {warning}
              </p>
            ) : voice.phase === 'idle' && voice.stored === false ? (
              <p role="status">{t('Tap the microphone to get voice following, a 48 MB download, once. Your voice stays on this phone.')}</p>
            ) : voice.phase === 'loading' ? (
              <p role="status">{voice.cached || !voice.progress ? t('Getting voice following ready…') : t('Downloading voice following: {n}%', { n: Math.round(voice.progress * 100) })}</p>
            ) : listening && !voice.pos && !testFrom ? (
              <p role="status">{t('Listening. Keep reciting while your place is found.')}</p>
            ) : testFrom && !recited ? (
              <p role="status">{t('Test: the text stops at {ref}. Recite on from there.', { ref: testFrom })}</p>
            ) : done ? (
              <p role="status">
                {slipped.length
                  ? t('Page finished. Tap a red word to see what slipped.')
                  : `${t('Page finished without a mistake.')}${streak.now > 1 ? ` ${streak.now} pages in a row${streak.best > streak.now ? `, best ${streak.best}` : ', your best'}.` : ''}`}
              </p>
            ) : (
              <button className="rd-place press" onClick={() => setGoTo(true)} aria-label={`${name}, page ${shownPage}. Go to another surah, juz, page or bookmark`}>
                {name} <span>· {t('page {n}', { n: shownPage })}</span>
              </button>
            )}
            {(recited > 0 || totalMistakes > 0) && (
              <span className={`rd-count${totalMistakes ? ' has' : ''}`} aria-label={`${totalMistakes} ${totalMistakes === 1 ? 'mistake' : 'mistakes'} this session, ${accuracy}% right`}>
                <b key={totalMistakes} className={totalMistakes ? 'pg-tick' : undefined}>
                  {totalMistakes === 1 ? t('{n} mistake', { n: 1 }) : t('{n} mistakes', { n: totalMistakes })}
                </b>{' '}
                · {accuracy}%
              </span>
            )}
          </div>
          <div className="rd-ctl">
            <div>
              <button className="rd-btn press" onClick={startOver} disabled={!recited && !keys.some((k) => shown.has(k))} aria-label="Start this page over" title="Start this page over">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6" />
                  <path d="M4 4v4.6h4.6" />
                </svg>
              </button>
            </div>
            <ListenPill on={listening} busy={voice.phase === 'loading'} onToggle={() => passage && void voice.toggle(passage)} flowRef={(el) => (voice.levelEl.current = el)} />
            <div>
              {mode === 'hifz' ? (
                <>
                  <button className="rd-btn press" onClick={nextLine} disabled={keys.every((k) => shownAll?.has(k))} aria-label="Show the next line" title="Show the next line">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 6h16M12 10v9M8 15.5l4 3.5 4-3.5" />
                    </svg>
                  </button>
                  <button
                    className={`rd-btn press${peek ? ' on' : ''}`}
                    aria-label="Hold to see the page"
                    title="Hold to see the page"
                    aria-pressed={peek}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId)
                      setPeek(true)
                    }}
                    onPointerUp={() => setPeek(false)}
                    onPointerCancel={() => setPeek(false)}
                    onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setPeek(true)}
                    onKeyUp={() => setPeek(false)}
                    onBlur={() => setPeek(false)}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </>
              ) : (
                <a className="rd-btn press" href={`#/2/hifz/${page}`} aria-label="Hide the text and recite from memory" title="Hide the text">
                  <EyeOffIcon />
                </a>
              )}
            </div>
          </div>
        </footer>
      )}
      {summary && mode !== 'read' && (
        <div className="rd-card" role="dialog" aria-label="This session">
          <h2>{t('{n}% right', { n: accuracy })}</h2>
          <p>
            {pages} {pages === 1 ? 'page' : 'pages'}, {totalWords} words, {totalMistakes} {totalMistakes === 1 ? 'mistake' : 'mistakes'}, {Math.max(1, Math.round(listened.current.ms / 60000))} min.
            {worst ? ` ${mode === 'hifz' ? t('Recite again from:') : t('Hear it:')}` : ` ${t('No slips this session.')}`}
          </p>
          {worst && (
            <div className="rd-chips">
              {slipAyahs.slice(0, 4).map((r) => (
                <button key={r} className="press" onClick={() => practise(r)}>
                  {r}
                </button>
              ))}
            </div>
          )}
          <button className="rd-main press" onClick={() => setSummary(false)}>
            {t('Done')}
          </button>
        </div>
      )}
    </div>
  )
}
