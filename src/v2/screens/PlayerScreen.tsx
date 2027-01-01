import { t, useLang } from '../words'
import { meaningOf } from '../offline'
import { ScrubLens } from '../Lens'
import { playTime, usePlayTime } from '../playTime'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { haptic } from '../../native/shell'
import { PLACES, type Place } from '../../catalog/mosques'
import type { Reciter } from '../../catalog/types'
import { loadLayout, loadSurahTimings, pageForKey, wordsOfSurah, type Timings } from '../../mushaf/data'
import { readingFamily, readingOf, readingSurah } from '../../mushaf/readings'
import { loadTranslation, type TranslationText } from '../../mushaf/translations'
import { lsKey, lsPut } from '../../storage/ns'
import { AyahStage, ayahAt, settled, startOf, type Verses } from '../AyahStage'
import { Playback, type Again } from '../Playback'
import { useReader } from '../readerPrefs'
import { useAwake } from '../awake'
import { buildView, surahMeta } from '../../catalog/load'
import { searchSurahs } from '../../catalog/search'
import { ask } from '../ask'
import { cancelDownload, removeDownload, startDownload, useDownload } from '../downloads'
import { Glass } from '../glass'
import { profileOf } from '../haramain'
import { imamFile } from '../salah'
import { qfPageOf } from '../qf'
import { PlayerArt } from '../PlayerArt'
import { lengthsOf } from '../rose'
import { isPrayer, prayerName } from '../salah'
import { Chevron, FitAr, ceYear, fmt, go, meta, PauseIcon, PlayIcon, placeOf, plainAr, yearOf, type Now, type Player, type Sleep } from './common'
import { usePhotos } from './Find'
import { Sheet } from '../Sheet'
import { grabRange, usePullDown, useSwipe } from '../swipe'
import '../player.css'

/** Asked until it comes: a slip of the network left the player without its words for the whole surah. */
function untilHad<T>(get: () => Promise<T>, got: (x: T) => void): () => void {
  let live = true
  let wait = 1000
  let id = 0
  const ask = () => {
    get().then(
      (x) => void (live && got(x)),
      () => void (live && ((id = window.setTimeout(ask, wait)), (wait = Math.min(30000, wait * 2)))),
    )
  }
  ask()
  return () => {
    live = false
    clearTimeout(id)
  }
}

/**
 * This recording's times for the surah (ms), where it is timed, whether they are of its words, and the words it recites: the
 * page's own, or those of its reading (Warsh, Qalun...), never Hafs under another reading.
 */
function useVerses(reciter: Reciter, surah: number) {
  const { id } = reciter
  const reading = readingOf(reciter)
  const other = !!reciter.riwayah && !reading
  const [timings, setTimings] = useState<Timings | null>(null)
  const [words, setWords] = useState<string[][] | null>(null)
  useEffect(() => {
    setTimings(null)
    return untilHad(() => loadSurahTimings(id, surah), setTimings)
  }, [id, surah])
  useEffect(() => {
    setWords(null)
    if (!surah) return
    return untilHad(() => (reading ? readingSurah(reading, surah) : loadLayout().then((l) => wordsOfSurah(l, surah))), setWords)
  }, [reading, surah])
  return {
    verses: (timings?.surahs[String(surah)] as Verses | undefined) ?? null,
    byWord: timings?.granularity === 'word' && !timings.byAyah?.includes(surah),
    words,
    /** What may be shown as what is being said. */
    said: other ? null : words,
    family: reading ? readingFamily(reading) : undefined,
    reading,
  }
}

/** The translation under the ayah in the player: asked for, and kept on this device. */
const MEANING = lsKey('v2-player-meaning')
function useMeaning(surah: number, can: boolean) {
  const [on, set] = useState(() => localStorage.getItem(MEANING) === '1')
  const [text, setText] = useState<TranslationText | null>(null)
  const lang = useLang()
  const { meaning } = useReader()
  const id = meaningOf(meaning, lang)
  useEffect(() => {
    if (!on || !can) return
    let live = true
    void loadTranslation(id).then((x) => live && setText(x))
    return () => void (live = false)
  }, [on, can, id])
  return { on: can ? on : null, set: (x: boolean) => (set(x), lsPut(MEANING, x ? '1' : '0')), text: on && can ? text?.[String(surah)] : null }
}

/**
 * A Haramain recording's own picture: the mosque, who led it, and when.
 * A daily prayer's id carries its mosque, prayer and date; a Ramadan's id its mosque and year (night prayers).
 */
function haramainOf(now: Now) {
  const id = now.reciter.id
  const m = /^salah-(makkah|madinah)-([a-z]+)-(\d{4}-\d\d-\d\d)/.exec(id)
  const place = (m ? m[1] : placeOf(id)) as Place | null
  if (!place) return null
  const date = m && new Date(`${m[3]}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  const slug = now.view.voiceId ? profileOf(now.view.voiceId) : null
  return {
    place,
    city: place === 'makkah' ? ('mk' as const) : ('md' as const),
    label: m ? `${prayerName(m[2])} · ${date}` : `Ramadan ${yearOf(id)}`,
    photo: slug ? imamFile(slug) : m ? (now.reciter.photo ?? null) : now.view.voicePhoto,
  }
}

const sleepLabel = (s: Sleep) => (!s ? 'Sleep' : s.kind === 'surah' ? 'Surah end' : `${Math.max(1, Math.ceil((s.until - Date.now()) / 60_000))} min`)

/** The page of the Mushaf an ayah begins on. */
const pageSaid = (surah: number, ayah: number) => {
  const key = `${surah}:${ayah}:1`
  return pageForKey(key)
    .then((p) => (p ? qfPageOf('v4', key, p) : p))
    .catch(() => null)
}

export function PlayerScreen({ player, pageOf, reciters }: { player: Player; pageOf: (surah: number) => number | null; reciters: Reciter[] }) {
  const { now, playing } = player
  const time = usePlayTime()
  // The keyboard, for the website: space plays and pauses, the arrows go to the previous and next surah, and
  // with Shift they skip 10 s. Not while typing, and not with Ctrl, Alt or Cmd (the browser's own shortcuts).
  const keys = useRef(player)
  keys.current = player
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const p = keys.current
      const t = e.target as HTMLElement | null
      if (!p.now || e.ctrlKey || e.metaKey || e.altKey || t?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === ' ' && !t?.closest('button, a')) {
        e.preventDefault()
        p.toggle()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const back = e.key === 'ArrowLeft'
        e.preventDefault()
        if (e.shiftKey) p.seek(Math.max(0, Math.min(playTime().d || 0, playTime().t + (back ? -10 : 10))))
        else {
          const to = back ? p.near.prev : p.near.next
          if (to) void p.play(p.now.reciter, to.surah)
        }
      }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])
  if (!now) {
    return (
      <div className="pl pl-empty">
        <a className="pl-close press" href="#/2" aria-label="Close player">
          <Chevron dir="down" />
        </a>
        <div className="pl-empty-body">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
            <rect x="3" y="14" width="4" height="6" rx="1.5" />
            <rect x="17" y="14" width="4" height="6" rx="1.5" />
          </svg>
          <h1>Nothing playing</h1>
          <p>Choose a Ramadan from the Haramain, or a studio recitation.</p>
          <a className="pl-empty-go press" href="#/2/library/makkah">
            Taraweeh from Makkah
          </a>
          <a className="pl-empty-alt press" href="#/2/library/studio">
            Studio recordings
          </a>
        </div>
      </div>
    )
  }
  const place = placeOf(now.reciter.id)
  const year = yearOf(now.reciter.id)
  const ce = ceYear(now.reciter)
  const p = time.d ? Math.min(1, time.t / time.d) : 0
  const page = pageOf(now.view.surah)
  return <Playing player={player} page={page} place={place} year={year} ce={ce} p={p} reciters={reciters} />
}

function Playing({ player, page, place, ce, p, reciters }: { player: Player; page: number | null; place: ReturnType<typeof placeOf>; year: number | null; ce: ReturnType<typeof ceYear>; p: number; reciters: Reciter[] }) {
  const now = player.now!
  const { playing } = player
  const raw = usePlayTime()
  /** The place last asked for, in ms. */
  const asked = useRef(-1)
  const seek = useCallback((to: number) => {
    asked.current = to * 1000
    player.seek(to)
  }, [player.seek])
  const clock = useCallback(() => settled(player.clock() * 1000, asked.current) / 1000, [player.clock])
  const time = { ...raw, t: settled(raw.t * 1000, asked.current) / 1000 }
  const { verses, byWord, words, said: text, family, reading } = useVerses(now.reciter, now.view.surah)
  const meaning = useMeaning(now.view.surah, !!verses && !!text && !reading)
  const [how, setHow] = useState(false)
  // Followed on the screen, the phone stays lit, as on a page; not for someone falling asleep to it.
  useAwake(useReader().awake && playing && !!verses && !!text && !player.sleep)
  const [drag, setDrag] = useState<number | null>(null)
  /** The knob follows the finger; the sound may take a moment to be there. */
  const along = drag !== null && time.d ? Math.min(1, drag / time.d) : p
  const [queue, setQueue] = useState(false)
  const [voices, setVoices] = useState(false)
  const hp = haramainOf(now)
  const photos = usePhotos()
  const cur = verses ? ayahAt(verses, time.t * 1000) : 0
  /** The page being recited. Opened at the surah's first, the reader showed that one, then slid on to this as its bars came. */
  const [said, setSaid] = useState<{ surah: number; page: number } | null>(null)
  useEffect(() => {
    let live = true
    const surah = now.view.surah
    if (cur) void pageSaid(surah, cur).then((p) => live && p && setSaid({ surah, page: p }))
    return () => void (live = false)
  }, [now.view.surah, cur])
  // Ayahs gone over again (timed recordings only). Read from the audio clock every 50 ms, not the ~4 Hz time,
  // so the jump back lands before the next ayah's first word. Moving away (a seek, another surah) ends it.
  const [rep, setRep] = useState<Again | null>(null)
  const moved = useRef(0)
  useEffect(() => setRep(null), [now.reciter.id, now.view.surah])
  const last = verses?.length ? verses[verses.length - 1][0] : 0
  useEffect(() => {
    if (!rep || !verses) return
    const s = startOf(verses, rep.from)
    const e = startOf(verses, rep.to + 1) ?? (time.d ? time.d * 1000 - 250 : null)
    if (s === null || e === null) return
    const id = setInterval(() => {
      const ms = clock() * 1000
      // Just asked to go there, a slow recording still gives the place it was at.
      if (ms < s - 1500 || ms > e + 1500) return Date.now() - moved.current > 4000 ? setRep(null) : undefined
      // Nor is the same end counted twice while it goes back.
      if (ms < e - 60 || Date.now() - moved.current < 400) return
      if (rep.times && rep.done + 1 >= rep.times) return setRep(null)
      moved.current = Date.now()
      seek(s / 1000 + 0.02)
      setRep({ ...rep, done: rep.done + 1 })
    }, 50)
    return () => clearInterval(id)
  }, [rep, verses, time.d > 0])
  /** What is asked for from elsewhere in the surah begins at its first ayah. */
  const again = (x: Again | null) => {
    if (x && verses && (cur < x.from || cur > x.to)) {
      const s = startOf(verses, x.from)
      moved.current = Date.now()
      if (s !== null) seek(s / 1000 + 0.02)
    }
    setRep(x)
  }
  const repeatLabel = rep ? (rep.to > rep.from ? `${rep.from}–${rep.to}` : rep.times ? `Ayah ${rep.done + 1}/${rep.times}` : `Ayah ${rep.from}`) : player.loop ? 'Surah' : 'Repeat'
  /** One ayah back or on. Back goes first to the start of the one being read, as a song's button does. */
  const step = (d: 1 | -1) => {
    if (!verses) return
    const ms = clock() * 1000
    const a = ayahAt(verses, ms)
    const s = startOf(verses, a)
    const to = d > 0 ? a + 1 : s !== null && ms - s > 2500 ? a : a - 1
    const at = startOf(verses, Math.max(verses[0][0], to))
    if (at === null) return
    haptic('selection')
    seek(at / 1000 + 0.02)
  }
  const swipe = useSwipe((d) => {
    const to = d < 0 ? player.near.next : player.near.prev
    if (to) void player.play(now.reciter, to.surah)
    return !!to
  })
  // A studio surah is drawn from its ayahs. With its times known, each is as wide as it is long in this recording.
  const whole = Math.round(time.d)
  const long = useMemo(() => {
    const texts = hp || !words ? [] : words.map((x) => x.join(' '))
    return lengthsOf(texts, verses, whole)
  }, [!hp, words, verses, whole])
  const [bare, setBare] = useState(false)
  /** The ayah under a finger that goes round the drawing. */
  const [find, setFind] = useState(0)
  const close = () => (history.length > 1 ? history.back() : go(''))
  const pull = usePullDown(close)
  const dragA = drag !== null && verses ? ayahAt(verses, drag * 1000) : 0
  const dragText = dragA ? text?.[dragA - 1] : null
  return (
    <div className={`pl${verses && text ? ' timed' : ''}${bare ? ' bare' : ''}`} {...pull}>
      <div className="pl-top">
        <Glass className="g-round pl-round">
          <button className="press" onClick={close} aria-label="Close player">
            <Chevron dir="down" />
          </button>
        </Glass>
        <span className="pl-where">
          {hp ? (hp.place === 'makkah' ? 'Masjid Al Haram' : 'Masjid An Nabawi') : (now.reciter.tagEn ?? 'Studio')}
          <small className={find ? 'on' : ''}>{find ? `Ayah ${find}` : hp ? hp.label : `Surah ${now.view.surah}`}</small>
        </span>
        {isPrayer(now.reciter.id) ? <span className="pl-spacer" /> : <SaveButton now={now} />}
      </div>
      <PlayerArt player={player} city={hp?.city ?? null} long={long} verses={verses} bare={bare} onSeek={seek} onBare={() => setBare(!bare)} onFind={setFind} dragging={swipe.dir !== 0} pull={swipe.handlers}>
        {swipe.dir !== 0 && (
          <span className={`pl-peek ${swipe.dir < 0 ? 'next' : 'prev'}`} aria-hidden="true">
            {(swipe.dir < 0 ? player.near.next : player.near.prev)?.name ?? (swipe.dir < 0 ? 'Last surah' : 'First surah')}
          </span>
        )}
        {!hp && (
          <span className="pl-art-ar" dir="rtl">
            <FitAr text={plainAr(now.view.name)} />
          </span>
        )}
      </PlayerArt>
      {verses && text && <AyahStage key={`${now.reciter.id}:${now.view.surah}`} player={{ clock, playing }} verses={verses} byWord={byWord} words={text} family={family} meaning={meaning.text} bare={bare} onSeek={seek} />}
      <div className="pl-body">
        <div className="pl-id">
          {hp?.photo && photos && (
            <span className="hr-arch" aria-hidden="true">
              <img src={import.meta.env.BASE_URL + hp.photo} alt="" decoding="async" />
            </span>
          )}
          <div>
            <h1>{now.view.nameEn}</h1>
            <p>
              {place ? (now.view.voiceEn ?? PLACES.find((x) => x.place === place)!.en) : now.reciter.nameEn}
              {place && ce ? ` · Ramadan ${ce}` : ''}
            </p>
          </div>
        </div>
        {player.error && <p className="pl-error">{player.error}</p>}
        <label className="pl-scrub" style={{ ['--p' as string]: along }} onPointerDown={(e) => grabRange(e.nativeEvent, e.currentTarget, () => setDrag(Math.floor(time.t)), () => setDrag(null))}>
          <span className="pl-track" data-track="" aria-hidden="true">
            <i />
            <span className="pl-at">
              <b data-knob="" />
            </span>
          </span>
          {drag !== null && dragA > 0 && (
            <span className="pl-drag" style={{ ['--x' as string]: time.d ? drag / time.d : 0 }} aria-hidden="true">
              <b>Ayah {dragA}</b>
              {dragText && (
                <span dir="rtl" lang="ar" style={family ? { fontFamily: family } : undefined}>
                  {dragText.slice(0, 3).join(' ')}…
                </span>
              )}
            </span>
          )}
          <input
            type="range"
            min={0}
            max={time.d || 0}
            step={1}
            // Whole seconds, as the slider keeps them: given 5.37 it held 5, and took its own rounding for a choice on letting go.
            value={Math.floor(Math.min(drag ?? time.t, time.d || 0))}
            onChange={(e) => {
              seek(Number(e.target.value))
              if (drag !== null) {
                const to = Number(e.target.value)
                // A tick as each ayah passes under the thumb.
                if (verses && ayahAt(verses, to * 1000) !== dragA) haptic('selection')
                setDrag(to)
              }
            }}
            onPointerDown={(e) => setDrag(Number(e.currentTarget.value))}
            onPointerUp={() => setDrag(null)}
            onPointerCancel={() => setDrag(null)}
            onBlur={() => setDrag(null)}
            aria-label="Position"
            aria-valuetext={`${fmt(time.t)} of ${fmt(time.d)}${verses ? `, ayah ${ayahAt(verses, time.t * 1000) || 1}` : ''}`}
          />
          <ScrubLens />
        </label>
        <div className="pl-times">
          <span>{fmt(time.t)}</span>
          {verses && cur > 0 && (
            <span className="pl-step" role="group" aria-label="Ayah">
              <button className="press" onClick={() => step(-1)} aria-label="Previous ayah">
                <Step d="M14 6.5 8.5 12l5.5 5.5" />
              </button>
              <span className="pl-ayah-n">{`Ayah ${cur}`}</span>
              <button className="press" onClick={() => step(1)} disabled={cur >= last} aria-label="Next ayah">
                <Step d="M10 6.5 15.5 12 10 17.5" />
              </button>
            </span>
          )}
          <span>−{fmt(time.d - time.t)}</span>
        </div>
        <div className="pl-controls">
          <Glass className="pl-pair">
            <SurahArrow dir="prev" to={player.near.prev} onGo={(n) => void player.play(now.reciter, n)} />
            <button className="pl-skip press" onClick={() => seek(Math.max(0, time.t - 10))} aria-label="Back 10 seconds">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
              </svg>
            </button>
          </Glass>
          <Glass className="g-round g-main pl-go">
            <button className="pl-play press" onClick={player.toggle} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? <PauseIcon size={30} w={4.2} /> : <PlayIcon size={30} />}
            </button>
          </Glass>
          <Glass className="pl-pair">
            <button className="pl-skip press" onClick={() => seek(Math.min(time.d, time.t + 10))} aria-label="Forward 10 seconds">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4" />
              </svg>
            </button>
            <SurahArrow dir="next" to={player.near.next} onGo={(n) => void player.play(now.reciter, n)} />
          </Glass>
        </div>
      </div>
      <Glass radius={30} className="pl-bar">
        <button className="press" onClick={() => setHow(true)} aria-haspopup="dialog" aria-label={`Playback speed, ${player.rate}×`}>
          {player.rate}×
        </button>
        {now.view.surah ? (
          <button className="press" onClick={() => setVoices(true)} aria-label="Hear this surah from another imam">
            Voices
          </button>
        ) : (
          <a className="press" href={`#/2/salah/${/(\d{4}-\d\d-\d\d)-(\d+)$/.exec(now.reciter.id)?.slice(1).join('/')}`}>
            Watch
          </a>
        )}
        {page ? (
          <a className={`press${verses ? ' pl-lit' : ''}`} href={`#/2/mushaf/${said?.surah === now.view.surah ? said.page : page}`} onClick={async (e) => {
            // Tapped before that page is known: it waits, where it opened the surah's first page.
            if (!cur || said?.surah === now.view.surah) return
            e.preventDefault()
            location.hash = `#/2/mushaf/${(await pageSaid(now.view.surah, cur)) ?? page}`
          }}>
            Read
          </a>
        ) : (
          <span />
        )}
        <button
          className={`press${player.loop || rep ? ' on' : ''}`}
          onClick={() => setHow(true)}
          aria-haspopup="dialog"
          aria-label={rep ? (rep.to > rep.from ? `Repeating ayahs ${rep.from} to ${rep.to}` : rep.times ? `Repeating ayah ${rep.from}, ${rep.done + 1} of ${rep.times}` : `Repeating ayah ${rep.from}`) : player.loop ? 'Repeating the surah' : 'Repeat'}
        >
          {repeatLabel}
        </button>
        <button className={`press${player.sleep ? ' on' : ''}`} onClick={() => setHow(true)} aria-haspopup="dialog" aria-label={`Sleep timer: ${sleepLabel(player.sleep)}`}>
          {player.sleep?.kind === 'time' && (
            <i className="pl-candle" style={{ '--left': Math.max(0, Math.min(1, (player.sleep.until - Date.now()) / 60_000 / player.sleep.min)) } as CSSProperties} aria-hidden="true" />
          )}
          {sleepLabel(player.sleep)}
        </button>
        {!isPrayer(now.reciter.id) && (
          <button className={`press${player.asked.length ? ' on' : ''}`} onClick={() => setQueue(true)} aria-label="Surahs and what plays next">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.9" />
              <circle cx="12" cy="12" r="1.9" />
              <circle cx="19" cy="12" r="1.9" />
            </svg>
          </button>
        )}
      </Glass>
      {bare && <p className="pl-hint">Tap for the controls</p>}
      {how && <Playback player={player} ayahs={verses ? last : 0} ayah={cur} again={rep} setAgain={again} meaning={meaning.on} setMeaning={meaning.set} onClose={() => setHow(false)} />}
      {voices && <Voices now={now} reciters={reciters} ayah={cur} onClose={() => setVoices(false)} onPick={(r, at) => void player.play(r, now.view.surah, at)} />}
      {queue && <Queue player={player} place={!!place} onClose={() => setQueue(false)} />}
    </div>
  )
}

/** Every surah of this recording: a tap plays it, the button beside it puts it next. */
function Queue({ player, place, onClose }: { player: Player; place: boolean; onClose: () => void }) {
  const now = player.now!
  const { asked, setAsked } = player
  const [q, setQ] = useState('')
  const at = placeOf(now.reciter.id)
  const recorded = at && { place: at, year: yearOf(now.reciter.id) }
  const has = searchSurahs(buildView(now.reciter, surahMeta).filter((v) => v.released), q)
  const row = (x: (typeof has)[number]) => {
    const { nameEn } = x
    const at = asked.indexOf(x.surah)
    const on = x.surah === now.view.surah
    return (
      <li key={x.surah} className="pl-q">
        <button
          className="press"
          aria-current={on || undefined}
          onClick={() => {
            onClose()
            if (!on) void player.play(now.reciter, x.surah)
          }}
        >
          <span className="pl-queue-n">{x.surah}</span>
          <b>{nameEn}</b>
          {on ? <span>Playing</span> : x.voiceEn && place ? <span>{x.voiceEn}</span> : null}
        </button>
        {!on && (
          <button className="pl-q-next press" aria-pressed={at >= 0} aria-label={at >= 0 ? `Take ${nameEn} off the list` : `Play ${nameEn} next`} onClick={() => setAsked(at >= 0 ? asked.filter((n) => n !== x.surah) : [...asked, x.surah])}>
            {at >= 0 ? at + 1 : '+'}
          </button>
        )}
      </li>
    )
  }
  return (
    <Sheet label="Surahs and what plays next" onClose={onClose}>
      <h2 className="h-h2">Play next</h2>
      {asked.length > 0 ? (
        <ol className="pl-queue pl-asked" aria-label="Playing next, in this order">
          {asked.map((n, i) => (
            <li key={n} className="pl-q">
              <span className="pl-queue-n">{i + 1}</span>
              <b>{meta(n).nameEn}</b>
              <button className="pl-q-next press" disabled={i === 0} aria-label={`Move ${meta(n).nameEn} up`} onClick={() => setAsked([...asked.slice(0, i - 1), n, asked[i - 1], ...asked.slice(i + 1)])}>
                <Chevron dir="down" />
              </button>
              <button className="pl-q-next press" aria-label={`Take ${meta(n).nameEn} off the list`} onClick={() => setAsked(asked.filter((x) => x !== n))}>
                ×
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="h-sub">Tap a surah to play it now, or + to play it next.</p>
      )}
      <a className="pl-about press" href={place && recorded ? `#/2/ramadan/${recorded.place}/${recorded.year}` : `#/2/reciter/${now.reciter.id}`}>
        {place ? 'All of this Ramadan' : 'About this recording'}
      </a>
      <input className="sh-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Surah name or number" aria-label="Surah name or number" />
      <ol className="pl-queue">{has.map(row)}</ol>
    </Sheet>
  )
}

/** An arrow to the next ayah or back: a place in the recording, as on the bar above it, so not turned round for Arabic. */
const Step = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

/** Previous or next surah by this reciter; disabled, with the reason in its label, past either end of what he released. */
function SurahArrow({ dir, to, onGo }: { dir: 'prev' | 'next'; to: { surah: number; name: string } | null; onGo: (surah: number) => void }) {
  const label = to ? `${dir === 'prev' ? 'Previous' : 'Next'} surah: ${to.name}` : dir === 'prev' ? 'No earlier surah from this reciter' : 'No later surah from this reciter'
  return (
    <button className="pl-surah press" disabled={!to} onClick={() => to && onGo(to.surah)} aria-label={label} title={label}>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={dir === 'next' ? { transform: 'scaleX(-1)' } : undefined}>
        <path d="M6 5h2v14H6zM20 5v14L9.5 12z" />
      </svg>
    </button>
  )
}

/**
 * "Hear this surah from another imam": every studio reciter and Ramadan with this surah. The ayah carries over
 * where both recordings are timed; otherwise the other one starts at the beginning.
 */
function Voices({ now, reciters, ayah, onClose, onPick }: { now: Now; reciters: Reciter[]; ayah: number; onClose: () => void; onPick: (r: Reciter, at: number) => void }) {
  const n = now.view.surah
  const has = (r: Reciter) => r.id !== now.reciter.id && r.surahs.some((x) => x.surah === n && x.url)
  const studio = reciters.filter((r) => has(r) && !placeOf(r.id)).sort((a, b) => a.nameEn.localeCompare(b.nameEn))
  const twice = new Set(studio.filter((r, i) => studio.findIndex((x) => x.nameEn === r.nameEn) !== i).map((r) => r.nameEn))
  const years = (pl: Place) => reciters.filter((r) => has(r) && placeOf(r.id) === pl).sort((a, b) => (yearOf(b.id) ?? 0) - (yearOf(a.id) ?? 0))
  const pick = async (r: Reciter) => {
    onClose()
    let at = 0
    if (ayah > 1) {
      const t = await loadSurahTimings(r.id, n).catch(() => null)
      const v = t?.surahs[String(n)] as Verses | undefined
      const s = v && startOf(v, ayah)
      if (s) at = s / 1000 + 0.02
    }
    onPick(r, at)
  }
  const row = (r: Reciter, label: string, sub?: string | null) => (
    <li key={r.id}>
      <button className="press" onClick={() => void pick(r)}>
        <b>{label}</b>
        {sub ? <span>{sub}</span> : null}
      </button>
    </li>
  )
  return (
    <Sheet label="Other voices" onClose={onClose}>
      <h2 className="h-h2">{`${meta(n).nameEn}, another voice`}</h2>
      <p className="h-sub">{ayah > 1 ? `From ayah ${ayah} where both recordings are timed, otherwise from the start.` : 'From the start.'}</p>
      {PLACES.map(({ place: pl, en }) => {
        const list = years(pl)
        return list.length ? (
          <section key={pl}>
            <h3 className="pl-voices-h">{en}</h3>
            <ol className="pl-queue">{list.map((r) => row(r, `Ramadan ${yearOf(r.id)}`, r.surahs.find((x) => x.surah === n)?.voiceEn))}</ol>
          </section>
        ) : null
      })}
      {studio.length > 0 && (
        <section>
          <h3 className="pl-voices-h">Studio</h3>
          <ol className="pl-queue">{studio.map((r) => row(r, r.nameEn, twice.has(r.nameEn) ? (r.mushafEn ?? r.mushaf) : null))}</ol>
        </section>
      )}
      <a className="sh-sheet-link press" href={`#/2/library/${n}`}>
        Every Ramadan of this surah
      </a>
    </Sheet>
  )
}

/** Save this surah for offline listening; tap again to stop, or to remove a saved copy. */
function SaveButton({ now }: { now: Now }) {
  const { id } = now.reciter
  const n = now.view.surah
  const dl = useDownload(id, n)
  const entry = now.reciter.surahs.find((x) => x.surah === n)
  const label =
    dl.kind === 'saved' ? 'Saved for offline. Tap to remove' : dl.kind === 'loading' ? t('Saving, {n}%. Tap to stop', { n: Math.round(dl.p * 100) }) : dl.kind === 'failed' ? `${t(dl.err)} ${t('Tap to try again')}` : 'Save for offline'
  const on = async () => {
    if (dl.kind === 'saved') {
      if (await ask(t('Remove the saved copy of this surah?'))) void removeDownload(id, n)
    } else if (dl.kind === 'loading') cancelDownload(id, n)
    else if (entry?.url) startDownload(id, n, entry.url, entry.bytes)
  }
  return (
    <Glass className={`g-round pl-round pl-save ${dl.kind}`}>
      <button className="press" onClick={on} disabled={dl.kind === 'checking' || !entry?.url} aria-label={label} title={label}>
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {dl.kind === 'loading' && <circle cx="13" cy="13" r="11" opacity="0.25" />}
          {dl.kind === 'loading' && <circle cx="13" cy="13" r="11" pathLength="1" strokeDasharray={`${dl.p} 1`} transform="rotate(-90 13 13)" />}
          {dl.kind === 'saved' ? <path d="M7.5 13.5l3.5 3.5 7.5-8" /> : dl.kind === 'loading' ? <rect x="10" y="10" width="6" height="6" rx="1" fill="currentColor" stroke="none" /> : <path d="M13 6v11M8.5 12.5 13 17l4.5-4.5M7 20.5h12" />}
        </svg>
      </button>
    </Glass>
  )
}
