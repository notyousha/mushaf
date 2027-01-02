import { lastAtOrBefore, seekFor } from '../follow'
import { noteMode } from '../ReciteModes'
import { HifzBeta } from '../Notes'
import { LOOK_AROUND } from '../Cursor'
import { glassNow, glassOfReader } from '../../native/glass'
import { Icon, RdGlass, TopPill, type Where } from '../reader/Bars'
import { Card } from '../reader/Card'
import { Picker } from '../reader/Picker'
import type { Hand } from '../reader/Ruler'
import { SuraHead } from '../SuraHead'
import { WordsPage } from '../WordsPage'
import { OwnVoice } from '../OwnVoice'
import { dropVoice } from '../myVoice'
import { useStay } from '../stay'
import { swapView } from '../viewFade'
import { loadThumbs } from '../thumbs'
import { cloneElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement } from 'react'
import { lsKey, lsPut } from '../../storage/ns'
import { tintEdge, useTheme } from '../theme'
import { useAwake } from '../awake'
import type { Reciter } from '../../catalog/types'
import { readingOf } from '../../mushaf/readings'
import { ayahsOfSurah, loadLayout, loadSurahTimings, pageForKey, timedReader, timingGranularity, wordSchedule, type Layout, type Timings } from '../../mushaf/data'
import { ListenPill } from '../ListenPill'
import { OwnPage } from '../OwnPage'
import { QfPage } from '../QfPage'
import { usePrintWhole } from '../keepPrint'
import { PAGES, drawnQf, indoOf, indoPage, loadQf, loadWords, qfPageOf, readyQf, useScript, type Edition, type QfPage as QfData } from '../qf'
import { sameMark, toggleBookmark, useBookmarks, usePointed, pointAt } from '../bookmarks'
import { TIMES, corrected, mistakes, readInOrder, recordFinished, recordRight, recordSlip, takeBack, toMend, usePractice } from '../practice'
import { GoTo } from './GoTo'
import { notePage } from '../recent'
import { mic, useRecitation } from '../useRecitation'
import { awayFrom, passedOver, vowelSlip, voiceMarks } from '../voiceMarks'
import { replaceHash, replaceQuietly, slid } from '../nav'
import { usePageTurn } from '../pageTurn'
import { useAgain } from '../again'
import { useReplay } from '../replay'
import { LAST_AYAH_KEY, LAST_READ_KEY, recitedTo, stoppedAt } from '../stopped'
import { Beta, PauseIcon, PlayIcon, meta, plainAr, type Player } from './common'
import { usePinch } from '../pinch'
import { PAPERS, PAPER_KEY, VERSE_SIZES, inkOn, setReader, useReader, type PaperId } from '../readerPrefs'
import { Verses, versesOf } from '../Verses'
import { TranslationView } from '../TranslationView'
import { TafsirSheet } from '../TafsirSheet'
import { useBackCloses } from '../backCloses'
import { meaningOf } from '../offline'
import { juzOfPage, surahOfPage } from '../../mushaf/divisions'
import '../reader.css'
import '../reader/bars.css'
import { t, useLang } from '../words'
import { quiet, usePlayLength, useSecondsWhile } from '../playTime'
import { wrongSound } from '../sounds'
import { haptic } from '../../native/shell'

export type Mode = 'read' | 'recite' | 'hifz'

const COLOURS_KEY = lsKey('v2-mistake-colours')
/** Where the reader last recited or practised, for Home's "Continue reciting". */
export const LAST_PRACTICE_KEY = lsKey('v2-last-practice')
/** The last page opened to read, for Home's Continue reading. */
/** This session's recitation, page by page: words recited and mistakes, for the counts under the page. In memory only. */
const SESSION = new Map<string, { words: number; mistakes: number }>()
/** Pages finished this session, so a finished page is counted (and buzzes) once. */
const FINISHED = new Set<string>()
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
/** A page waiting out of sight follows no voice, and in Hifz comes in with its words still hidden. */
const ASIDE = { current: null, ayahNow: null }
const COVERED: Set<string> = new Set()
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
  // Paused, or before the first frame: the coarse time is exact enough (pause and seek both report it). While the frames
  // say where it is, it is not listened to: each tick drew this whole screen again, four times a second.
  const followed = playing && at >= 0
  const seconds = useSecondsWhile(!followed)
  return followed ? bounds[at] : seconds * 1000
}

/**
 * One printed page, three ways: reading (the bubble follows a word-timed
 * recitation), reciting with the text visible, and hidden for hifz.
 */
export function PageScreen({ mode, page: opened, player, model, byWord = [] }: { mode: Mode; page: number; player: Player; model?: Reciter; byWord?: Reciter[] }) {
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
  // A page stayed on is a page read: those passed on the way are not kept.
  useEffect(() => {
    const id = setTimeout(() => notePage(page), 5000)
    return () => clearTimeout(id)
  }, [page])
  const [layout, setLayout] = useState<Layout | null>(null)
  const [timings, setTimings] = useState<Timings | null>(null)
  const marked = useBookmarks()
  const [goTo, setGoTo] = useState(false)
  // Never chosen: follow the phone's light or dark setting. Reading, Recite and Hifz all share the one paper.
  // Automatic (never chosen, or chosen as Automatic): cream by day, black once the phone turns dark at night.
  const [auto, setAuto] = useState(() => (localStorage.getItem(PAPER_KEY) ?? 'auto') === 'auto')
  // The app's theme (theme.ts), which itself follows the phone when set to Auto.
  const phoneDark = useTheme() === 'dark'
  const [chosen, setPaper] = useState<PaperId>(
    () => PAPERS.find((x) => x.id === localStorage.getItem(PAPER_KEY))?.id ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'black' : 'cream'),
  )
  const paper: PaperId = auto ? (phoneDark ? 'black' : 'cream') : chosen

  const [panel, setPanel] = useState<'closed' | 'open' | 'closing'>('closed')
  const closePanel = () => setPanel((p) => (p === 'open' ? 'closing' : p))
  /** The surahs, juz and pages, over the page. */
  const [picker, setPicker] = useState<'closed' | 'open' | 'closing'>('closed')
  const hand = useRef<Hand>({ dx: 0, live: false, tell: null })
  /** The page a jump was made from, offered for a while as the way back. */
  const [back, setBack] = useState<number | null>(null)
  useEffect(() => {
    if (back === null) return
    const id = setTimeout(() => setBack(null), 8000)
    return () => clearTimeout(id)
  }, [back])
  const [shown, setShown] = useState<Set<string>>(() => new Set())
  const readerChoice = useReader()
  /** He recites another reading than Hafs, and we hold its words: the Mushaf shows those, word by word, not a Hafs page. */
  const reading = mode === 'read' ? readingOf(player.now?.reciter) : null
  const reader = useMemo(() => (reading ? { ...readerChoice, view: 'words' as const } : readerChoice), [reading, readerChoice])
  /** Anything but the printed page is one long scroll in the Mushaf (`tv`), and this page's ayahs in Recite and Hifz. */
  const translated = reader.view === 'translation'
  const wordy = reader.view === 'words'
  const tv = mode === 'read' && reader.view !== 'page'
  const lang = useLang()
  const meaning = meaningOf(reader.meaning, lang)
  const pageEl = useRef<HTMLDivElement>(null)
  useEffect(() => {
    void loadLayout().then(setLayout)
  }, [])
  const rid = player.now?.reciter.id
  const playingSurah = player.now?.view.surah ?? null
  /** The recitation has no timings at all, so the page cannot follow it: said for a moment, or it looks like a fault. */
  const [untimed, setUntimed] = useState(false)
  useEffect(() => {
    if (!untimed) return
    const id = setTimeout(() => setUntimed(false), 8000)
    return () => clearTimeout(id)
  }, [untimed])
  useEffect(() => {
    setTimings(null)
    setUntimed(false)
    if (!rid) return
    let id = 0
    let live = true
    // A request lost must not leave the whole surah unfollowed: it is asked for again.
    const load = (wait: number) =>
      void loadSurahTimings(rid, playingSurah).then(
        (x) => {
          if (!live) return
          setTimings(x)
          setUntimed(!timingGranularity(rid, playingSurah))
        },
        () => live && (id = window.setTimeout(() => load(Math.min(wait * 2, 30000)), wait)),
      )
    load(1000)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [rid, playingSurah])
  const resetRef = useRef(() => {})
  useEffect(() => setShown(new Set()), [page, mode])
  // From memory starts with nothing said: what was read with the words in view is not it.
  useEffect(() => {
    if (mode === 'hifz') resetRef.current()
  }, [mode])

  const lines = layout?.pages[page - 1] ?? null
  // Reading on a wide screen shows the open mushaf: the odd page on the right, the even page on the left.
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false)
  const spread = wide && !tv && !wordy
  const partner = spread ? (page % 2 ? page + 1 : page - 1) : 0
  useEffect(() => {
    if (mode !== 'read') return
    readInOrder(page)
    if (partner) readInOrder(Math.max(page, partner))
  }, [mode, page, partner])

  // The script the Mushaf is read in. The faces load online; a page that cannot load shows as the app's own print (OwnPage).
  const script = useScript()
  const [qfFail, setQfFail] = useState(false)
  // With no internet every page is in one print: King Fahd's when all of it is on the phone, else the app's own. Chosen page by
  // page, the two took turns (owner's recording, 24 December).
  const whole = usePrintWhole()
  useEffect(() => {
    if (navigator.onLine) return setQfFail(false)
    if (indoOf(script)) return
    if (whole === false) return setQfFail(true)
    let live = true
    readyQf('v4', page).then(() => live && setQfFail(false), () => {})
    return () => void (live = false)
  }, [script, page, whole])
  // The large ayahs in the same writing, there before two fingers ask for them.
  useEffect(() => {
    if (indoOf(script)) for (const n of [page, page - 1, page + 1]) if (n >= 1 && n <= 604) void indoPage(n)
  }, [script, page])
  const onQfFail = useCallback(() => setQfFail(true), [])
  useEffect(() => {
    // Back on the internet: the chosen print returns.
    const on = () => setQfFail(false)
    addEventListener('online', on)
    return () => removeEventListener('online', on)
  }, [])
  const qfEd = !tv && !qfFail ? ((!wordy && indoOf(script)) || 'v4') : null
  // The IndoPak prints count their own pages (610, 548): each keeps its own page, and the app's page follows the ayah at its top.
  const indo = qfEd && qfEd !== 'v4' ? qfEd : null
  const [ipAt, setIpAt] = useState<{ ed: Edition; n: number } | null>(null)
  const ip = ipAt && ipAt.ed === indo ? ipAt.n : null
  const ipPin = useRef<{ ed: Edition; page: number } | null>(null)
  const basmala = useMemo(() => layout?.pages[0].flatMap((l) => l.w).filter((w) => w[1]?.startsWith('1:1:')).map((w) => w[0]) ?? [], [layout])
  const topAyah = lines?.flatMap((l) => l.w).find((w) => w[1])?.[1]?.split(':').slice(0, 2).join(':') ?? null
  // A bookmark's ayah may stand on another page of the IndoPak print than the one at the top of ours.
  const pointed = usePointed()
  const wanted = pointed && lines?.some((l) => l.w.some((w) => w[1]?.startsWith(`${pointed}:`))) ? pointed : null
  useEffect(() => {
    if (!indo || !topAyah || (!wanted && ipPin.current?.ed === indo && ipPin.current.page === page)) return
    let live = true
    qfPageOf(indo, wanted ?? topAyah, Math.round((page * PAGES[indo]) / 604)).then(
      (n) => {
        if (!live) return
        ipPin.current = { ed: indo, page }
        setIpAt({ ed: indo, n })
      },
      () => live && setQfFail(true),
    )
    return () => {
      live = false
    }
  }, [qfEd, topAyah, page, wanted])
  // The words on the page shown, line by line: the King Fahd print's own on its page (37 of its pages break differently
  // from our layout), so Recite, Hifz and following expect exactly the words in front of the reader.
  const [qfData, setQfData] = useState<QfData | null>(null)
  const qfN = indo ? ip : qfEd === 'v4' ? page : null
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
  /** As ayahs in large type: chosen, or with their meaning while practising, or because the print could not load. */
  // A printed page comes over the internet, and an empty one stood there until it had. Its ayahs, which are on the device,
  // stand in: at once on the way back from the large ayahs, else after a moment.
  const sheetId = qfEd && qfN && reader.view === 'page' ? `${qfEd}/${qfN}` : ''
  const drawn = !sheetId || !!drawnQf(qfEd!, qfN!)
  const [late, setLate] = useState('')
  const [, arrived] = useState('')
  const wasLarge = useRef(false)
  const standIn = !drawn && (late === sheetId || wasLarge.current)
  useEffect(() => {
    if (drawn) return
    let live = true
    // Said by QfPage when it cannot be had; while the ayahs stand in there is no QfPage to say it.
    readyQf(qfEd!, qfN!).then(
      () => live && arrived(sheetId),
      () => live && setQfFail(true),
    )
    // At 400 ms the ayahs often came one frame before the print, and flashed (iPhone film, 24 December).
    const id = setTimeout(() => setLate(sheetId), 900)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [sheetId, drawn])
  /** The app's own print, where the chosen one cannot be had: a page all the same, and what zooming out comes back to. */
  const own = !tv && qfFail && reader.view === 'page' && !translated && !!lines
  const large = !tv && (reader.view === 'verses' || translated || (qfFail && !own) || standIn)
  useEffect(() => void (wasLarge.current = large || tv))
  /** The page across the spine, in the numbering of the print shown. Both prints open with 1 on the right and 2 on the left. */
  const facing = !spread || large || !qfN ? 0 : indo ? (qfN % 2 ? qfN + 1 : qfN - 1) : partner
  const pageOf = useCallback((k: string) => pageForKey(k).then((p) => (qfEd === 'v4' && p ? qfPageOf('v4', k, p) : p)), [qfEd])
  const firstSurah = keys.length ? Number(keys[0].split(':')[0]) : null
  const lastSurah = keys.length ? Number(keys[keys.length - 1].split(':')[0]) : null

  // Following: only a word-timed recitation moves the bubble, and only within the surah it times.
  const surah = player.now?.view.surah ?? null
  const follows = mode === 'read' && !!rid && !!timings && timingGranularity(rid, surah) === 'word'
  const schedule = useMemo(() => (follows ? wordSchedule(timings, surah) : []), [follows, timings, surah])
  const long = usePlayLength()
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
  // A tap on a word while its recitation is followed: play from that word; the seek lands just past its start (follow.ts).
  const startOf = useMemo(() => new Map(schedule.map((x) => [x.key, x.at])), [schedule])
  // A recitation timed per ayah (the most there is for most reciters, and all the Taraweeh we align): the ayah
  // being recited is coloured instead of a word being boxed.
  let ayahNow: string | null = null
  let ayahIdx = -1
  if (ayahStarts.length && (player.playing || fine > 0)) {
    for (let i = 0; i < ayahStarts.length && ayahStarts[i].at <= fine; i++) ayahIdx = i
    if (ayahIdx >= 0) ayahNow = `${surah}:${ayahStarts[ayahIdx].a}`
  }
  const ayahLit = current ? null : (ayahNow ?? pointed)
  // Where the next reading begins: after the ayah last heard, or on the one they were shown.
  const heard = mode === 'read' ? (current ?? ayahNow)?.split(':').slice(0, 2).join(':') : undefined
  useEffect(() => {
    if (heard) void stoppedAt(heard).catch(() => {})
    else if (mode === 'read' && pointed) lsPut(LAST_AYAH_KEY, pointed)
  }, [heard, mode, pointed])
  // Repeat an ayah: back to its start each time the next one begins, so many times, then on as normal.
  // The clock is listened to only while something is repeated.
  const [repeating, setRepeating] = useState(false)
  /** Ayahs gone over again from the player, and the reader's own turn at them. */
  const again = useAgain()
  const [repeat, setRepeat] = useReplay(useSecondsWhile(repeating) * 1000, surah, player.seek, () => quiet.now(), long * 1000)
  useEffect(() => setRepeating(!!repeat), [repeat])
  // Mistake replay: the ayah slipped on, in the playing reciter's voice where it is timed, else Budair's, else another's.
  // With `words` (first and last), only those, from the word before them, by the first reciter whose words are timed there.
  const hear = async (ref: string, words?: [number, number]) => {
    const [s, a] = ref.split(':').map(Number)
    const who = [...(player.now ? [player.now.reciter] : []), ...(model ? [model] : []), ...byWord]
    const found = await timedReader(who.map((x) => x.id), s, a, words?.[1])
    const r = found && who.find((x) => x.id === found.id)
    if (!found || !r) return false
    const verses = found.rows
    const i = verses.findIndex(([n]) => n === a)
    const starts = verses[i][1]
    // An ayah timed only as a whole is played whole.
    if (words && starts.length < words[1]) words = undefined
    const from = (words && starts[Math.max(0, words[0] - 2)]) ?? starts[0]
    await player.play(r, s, from / 1000)
    // The page was left while it loaded.
    if (!pageEl.current) quiet.now()
    else setRepeat({ ayah: ref, from, to: (words && starts[words[1]]) ?? verses[i + 1]?.[1][0], left: 1, stop: true })
    return true
  }
  // Reciting and hifz: the voice moves the bubble, inside the passage declared from this page.
  const voice = useRecitation(mode !== 'read', (s, k) => movedTo.current(s, k), (ref, words, vowels) => noted.current(ref, words, vowels), (e) => {
    // Recited aloud, the words shown or hidden: here is where they go on.
    if (e.type === 'said') void recitedTo(e.key, e.of)?.catch(() => {})
  })
  const openedAt = useRef(Date.now())
  // A whole ayah was read. Slips are kept until it is read rightly three times; each such reading is told, softly.
  const [mended, setMended] = useState('')
  const noted = useRef((ref: string, words: number[], vowels: number[]) => {
    void pageForKey(`${ref}:1`).then((at) => {
      if (words.length || vowels.length) return recordSlip(ref, at, words, vowels)
      const n = recordRight(ref)
      if (!n) return
      setMended(n >= TIMES ? t('{ref} corrected', { ref }) : t('{ref} read correctly, {n} of {of}', { ref, n, of: TIMES }))
      if (n >= TIMES) haptic('success')
    })
  })
  useEffect(() => {
    if (!mended) return
    const id = setTimeout(() => setMended(''), 5000)
    return () => clearTimeout(id)
  }, [mended])
  resetRef.current = voice.resetHeard
  const movedTo = useRef<(s: number, k: string) => void>(() => {})
  // A page can hold several surahs (604 holds three). One is followed at a time: the first, the next once the
  // last word of one is heard, or the one whose word the reader taps in Recite.
  const pageSurahs = useMemo(() => [...new Set(keys.map((k) => Number(k.split(':')[0])))], [keys])
  const [picked, setPicked] = useState<number | null>(null)
  // The voice carried over to this page stays with the surah it is in.
  useEffect(() => setPicked(mic.on ? judged.current : null), [page, mode])
  const passageOf = useCallback(
    (s: number) => {
      const first = keys.find((k) => k.startsWith(`${s}:`))
      return { surah: s, fromAyah: first ? Number(first.split(':')[1]) : 1, toAyah: meta(s).ayahs }
    },
    [keys],
  )
  const followed = picked !== null && pageSurahs.includes(picked) ? picked : pageSurahs[0]
  const passage = useMemo(() => (followed === undefined ? null : passageOf(followed)), [followed, passageOf])
  /** The surah the judge holds, and whether the voice has just turned the page. */
  const judged = useRef(0)
  const turned = useRef(false)
  const follow = useCallback(
    (s: number) => {
      judged.current = s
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
  // "Not this page" is said only once the voice has been on this page: one turned to by hand is just being looked at.
  const settled = useRef(0)
  if (voiceKey && keys.includes(voiceKey)) settled.current = page
  // With "Follow my recitation" on the page turns to the voice, so there is nothing to warn of.
  const away = listening && !reader.follow && settled.current === page ? awayFrom(passage, voice.pos) : null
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
  const [tafsir, setTafsirOf] = useState<{ s: number; a: number } | null>(null)
  const [copied, setCopied] = useState(false)
  const holdTimer = useRef(0)
  useEffect(() => {
    if (mode !== 'read') {
      noteMode(mode)
      lsPut(LAST_PRACTICE_KEY, JSON.stringify({ mode, page }))
    }
    else lsPut(LAST_READ_KEY, String(page))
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
  // A card opened with the words in view must not stand over a page that hides them, not for one frame.
  useLayoutEffect(() => {
    lastCard.current = null
    setWhy(null)
  }, [mode])
  const passed = useMemo(() => (mode === 'hifz' ? passedOver(keys, voice.heard) : []), [mode, keys, voice.heard])
  const marks = useMemo(() => {
    // Mistakes stay after the microphone stops, so the reading can be gone over; the live cues do not.
    if (mode === 'read') return {}
    const m = voiceMarks(mode, voice.mistakes, listening ? voice.pos : null, voice.heard, keys, isAway)
    for (const k of undone) if (m[k] === 'mistake' || m[k] === 'harakat') delete m[k]
    for (const k of passed) m[k] ??= 'unsure'
    return m
  }, [mode, voice.mistakes, voice.pos, voice.heard, listening, keys, isAway, undone, passed])
  // Where this page's reading began: the first word heard here, or the playing surah's first word on the page.
  const trail =
    !current
      ? null
      : mode !== 'read'
        ? (keys.find((k) => voice.heard.has(k)) ?? current)
        : (keys.find((k) => k.startsWith(`${current.split(':')[0]}:`)) ?? current)
  // Hifz: what was recited shows, a slip shows in red, and starting partway down the page shows everything above the start.
  const shownAll = useMemo(() => {
    if (mode !== 'hifz') return null
    const start = keys.findIndex((k) => voice.heard.has(k))
    // Every marked word shows, so a skipped word or ayah is filled in, in red, rather than left blank.
    const slips = Object.keys(marks).filter((k) => marks[k] === 'mistake' || marks[k] === 'harakat')
    return new Set([...shown, ...voice.heard, ...slips, ...passed, ...(start > 0 ? keys.slice(0, start) : [])])
  }, [mode, shown, voice.heard, marks, keys, passed])
  const route = mode === 'read' ? 'mushaf' : mode
  /** The page number printed on the page in front of the reader: IndoPak counts its own 610. */
  const shownPage = indo && ip ? ip : page
  // IndoPak keeps its own page; the app's page (the URL) follows the ayah at its top.
  const goIp = (n: number, replace = false) => {
    if (!indo) return
    setIpAt({ ed: indo, n })
    void loadQf(indo, n)
      .then((p) => pageForKey(p.first))
      .then((p) => {
        ipPin.current = { ed: indo, page: p }
        const href = `#/2/${route}/${p}`
        if (!p || p === page) return
        slid()
        replace ? replaceHash(href) : (location.hash = href)
      }, onQfFail)
  }
  const reach = (p: number) => {
    setScrolled(p)
    replaceQuietly(`#/2/mushaf/${p}`)
  }
  const onScrolled = (p: number) => {
    reach(p)
    if (followKey && player.playing) detach()
  }
  const onMenu = useCallback((s: number, a: number, low: boolean) => {
    setCopied(false)
    setHigh(low)
    setAyah({ s, a })
  }, [])
  // Turn to the page holding a word the voice or the recitation has moved on to, in whichever print is shown.
  const turnTo = (k: string) =>
    tv
      ? pageForKey(k).then((p) => p && p !== page && reach(p))
      : indo
      ? qfPageOf(indo, k, ip ?? Math.round((page * PAGES[indo]) / 604)).then((n) => n !== ip && slideTo(n > (ip ?? 0) ? 1 : -1, [n], () => goIp(n, true)), onQfFail)
      : pageOf(k).then((p) => {
          if (p && p !== page) goPage(p, true)
        })
  // Reciting somewhere else in the Quran altogether: the listener has followed, and so does the page.
  movedTo.current = (s, k) => {
    judged.current = s
    setPicked(s)
    if (reader.follow && !keys.includes(k)) void turnTo(k)
  }
  // The voice reads on past this page: turn to where it is.
  useEffect(() => {
    if (!reader.follow || !voiceKey || keys.includes(voiceKey)) return
    turned.current = true
    void turnTo(voiceKey)
    // On each new word only: a page turned by hand stays until the reader recites on.
  }, [voiceKey])
  // The turn led into another surah: judge that one from here, or its slips would go unmarked.
  useEffect(() => {
    if (!turned.current || !voiceKey || !keys.includes(voiceKey)) return
    turned.current = false
    const s = Number(voiceKey.split(':')[0])
    if (s !== judged.current) follow(s)
  }, [voiceKey, keys, follow])

  // Turn the page when the recitation moves past it.
  const turning = useRef('')
  const followKey = current ?? (ayahNow ? `${ayahNow}:1` : null)
  // Turning a page by hand while following lets the reader browse: the recitation stops pulling them back
  // until they tap "Back to …" or return to its page themselves.
  const [detached, setDetached] = useState(false)
  // The first word of the page being left. Known at once, where the state is not: React draws the new address first, and
  // for that one frame the recitation pulled the reader back (scripts/turned.mjs).
  const left = useRef<string | undefined>(undefined)
  const detach = () => {
    left.current = keys[0]
    setDetached(true)
  }
  useEffect(() => {
    if (!detached) return
    if (keys[0] !== left.current) left.current = undefined
    if (!left.current && followKey && keys.includes(followKey)) setDetached(false)
  }, [detached, followKey, keys])
  // Opened on a page of the reader's choosing while a recitation plays elsewhere: they stay on it, with the way back to the
  // voice offered. The Mushaf button (the page last read) and the player's Read (beside the voice at most) go with it.
  const picks = useRef(player.playing && (!!pointed || String(page) !== localStorage.getItem(LAST_READ_KEY)))
  useEffect(() => {
    if (!picks.current || !followKey || !layout || !keys.length) return
    picks.current = false
    const near = (pointed ? [page] : [page - 1, page, page + 1]).some((n) => layout.pages[n - 1]?.some((l) => l.w.some((w) => w[1] === followKey)))
    if (player.playing && !near) detach()
  }, [followKey, keys, layout])
  useEffect(() => {
    if (!followKey || !player.playing || detached || left.current || keys.includes(followKey) || turning.current === followKey) return
    turning.current = followKey
    void turnTo(followKey)
  }, [followKey, keys, player.playing, detached])

  /** Back to the word being recited, at once. */
  const [bring, setBring] = useState(0)
  const rejoin = useRef(() => {})
  rejoin.current = () => {
    if (!followKey || !player.playing) return
    left.current = undefined
    setDetached(false)
    turning.current = ''
    setBring((n) => n + 1)
  }
  // The row of pages is ready before it is opened.
  useEffect(() => void loadThumbs(), [])
  // Another view opens at the recitation, wherever the reader had browsed to in the last one.
  const viewed = useRef(reader.view)
  useEffect(() => {
    if (viewed.current === reader.view) return
    viewed.current = reader.view
    rejoin.current()
  }, [reader.view])
  // With nothing being recited, it opens at the ayah they were on.
  useStay(pageEl, reader.view, page, jump, !listening && !(player.playing && followKey))
  // In the long scroll the reader may look about; once the finger has rested, the page goes back to the recitation.
  const readAlong = tv && player.playing && !!followKey
  useEffect(() => {
    const el = pageEl.current
    if (!readAlong || !el) return
    let id = 0
    let down = false
    const later = () => {
      clearTimeout(id)
      id = window.setTimeout(() => (down ? later() : ((id = 0), rejoin.current())), LOOK_AROUND)
    }
    // Only a finger or a wheel sets it off; the scroll it leaves running puts it off.
    const moved = (e: Event) => ((down = e.type === 'touchmove' && e.isTrusted), later())
    const up = () => (down = false)
    const on = () => id && later()
    el.addEventListener('touchmove', moved, { passive: true })
    el.addEventListener('wheel', moved, { passive: true })
    el.addEventListener('scroll', on, { passive: true })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => {
      clearTimeout(id)
      el.removeEventListener('touchmove', moved)
      el.removeEventListener('wheel', moved)
      el.removeEventListener('scroll', on)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
    }
  }, [readAlong])
  // Word by word is fetched as its button comes into view, so it opens with its words.
  useEffect(() => {
    if (panel === 'open' && !wordy) void loadWords(page, reader.glossLang).catch(() => {})
  }, [panel, wordy, page, reader.glossLang])

  // Page turning: swipe as in a printed mushaf (the next page lies to the left), or arrow keys.
  /** The way the large ayahs were turned, and their slide in. The app's own slide took no finger until it had ended: a zoom begun meanwhile was lost. */
  const entering = useRef(0)
  const slide = useRef<Animation | null>(null)
  const pageWas = useRef(page)
  useLayoutEffect(() => {
    const el = pageEl.current
    const d = entering.current
    entering.current = 0
    if (pageWas.current === page) return
    pageWas.current = page
    if (!(large || own) || !el) return
    // A new page is read from its top, not from where the last one was left.
    el.scrollTop = 0
    if (d && 'animate' in el && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      slide.current = el.animate([{ translate: `${-60 * Math.sign(d)}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)' })
  }, [page, large, own])
  const turn = (d: number) => {
    if (indo && ip) {
      const n = Math.min(PAGES[indo], Math.max(1, facing ? (ip % 2 ? ip : ip - 1) + d * 2 : ip + d))
      if (n === ip) return
      goIp(n)
      if (mode === 'read' && followKey && player.playing) detach()
      return
    }
    // A spread turns a whole opening: from the right-hand (odd) page of this one to that of the next.
    const from = spread && page % 2 === 0 ? page - 1 : page
    const p = Math.min(604, Math.max(1, from + d * (spread ? 2 : 1)))
    if (p === page) return
    if (large || own) {
      slid()
      // Turned with the finger, the app's own page is in its place already.
      entering.current = pageEl.current?.hasAttribute('data-turning') ? 0 : d
    }
    // In place of the last page: Android's Back leaves the Mushaf, however many pages were turned.
    replaceHash(`#/2/${mode === 'read' ? 'mushaf' : mode}/${p}`)
    if (mode === 'read' && followKey && player.playing) detach()
  }
  const swipe = useRef<{ x: number; y: number; far?: boolean } | null>(null)
  // The pages either side, drawn out of sight once this one is up, so they come in under the finger.
  const [near, setNear] = useState(0)
  /** Turns the finger has made that the address has not followed yet, from the page shown. */
  const [gone, setGone] = useState({ from: 0, by: 0 })
  const nearIn = useRef(150)
  useEffect(() => {
    if (large || tv) {
      // Back from the large ayahs, the pages beside this one wait until its words have landed.
      nearIn.current = 900
      return setNear(0)
    }
    // One either side, then two, so a second quick swipe finds its page there.
    if (near === 2 || !qfData) return
    const id = setTimeout(() => setNear(near + 1), near ? 300 : nearIn.current)
    return () => clearTimeout(id)
  }, [near, qfData, large, tv])
  // Beneath the large ayahs the printed page is kept drawn and measured: built as the fingers let go, it held the words still.
  const [held, setHeld] = useState('')
  // With a meaning there is no print chosen (qfEd): it is the King Fahd page the fingers come back to; IndoPak's own number is not known there.
  const holdN = wordy || qfFail ? null : tv ? (indoOf(script) ? null : page) : qfN
  const holds = holdN ? `${qfEd ?? 'v4'}-${holdN}` : ''
  useEffect(() => {
    if (!holds || held === holds) return
    const el = pageEl.current
    let id = 0
    const later = () => {
      clearTimeout(id)
      id = window.setTimeout(() => (el?.style.transform ? later() : setHeld(holds)), 500)
    }
    later()
    el?.addEventListener('scroll', later, { passive: true })
    return () => {
      clearTimeout(id)
      el?.removeEventListener('scroll', later)
    }
  }, [holds, held])
  const printed: { ed: Edition; n: number } | null = !large && !wordy && qfEd && qfN ? { ed: qfEd, n: qfN } : null
  const leaves: { n: number; side?: number; held?: boolean }[] = []
  if ((large || tv) && holdN && held === holds) leaves.push({ n: holdN, held: true })
  if (printed) {
    const first = facing ? Math.min(printed.n, facing) : printed.n
    const each = facing ? 2 : 1
    // In the book's order, so a turn adds a page at one end and drops one at the other, and moves none.
    const by = gone.from === first ? gone.by : 0
    for (let side = Math.min(0, by - near); side <= Math.max(0, by + near); side++)
      for (let k = 0; k < each; k++) {
        const n = first + side * each + k
        if (n >= 1 && n <= PAGES[printed.ed] && (!side || Math.abs(side - by) <= near)) leaves.push({ n, side: side || undefined })
      }
  }
  // Three turns ahead each way are fetched, letters and all, so a page turned to is there and not on its way.
  const firstLeaf = printed ? (facing ? Math.min(printed.n, facing) : printed.n) : own ? page : 0
  const by = gone.from === firstLeaf ? gone.by : 0
  useEffect(() => setGone((g) => (g.by ? { from: 0, by: 0 } : g)), [firstLeaf])
  /** The page in front of the reader, which a fast swipe reaches before the address does. */
  const front = firstLeaf + by * (facing ? 2 : 1)
  useEffect(() => {
    if (!near || !printed) return
    let live = true
    const each = facing ? 2 : 1
    void (async () => {
      for (const n of [1, 2, 3].flatMap((k) => (each === 2 ? [2 * k, 2 * k + 1, -2 * k, -2 * k + 1] : [k, -k]))) {
        if (!live) return
        await readyQf(printed.ed, front + n).catch(() => {})
      }
    })()
    return () => {
      live = false
    }
  }, [!!near, printed?.ed, front, !!facing])
  /** Slides to a page once it can be drawn whole (a slow line waits 1.2 s at most); the last one asked for wins. */
  const asking = useRef(0)
  const slideTo = (d: 1 | -1, to: number[], go: () => void) => {
    if (large || own) {
      // As a finger turns it. The app's own slide took the whole screen with it, and a phone busy listening left it half way.
      slid()
      entering.current = d
      return go()
    }
    if (!printed || leaves.some((l) => !l.side && l.n === to[0])) return go()
    const mine = ++asking.current
    const ready = Promise.all(to.map((n) => readyQf(printed.ed, n))).catch(() => {})
    void Promise.race([ready, new Promise((r) => setTimeout(r, 1200))]).then(() => {
      if (mine !== asking.current) return
      paging.jump(d, () => {
        slid()
        go()
      })
    })
  }
  const goPage = (p: number, replace = false) => {
    const href = `#/2/${route}/${p}`
    const go = () => (replace ? replaceHash(href) : void (location.hash = href))
    // IndoPak's own page follows from the address, so its number is not known here.
    if (printed && printed.ed !== 'v4') return paging.jump(p > page ? 1 : -1, () => (slid(), go()))
    if (!indo) aimAt(facing ? p - ((p + 1) % 2) : p)
    const mate = spread ? (p % 2 ? p + 1 : p - 1) : 0
    slideTo(p > page ? 1 : -1, mate ? [p, mate] : [p], go)
  }
  /** The bar says where a turn is going as the finger lets go; the phone's own glass is told a frame later. */
  const aimAt = (first: number) => {
    aim.current?.(where(first))
    requestAnimationFrame(glassNow)
  }
  /** One turn from a key: as a swipe looks, with no finger to follow. */
  const flip = (d: 1 | -1) => {
    const to = leaves.filter((l) => l.side === d).map((l) => l.n)
    if (to.length) aimAt(Math.min(...to))
    to.length ? slideTo(d, to, () => turn(d)) : turn(d)
  }
  const aim = useRef<((to: Where) => void) | null>(null)
  const paging = usePageTurn(pageEl, turn, [printed?.ed, printed?.n, !!facing, own && page], [near, by, own], (n) => setGone({ from: firstLeaf, by: n }), (n) => aimAt(firstLeaf + n * (facing ? 2 : 1)))
  usePinch(pageEl, () => {
    clearTimeout(holdTimer.current)
    clearTimeout(bareTimer.current)
    swipe.current = null
    lastTap.current = null
    paging.cancel(true)
    slide.current?.cancel()
    setZoom(null)
    // The printed page at hand, so its words are there to fly to.
    if (holdN) void readyQf(qfEd ?? 'v4', holdN).catch(() => {})
  })
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      // Typing, or moving a slider: the arrows are theirs.
      if ((e.target as Element | null)?.closest?.('input, textarea, select, [role="dialog"]')) return
      if (e.key === 'ArrowLeft') flip(1)
      if (e.key === 'ArrowRight') flip(-1)
      if (e.key === 'ArrowDown' && mode === 'hifz') nextLine()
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

  const warning =
    voice.error ||
    (away && `You are reciting ${meta(away.s).nameEn} ${away.s}:${away.a}, not this page. Go back to the marked word, or turn to that page.`) ||
    ''
  const verses = useMemo(() => {
    if (!large || !layout) return null
    // The words of the page shown, from our layout: the King Fahd and IndoPak prints break some pages a line or more away.
    const want = new Set(keys)
    return versesOf(layout.pages.slice(Math.max(0, page - 3), page + 2).flat()).map((x) => ({ ...x, w: x.w.filter(([, k]) => want.has(k)) })).filter((x) => x.w.length)
  }, [large, layout, keys, page])
  const dim = PAPERS.find((x) => x.id === paper)!.dim

  // The counts under the page: this page live, the session's other pages as they were left.
  /** Gone past in Hifz without being heard, and not called a mistake: said as such, never counted as right. */
  const unheard = passed.filter((k) => marks[k] === 'unsure').length
  const slipped = keys.filter((k) => marks[k] === 'mistake' || marks[k] === 'harakat')
  const recited = keys.filter((k) => voice.heard.has(k) || marks[k] === 'mistake' || marks[k] === 'harakat').length
  /** On the turn from Recite to Hifz the words still held were read from view: neither counted nor called finished. */
  const wasMode = useRef(mode)
  useEffect(() => {
    if (mode === 'read' || wasMode.current !== mode) return
    if (recited) SESSION.set(`${mode}:${page}`, { words: recited, mistakes: slipped.length })
  }, [mode, page, recited, slipped.length])
  // Read with the words in view, or from memory: two different sessions.
  const others = [...SESSION].filter(([p]) => p.startsWith(`${mode}:`) && p !== `${mode}:${page}`).map(([, v]) => v)
  const pages = others.length + (recited ? 1 : 0)
  const totalMistakes = others.reduce((a, v) => a + v.mistakes, 0) + slipped.length
  const totalWords = others.reduce((a, v) => a + v.words, 0) + recited
  const accuracy = totalWords ? Math.round(100 * (1 - totalMistakes / totalWords)) : 100
  const done = mode !== 'read' && keys.length > 0 && recited === keys.length
  const [streak, setStreak] = useState(readStreak)
  // A page finished: one soft gold light across the lines, at the same moment as the vibration.
  const [glow, setGlow] = useState(0)
  useEffect(() => {
    if (!done || wasMode.current !== mode || FINISHED.has(`${mode}:${page}`)) return
    FINISHED.add(`${mode}:${page}`)
    // Only what was recited from memory says anything about memory.
    recordFinished(page, mode === 'hifz' ? slipped.length === 0 : undefined)
    setGlow(Date.now())
    // Apple's success for a clean page, a warning otherwise. The native app plays it on iPhone too.
    haptic(slipped.length ? 'warning' : 'success')
    const s = readStreak()
    const now = slipped.length ? 0 : s.now + 1
    const next = { now, best: Math.max(s.best, now) }
    lsPut(STREAK_KEY, JSON.stringify(next))
    setStreak(next)
  }, [done, mode, page, slipped.length])
  useEffect(() => void (wasMode.current = mode), [mode])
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
  // The ayah to recite on from, after a page is begun again.
  const [testFrom, setTestFrom] = useState<string | null>(null)
  // When the microphone stops after some recitation: a short summary of the session.
  const [summary, setSummary] = useState(false)
  const lastPhase = useRef(voice.phase)
  const owed = useRef(false)
  // Time spent listening this session: summed over each stretch the microphone was on.
  const listened = useRef({ ms: 0, since: 0 })
  useEffect(() => {
    const l = listened.current
    if (voice.phase === 'listening' && !l.since) l.since = Date.now()
    if (voice.phase !== 'listening' && l.since) {
      l.ms += Date.now() - l.since
      l.since = 0
    }
    if (lastPhase.current === 'listening' && voice.phase === 'ready') {
      // Stopped from a mistake's card, to hear it: the summary waits until the card is closed.
      if (why && totalWords > 0) owed.current = true
      else if (totalWords > 0) setSummary(true)
      // Closed by the phone, not by the reader: the page stays, and says why.
      else if (!voice.error) leave()
    }
    lastPhase.current = voice.phase
    if (voice.phase === 'listening') owed.current = false
    if (why || !owed.current) return
    owed.current = false
    setSummary(true)
  }, [voice.phase, totalWords, why])
  /** Recite was pressed while reading: when it is over, the page goes back to being read. */
  const came = useRef(false)
  /** Recite was pressed with nothing downloaded yet: what it needs is said, for a while. */
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    if (!asked) return
    const id = setTimeout(() => setAsked(false), 9000)
    return () => clearTimeout(id)
  }, [asked])
  const leave = () => {
    if (!came.current) return
    came.current = false
    if (mode !== 'recite') return
    slid()
    replaceHash(`#/2/mushaf/${page}`)
  }
  const recite = () => {
    if (mode === 'read') {
      came.current = true
      slid()
      replaceHash(`#/2/recite/${page}`)
      // The first time there is a download to agree to: that is said first, and the next tap starts it.
      if (!voice.stored) return setAsked(true)
    } else if (voice.stored === false && !asked && voice.phase === 'idle') return setAsked(true)
    setSummary(false)
    setPanel('closed')
    if (!passage) return
    judged.current = passage.surah
    void voice.toggle(passage)
  }
  useBackCloses(panel === 'open', closePanel)
  useBackCloses(picker === 'open', () => setPicker('closing'))
  useBackCloses(why, () => setWhy(null))
  useBackCloses(ayah, () => setAyah(null))
  useBackCloses(summary && mode !== 'read', () => {
    setSummary(false)
    leave()
  })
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
    SESSION.delete(`${mode}:${page}`)
    FINISHED.delete(`${mode}:${page}`)
    setTestFrom(null)
    setSummary(false)
    listened.current = { ms: 0, since: 0 }
  }

  // What went wrong with a marked word: the engine's own finding, or what the page worked out from what it heard.
  const whyOf = (k: string) => {
    const all = Object.values(voice.mistakes)
    // Two listeners may have called the same word: the one that knows more of it speaks.
    const e = all.filter((x) => x.key === k).sort((a, b) => Number(b.id.includes('-wrong-')) - Number(a.id.includes('-wrong-')))[0]
    const clip = e?.clip ?? all.find((x) => x.key === k && x.clip)?.clip
    if (e?.kind === 'harakat') return { kind: e.kind, heard: '', vowel: vowelSlip(e.expected, e.observed), clip }
    if (e) return { kind: e.kind, heard: e.observed && /^[\u0600-\u06ff\s]+$/.test(e.observed) ? e.observed : '', clip }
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
    saved: ['To correct', 'To correct'],
  } as const
  // The run of marked words a tap belongs to: neighbours in the same ayah with the same mark.
  const runOf = (k: string) => {
    const i = keys.indexOf(k)
    const ayah = k.slice(0, k.lastIndexOf(':') + 1)
    const same = (j: number) => j >= 0 && j < keys.length && keys[j].startsWith(ayah) && pageMarks[keys[j]] === pageMarks[k]
    let a = i
    let b = i
    while (same(a - 1)) a--
    while (same(b + 1)) b++
    return keys.slice(a, b + 1)
  }
  const undo = (run: string[]) => {
    // A mark made just now takes back only what was made just now, not a slip of another day on the same word.
    voice.excuse(run)
    void dropVoice(run)
    takeBack(run[0].slice(0, run[0].lastIndexOf(':')), run.map((k) => Number(k.split(':')[2])), pageMarks[run[0]] === 'saved' ? 0 : openedAt.current)
    setUndone((u) => new Set([...u, ...run]))
    // In hifz the words stay in view: they were recited, or the reader has now seen them.
    setShown((s) => new Set([...s, ...run]))
    setWhy(null)
  }
  // Hifz used to be always dark; it now takes the reader's paper, and its night styling only on a dark one.
  const night = mode === 'hifz' && dim && paper !== 'black'
  // The strip behind the phone's clock continues the paper.
  const edge = night ? '#101114' : PAPERS.find((x) => x.id === paper)!.bg
  // Laid before the slide in is pictured: later, Home's ground showed below the page for a moment.
  useLayoutEffect(() => tintEdge(edge), [edge])
  useLayoutEffect(() => () => tintEdge(null), [])
  // After the tab bar has been asked away (Shell.tsx, publishChrome): the bars come out of it.
  useLayoutEffect(() => queueMicrotask(glassOfReader), [])
  const bookmarkOn = marked.some((b) => sameMark(b, page))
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
  // Asked for in the settings: the bars leave by themselves, four seconds after the last thing done with them.
  const busy = panel !== 'closed' || picker !== 'closed' || goTo || !!ayah || !!why || !!zoom
  useEffect(() => {
    if (!reader.hide || bare || busy || mode !== 'read') return
    const id = setTimeout(() => !document.querySelector('.rd :focus-visible') && setBare(true), 4000)
    return () => clearTimeout(id)
  }, [reader.hide, bare, busy, mode, page])
  useAwake(reader.awake)
  // Stable props, so the memoised page re-renders only when what it shows changes.
  // Slips of other days, still to be mended, stand on the page too. Not in Mushaf, and in Hifz never on a word still hidden.
  usePractice()
  const kept = new Map<string, 'word' | 'vowel'>()
  if (mode !== 'read') for (const m of mistakes()) if (!corrected(m)) for (const [w, kind] of toMend(m)) kept.set(`${m.ref}:${w}`, kind)
  const keptHere = keys.filter((k) => kept.has(k) && (!shownAll || shownAll.has(k))).join()
  const pageMarks = useMemo(() => (colours ? { ...Object.fromEntries(keptHere.split(',').filter(Boolean).map((k) => [k, 'saved' as const])), ...marks } : Object.fromEntries(Object.entries(marks).filter(([, v]) => v !== 'mistake' && v !== 'harakat'))), [colours, marks, keptHere])
  const onWord = useCallback(
    (k: string) => {
      if (marks[k] === 'mistake' || marks[k] === 'harakat' || pageMarks[k] === 'saved') {
        const el = pageEl.current?.querySelector(`[data-k="${k}"]`)
        setHigh(!!el && el.getBoundingClientRect().top > innerHeight * 0.5)
        setWhy(k)
      }
      else if (mode === 'recite') {
        const s = Number(k.split(':')[0])
        if (s !== passage?.surah && pageSurahs.includes(s)) follow(s)
      }
    },
    [marks, pageMarks, mode, passage, pageSurahs, follow],
  )
  useEffect(() => setZoom(null), [page, mode])
  const sheet = PAPERS.find((x) => x.id === paper)!
  const { bg } = sheet
  const ink = inkOn(sheet, reader.ink)
  const print = { ed: qfEd ?? 'v4', tajweed: script === 'tajweed', reciting: mic.on, tone: dim ? 'dark' : paper === 'gold' ? 'sepia' : 'light', ink, bg, current, ayahNow: ayahLit, onFail: onQfFail, band: reader.band } as const
  const taj = useMemo(() => (script === 'tajweed' ? { tone: print.tone, ink, bg } : null), [script, print.tone, ink, bg])
  const heading = useCallback((n: number) => <SuraHead n={n} ink={ink} bg={bg} dim={dim} />, [ink, bg, dim])
  const drawWords = useCallback((n: number, now: string | null, ayah: string | null) => <WordsPage n={n} size={reader.verseSize} ink={ink} bg={bg} dim={dim} tajweed={script === 'tajweed'} current={now} ayahNow={ayah} reading={reading} lines={layout?.pages[n - 1]} />, [reader.verseSize, ink, bg, dim, script, reading, layout])
  /** The page can be browsed: held for an ayah's menu. While the reader recites, their fingers do not interrupt. */
  const free = mode === 'read' || (mode === 'recite' && !listening)
  const quietNote = asked && mode !== 'read' && voice.phase === 'idle' && voice.stored === false ? t('Recite follows your voice. It needs a 48 MB download, once. Tap the microphone to start it. Your voice stays on this device.') : ''
  // Mistakes are counted only from memory; with the words in view they are marked on the page and nothing more.
  const note =
    voice.phase === 'loading' && mode !== 'read'
      ? voice.cached || !voice.progress
        ? t('Getting voice following ready…')
        : t('Downloading voice following: {n}%', { n: Math.round(voice.progress * 100) })
      : listening && !voice.pos && !recited
        ? t('Listening…')
        : testFrom && !recited
          ? t('Recite on from {ref}', { ref: testFrom })
          : mode === 'hifz' && (recited > 0 || totalMistakes > 0)
            ? `${totalMistakes === 1 ? t('{n} mistake', { n: 1 }) : t('{n} mistakes', { n: totalMistakes })} · ${unheard ? t('{n} words not heard', { n: unheard }) : `${accuracy}%`}${done && !slipped.length && !unheard && streak.now > 1 ? ` · ${t('{n} pages in a row', { n: streak.now })}` : ''}`
            : mode === 'read' && again?.mine && player.playing
              ? t('Your turn')
            : mode === 'read' && untimed && player.playing
              ? t('No highlighting for this recording')
              : null
  /** What the bar says of a page (of two, their first). By the page itself, not its ayahs, which are still on their way when it
      is turned to: every surah of the King Fahd print begins on the page ours does. IndoPak's pages are its own: there the ayahs say. */
  const where = (first: number) => {
    const s = indo ? (lastSurah ?? firstSurah) : surahOfPage(facing ? first + 1 : first)
    const sub = note ?? t('Juz {n}', { n: juzOfPage(indo ? page : first) })
    return {
      name: s ? meta(s).nameEn : '',
      ar: reader.arabic && s ? plainAr(meta(s).name) : undefined,
      sub: mode !== 'read' && (listening || recited > 0) ? <>{mended || sub} <Beta /></> : mended || sub,
      n: facing ? `${first}–${first + 1}` : first,
    }
  }

  return (
    <div
      className={`pg rd pg-mode-${mode}${night ? ' pg-night' : ''}${dim ? ' pg-dim' : ''}${reader.focus ? ' rd-focus' : ''}${reader.cursor === 'glow' ? ' rd-glow' : ''}`}
      data-paper={paper}
      data-edges={reader.edges}
      style={reader.ink === 'std' ? undefined : { ['--paper-ink' as string]: ink }}
    >
      <i className="edge" aria-hidden="true" />
      <TopPill
        {...where(front || shownPage)}
        aim={aim}
        open={picker === 'open'}
        still={listening}
        warn={totalMistakes > 0 && mode === 'hifz' && recited > 0}
        onClick={() => {
          closePanel()
          setPicker((p) => (p === 'open' ? 'closing' : 'open'))
        }}
        onSlide={(dx, phase) => {
          hand.current.dx = dx
          hand.current.live = phase !== 'up'
          hand.current.late = phase === 'up' && !hand.current.tell
          if (phase === 'down') {
            closePanel()
            setPicker('open')
          }
          hand.current.tell?.(dx, phase)
        }}
      />
      {glow > 0 && <i key={glow} className="pg-glow" aria-hidden="true" onAnimationEnd={() => setGlow(0)} />}
      {zoom && (
        <button className="pg-zoom pglass" style={{ left: zoom.x, top: zoom.y }} onClick={() => setZoom(null)} aria-label="Close">
          <span dir="rtl">{zoom.text}</span>
        </button>
      )}
      <div
        ref={pageEl} data-said={(player.playing && followKey) || undefined}
        className={`rd-page pg-page${facing ? ' pg-spread' : ''}${trail ? ' pg-follow' : ''}${printed || own ? ' rd-print' : ' rd-long'}`}
        dir={facing ? 'rtl' : undefined}
        onPointerDown={(e) => {
          // A second finger: the first one's hold would open the ayah's card in the middle of a pinch.
          clearTimeout(holdTimer.current)
          swipe.current = { x: e.clientX, y: e.clientY }
          paging.down(e)
          wasBusy.current = panel === 'open' || !!why || !!ayah || !!zoom
          closePanel()
          setWhy(null)
          setAyah(null)
          const k = free ? (e.target as Element).closest('[data-k]')?.getAttribute('data-k') : null
          if (k) {
            const at = swipe.current
            const held = () => {
              if (!at || swipe.current !== at || at.far) return
              const [s, a] = k.split(':').map(Number)
              swipe.current = null
              paging.cancel()
              setCopied(false)
              setHigh(e.clientY > innerHeight * 0.5)
              setAyah({ s, a })
              haptic('medium')
            }
            // The finger's moves are told once a frame. On a phone whose frames come late the time was up before them, and a swipe was taken for a hold.
            holdTimer.current = window.setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(held)), 460)
          }
        }}
        onPointerMove={(e) => {
          const s = swipe.current
          paging.move(e)
          if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) {
            s.far = true
            clearTimeout(holdTimer.current)
          }
        }}
        onPointerCancel={() => {
          clearTimeout(holdTimer.current)
          if (swipe.current) swipe.current.far = true
          paging.cancel()
        }}
        onPointerUp={(e) => {
          clearTimeout(holdTimer.current)
          const s = swipe.current
          swipe.current = null
          if (paging.up(e) || !s) return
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
              setRepeat(null)
              player.seek(seekFor(startOf.get(k)!))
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
          else if (mode === 'hifz' && !(e.target as Element).closest('.rp-mistake, .rp-harakat, .rp-saved')) nextWord()
        }}
      >
        {/* The printed page may come before the layout: with the lines still there it lay below them, off the screen. */}
        {!lines && !(printed && drawn) && (
          <div className="pg-skel" aria-label="Loading the page" role="status">
            {Array.from({ length: 15 }, (_, i) => (
              <i key={i} style={{ animationDelay: `${i * 40}ms` }} />
            ))}
          </div>
        )}
        {tv && layout && (
          <TranslationView key={wordy ? 'words' : 'ayahs'} layout={layout} page={page} jump={jump} bring={bring} size={reader.verseSize} meaning={translated ? meaning : ''} current={current} ayahNow={ayahLit} onPage={onScrolled} onMenu={onMenu} heading={heading} draw={wordy ? drawWords : undefined} taj={taj} />
        )}
        {verses && (
          <Verses
            ayahs={verses}
            size={standIn ? VERSE_SIZES[0] : reader.verseSize}
            marks={pageMarks}
            shown={peek ? null : shownAll}
            current={current}
            trail={trail}
            ayahNow={ayahLit}
            meaning={translated ? meaning : ''}
            // In Hifz the meaning is the cue the ayah is recalled from, so it stays while the words are hidden.
            cue={translated}
            taj={taj}
            heading={heading}
            onWord={mode === 'read' ? undefined : onWord}
          />
        )}
        {wordy && !tv && !large && qfN && (
          <WordsPage n={qfN} size={reader.verseSize} ink={ink} bg={bg} dim={dim} tajweed={script === 'tajweed'} current={current} ayahNow={ayahLit} trail={trail} marks={pageMarks} shown={peek ? null : shownAll} onWord={onWord} />
        )}
        {/* With the pages either side of it, as the printed one has: a swipe brought in blank paper. */}
        {own &&
          Array.from({ length: 3 + Math.abs(by) }, (_, i) => Math.min(0, by) - 1 + i).map((side) => {
            const n = page + side
            const l = layout?.pages[n - 1]
            if (!l) return null
            return side ? (
              <OwnPage key={n} n={n} side={side} page={l} basmala={basmala} shown={mode === 'hifz' ? COVERED : null} />
            ) : (
              <OwnPage key={n} n={n} page={l} basmala={basmala} current={current} ayahNow={ayahLit} trail={trail} marks={pageMarks} shown={peek ? null : shownAll} onWord={mode === 'read' ? undefined : onWord} quick={mode !== 'read'} />
            )
          })}
        {/* Keyed by page, so a page turned to, or across the spine, only changes its part and does not load again. */}
        {leaves.map(({ n, side, held }) =>
            held ? (
              <QfPage key={`${qfEd ?? 'v4'}-${n}`} n={n} {...print} {...ASIDE} held shown={mode === 'hifz' ? COVERED : null} />
            ) : n === qfN ? (
              <QfPage key={`${qfEd}-${n}`} n={n} {...print} trail={trail} marks={pageMarks} shown={peek ? null : shownAll} onWord={mode === 'read' ? undefined : onWord} />
            ) : (
              <QfPage key={`${qfEd}-${n}`} n={n} {...print} {...(side && ASIDE)} side={side} shown={mode === 'hifz' ? COVERED : null} />
            ),
          )}
      </div>

      {why
        ? (lastCard.current = (() => {
          const old = pageMarks[why] === 'saved' ? mistakes().find((m) => why.startsWith(`${m.ref}:`)) : undefined
          const w = old ? { kind: 'saved' as const, heard: '' } : whyOf(why)
          const run = runOf(why)
          const title = WHY[w.kind][run.length > 1 ? 1 : 0]
          const clip = 'clip' in w ? w.clip : undefined
          const place = (k: string) => Number(k.split(':')[2])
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
                <b>
                  {title} <Beta />
                </b>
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
                  <span key={k} className={run.includes(k) ? `pg-why-${pageMarks[k]}` : undefined}>
                    {shownAll && !shownAll.has(k) ? '…' : text.get(k)}{' '}
                  </span>
                ))}
                {to < ayah.length && '…'}
              </p>
              {old && <p className="pg-why-heard">{t('Read correctly {n} of {of} times', { n: old.right.length, of: TIMES })}</p>}
              {'vowel' in w && w.vowel && <p className="pg-why-heard">{w.vowel}</p>}
              {w.heard && (
                <p className="pg-why-heard">
                  Heard: <span dir="rtl" lang="ar">{w.heard}</span>
                </p>
              )}
              {w.kind !== 'away' && (
                <OwnVoice key={why} clip={clip} kept={old ? why : undefined} playing={player.playing && !!repeat?.stop} onHear={() => hear(`${sa}:${aa}`, [place(run[0]), place(run[run.length - 1])])} onStop={() => player.toggle()} />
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
                  data-tick=""
                  onClick={() => {
                    const key = `${ayah.s}:${ayah.a}`
                    const on = layout ? layout.pages.findIndex((lines) => lines.some((l) => l.w.some((w) => w[1]?.startsWith(`${key}:`)))) + 1 : 0
                    toggleBookmark(on || page, key)
                    // Home opens on it, wherever it was marked from.
                    lsPut(LAST_READ_KEY, String(on || page))
                    haptic('success')
                    setAyah(null)
                  }}
                >
                  {marked.some((b) => sameMark(b, page, `${ayah.s}:${ayah.a}`)) ? t('Remove bookmark') : t('Bookmark')}
                </button>
                {mode === 'read' && (
                  <button
                    className="press"
                    onClick={() => {
                      void stoppedAt(`${ayah.s}:${ayah.a}`).then((next) => {
                        pointAt(next)
                        setMended(t('Next time you start from {ref}', { ref: next }))
                        haptic('success')
                      })
                      setAyah(null)
                    }}
                  >
                    {t('I stopped here')}
                  </button>
                )}
                <button
                  className="press"
                  onClick={() => {
                    setTafsirOf(ayah)
                    setAyah(null)
                  }}
                >
                  {t('Tafsir')}
                </button>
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
                  const to = ayahStarts[i + 1]?.at ?? long * 1000 - 250
                  return (
                    <>
                      <button
                        className="press"
                        onClick={() => {
                          setRepeat(null)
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
                <a className="press" href={`#/2/ayah/${ayah.s}/${ayah.a}`}>
                  {t('Every Ramadan')}
                </a>
                {'share' in navigator && (
                  <button className="press" onClick={() => void navigator.share({ text: full }).catch(() => {})}>
                    Share
                  </button>
                )}
              </div>
            </div>
          )
        })()}

      {tafsir && <TafsirSheet s={tafsir.s} a={tafsir.a} textOf={(a) => ayahsOfSurah(layout, tafsir.s).find((x) => x.ayah === a)?.text ?? ''} onClose={() => setTafsirOf(null)} />}

      {goTo && <GoTo page={page} route={route} ink={ink} bg={bg} dim={dim} onClose={() => setGoTo(false)} onGo={() => (setBack(page), mode === 'read' && followKey && player.playing && detach())} />}

      {back !== null && back !== page && picker === 'closed' && !goTo && (
        <RdGlass className="rd-back">
          <button onClick={() => (setBack(null), goPage(back))}>{t('Back to page {n}', { n: back })}</button>
        </RdGlass>
      )}
      {picker !== 'closed' && (
        <Picker
          page={page}
          ink={ink}
          bg={bg}
          dim={dim}
          marked={marked.filter((b) => !b.ayah).map((b) => b.page)}
          hand={hand}
          closing={picker === 'closing'}
          onMark={toggleBookmark}
          onList={() => {
            setPicker('closed')
            setGoTo(true)
          }}
          onGo={(p) => {
            setPicker('closing')
            if (Math.abs(p - page) > 1) setBack(page)
            if (p !== page) goPage(p)
          }}
          onGone={() => setPicker('closed')}
        />
      )}
      {panel !== 'closed' && (
        <Card
          word={layout?.pages[214].flatMap((l) => l.w).find((w) => w[1] === '10:57:5')?.[0] ?? ''}
          paper={paper}
          auto={auto}
          setPaper={(p) => {
            lsPut(PAPER_KEY, p)
            setAuto(p === 'auto')
            if (p !== 'auto') setPaper(p)
          }}
          meaning={meaning}
          colours={colours}
          setColours={(on) => {
            lsPut(COLOURS_KEY, on ? '1' : '0')
            setColours(on)
          }}
          hifz={mode === 'hifz'}
          setHifz={(on) => {
            came.current = false
            slid()
            replaceHash(`#/2/${on ? 'hifz' : 'mushaf'}/${page}`)
          }}
          closing={panel === 'closing'}
          onStartOver={
            mode !== 'read' && (recited > 0 || keys.some((k) => shown.has(k)))
              ? () => {
                  startOver()
                  closePanel()
                }
              : undefined
          }
          onClose={closePanel}
          onGone={() => setPanel('closed')}
        />
      )}

      {mode === 'hifz' && <HifzBeta />}
      <footer className={`rd-bar${listening ? ' listening' : ''}`}>
        {warning || quietNote ? (
          <RdGlass className={`rd-toast${warning ? ' warn' : ''}`} role={warning ? 'alert' : 'status'}>
            {warning || quietNote}
          </RdGlass>
        ) : (
          mode === 'read' &&
          detached &&
          followKey &&
          player.now &&
          !keys.includes(followKey) && (
            <RdGlass className="rd-toast">
              <button
                onClick={() => {
                  rejoin.current()
                }}
              >
                {t('Back to {name}', { name: player.now.reciter.nameEn })}
              </button>
            </RdGlass>
          )
        )}
        {!listening && (
          <>
            <RdGlass round>
              <a href="#/2" aria-label={t('Home')}>
                {Icon.home}
              </a>
            </RdGlass>
            <RdGlass className="rd-tools">
              {mode === 'hifz' ? (
                <button
                  className={peek ? 'on' : ''}
                  aria-label={t('Hold to see the page')}
                  data-hold=""
                  aria-pressed={peek}
                  onPointerDown={(e) => {
                    // The iPhone shell's own press has no pointer to hold on to.
                    if (e.isTrusted) e.currentTarget.setPointerCapture(e.pointerId)
                    setPeek(true)
                  }}
                  onPointerUp={() => setPeek(false)}
                  onPointerCancel={() => setPeek(false)}
                  onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setPeek(true)}
                  onKeyUp={() => setPeek(false)}
                  onBlur={() => setPeek(false)}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {Icon.eye}
                </button>
              ) : reading ? null : (
                <button aria-label={t('View: {name}. Change it', { name: t(translated ? 'Translation' : wordy ? 'Words' : 'Reading') })} onClick={() => swapView(() => setReader({ view: translated ? 'words' : wordy ? 'page' : 'translation' }))}>
                  <span key={reader.view}>{translated ? Icon.translation : wordy ? Icon.words : Icon.page}</span>
                </button>
              )}
              {mode === 'read' && (
                <button className="rd-list" aria-label={t('Surahs')} onClick={() => (closePanel(), setPicker('closed'), setGoTo(true))}>
                  {Icon.surahs}
                </button>
              )}
              <button className={panel === 'open' ? 'on' : ''} aria-label={t('Reading settings')} aria-expanded={panel === 'open'} onClick={() => (setPicker((p) => (p === 'open' ? 'closing' : p)), setPanel((p) => (p === 'open' ? 'closing' : 'open')))}>
                {Icon.sliders}
              </button>
            </RdGlass>
          </>
        )}
        {/* One pill, listening or not: its button slides across, and it glides to the middle as the others go. */}
        <ListenPill
          key="pill"
          className={listening ? '' : 'rd-recite'}
          on={listening}
          busy={voice.phase === 'loading' && mode !== 'read'}
          onToggle={() => {
            if (voice.phase !== 'loading' || voice.stored || mode === 'read') recite()
          }}
          flowRef={(el) => (voice.levelEl.current = el)}
        />
        {/* Whenever something plays, in Recite too: it is what the now-playing bar turns into (ios/, IslandLayer). */}
        {!listening && player.now && (
          <RdGlass round>
            <button data-play="" onClick={player.toggle} aria-label={player.playing ? t('Pause') : t('Play')}>
              {player.playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
            </button>
          </RdGlass>
        )}
      </footer>
      {summary && mode !== 'read' && (
        <div className="rd-card" role="dialog" aria-label="This session">
          <h2>
            {mode === 'hifz' ? t('{n}% right', { n: accuracy }) : t('This session')} <Beta />
          </h2>
          <p>
            {pages} {pages === 1 ? 'page' : 'pages'}, {totalWords} words, {mode === 'hifz' ? `${totalMistakes} ${totalMistakes === 1 ? 'mistake' : 'mistakes'}, ` : ''}{Math.max(1, Math.round(listened.current.ms / 60000))} min.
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
          <button
            className="rd-main press"
            onClick={() => {
              setSummary(false)
              leave()
            }}
          >
            {t('Done')}
          </button>
        </div>
      )}
    </div>
  )
}
