import { t } from '../words'
import { ScrubLens } from '../Lens'
import { playTime, usePlayTime } from '../playTime'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { haptic } from '../../native/shell'
import { PLACES, type Place } from '../../catalog/mosques'
import type { Reciter } from '../../catalog/types'
import { ayahsOfSurah, loadLayout, loadSurahTimings, pageForKey, type Layout, type Timings } from '../../mushaf/data'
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

const RATES = [1, 1.25, 1.5, 0.75]

type Verses = [number, number[]][]

/** This recording's ayah starts for the surah (ms), where it is timed, and the page layout for the text. */
function useVerses(reciterId: string, surah: number): { verses: Verses | null; layout: Layout | null } {
  const [timings, setTimings] = useState<Timings | null>(null)
  const [layout, setLayout] = useState<Layout | null>(null)
  useEffect(() => {
    setTimings(null)
    void loadSurahTimings(reciterId, surah).then(setTimings, () => setTimings(null))
  }, [reciterId, surah])
  useEffect(() => {
    void loadLayout().then(setLayout, () => setLayout(null))
  }, [])
  return { verses: (timings?.surahs[String(surah)] as Verses | undefined) ?? null, layout }
}
/** The ayah sounding at `ms`: the last whose first word has started. */
const ayahAt = (verses: Verses, ms: number) => {
  let a = 0
  for (const [n, starts] of verses) if (starts[0] <= ms && n > a) a = n
  return a
}
const startOf = (verses: Verses, a: number) => verses.find(([n]) => n === a)?.[1][0] ?? null

/**
 * The ayah stage, where this recording is timed for this surah: the previous ayah fading upward, the current one
 * large, the next waiting dimmed below. A tap on one plays from it. The text is rebuilt from the page layout, never typed.
 */
function AyahStage({ verses, layout, surah, t, onSeek }: { verses: Verses; layout: Layout; surah: number; t: number; onSeek: (s: number) => void }) {
  const a = ayahAt(verses, t * 1000)
  const stage = useRef<HTMLDivElement>(null)
  // The whole ayah always shows. One too long for the stage has it to itself, then in smaller letters down to 18 px;
  // past that it scrolls with the reciter.
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => {
      const cur = el.querySelector<HTMLElement>('.cur .pl-ayah-text')
      if (!cur) return
      const over = () => el.scrollHeight > el.clientHeight + 1
      el.classList.remove('alone')
      cur.style.fontSize = ''
      if (over()) el.classList.add('alone')
      for (let px = parseFloat(getComputedStyle(cur).fontSize); over() && px > 18; ) cur.style.fontSize = `${(px = Math.max(18, px - 2))}px`
    }
    fit()
    document.fonts?.addEventListener?.('loadingdone', fit)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', fit)
    }
  }, [a, surah, layout])
  const from = a ? startOf(verses, a) : null
  const to = startOf(verses, a + 1) ?? playTime().d * 1000
  useEffect(() => {
    const el = stage.current
    const extra = el ? el.scrollHeight - el.clientHeight : 0
    // Half a screen ahead of the voice, so the line being read sits near the middle.
    if (el && extra > 1 && from !== null && to > from) {
      const at = ((t * 1000 - from) / (to - from)) * el.scrollHeight - el.clientHeight / 2
      el.scrollTo({ top: Math.min(extra, Math.max(0, at)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }
  }, [t, from, to])
  if (!a) return null
  const all = ayahsOfSurah(layout, surah)
  const row = (n: number, cls: string) => {
    const text = all.find((x) => x.ayah === n)?.text
    const at = startOf(verses, n)
    if (!text || at === null) return null
    return (
      <button key={n} className={`pl-ayah-line ${cls}`} onClick={() => onSeek(at / 1000 + 0.02)} aria-label={`Play from ayah ${n}`}>
        <span className="pl-ayah-text" dir="rtl" lang="ar">
          {text}
        </span>
      </button>
    )
  }
  return (
    <div className="pl-ayah" aria-live="off" ref={stage}>
      {row(a - 1, 'prev')}
      {row(a, 'cur')}
      {row(a + 1, 'next')}
      <span className="pl-ayah-n">Ayah {a}</span>
    </div>
  )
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

/** The full player, opened from the mini player. */
/** Off, end of this surah, then 15, 30 and 60 minutes, and round again. */
const nextSleep = (s: Sleep): Sleep =>
  !s ? { kind: 'surah' } : s.kind === 'surah' ? at(15) : s.min === 15 ? at(30) : s.min === 30 ? at(60) : null
const at = (min: number): Sleep => ({ kind: 'time', min, until: Date.now() + min * 60_000 })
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
  const time = usePlayTime()
  const { verses, layout } = useVerses(now.reciter.id, now.view.surah)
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
  // Repeat this ayah N times (timed recordings only). Read from the audio clock every 50 ms, not the ~4 Hz time,
  // so the jump back lands before the next ayah's first word. Moving away (a seek, another surah) ends it.
  const [rep, setRep] = useState<{ ayah: number; times: number; done: number } | null>(null)
  useEffect(() => setRep(null), [now.reciter.id, now.view.surah])
  useEffect(() => {
    if (!rep || !verses) return
    const s = startOf(verses, rep.ayah)
    const e = startOf(verses, rep.ayah + 1) ?? (time.d ? time.d * 1000 - 250 : null)
    if (s === null || e === null) return
    const id = setInterval(() => {
      const ms = player.clock() * 1000
      if (ms < s - 1500 || ms > e + 1500) return setRep(null)
      if (ms < e - 60) return
      if (rep.done + 1 >= rep.times) return setRep(null)
      player.seek(s / 1000 + 0.02)
      setRep({ ...rep, done: rep.done + 1 })
    }, 50)
    return () => clearInterval(id)
  }, [rep, verses, time.d > 0])
  const repeatNext = () => {
    if (rep) return setRep(rep.times === 3 ? { ...rep, times: 5 } : null)
    if (!player.loop) return player.setLoop(true)
    player.setLoop(false)
    if (cur) setRep({ ayah: cur, times: 3, done: 0 })
  }
  const repeatLabel = rep ? `Ayah ${rep.done + 1}/${rep.times}` : player.loop ? 'Surah' : 'Repeat'
  const swipe = useSwipe((d) => {
    const to = d < 0 ? player.near.next : player.near.prev
    if (to) void player.play(now.reciter, to.surah)
    return !!to
  })
  // A studio surah is drawn from its ayahs. With its times known, each is as wide as it is long in this recording.
  const whole = Math.round(time.d)
  const long = useMemo(() => {
    const texts = hp || !layout ? [] : ayahsOfSurah(layout, now.view.surah).map((x) => x.text)
    return lengthsOf(texts, verses, whole)
  }, [!hp, layout, now.view.surah, verses, whole])
  const [bare, setBare] = useState(false)
  /** The ayah under a finger that goes round the drawing. */
  const [find, setFind] = useState(0)
  const close = () => (history.length > 1 ? history.back() : go(''))
  const pull = usePullDown(close)
  const dragA = drag !== null && verses ? ayahAt(verses, drag * 1000) : 0
  const dragText = dragA && layout ? ayahsOfSurah(layout, now.view.surah).find((x) => x.ayah === dragA)?.text : null
  return (
    <div className={`pl${verses && layout ? ' timed' : ''}${bare ? ' bare' : ''}`} {...pull}>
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
      <PlayerArt player={player} city={hp?.city ?? null} long={long} verses={verses} bare={bare} onSeek={player.seek} onBare={() => setBare(!bare)} onFind={setFind} dragging={swipe.dir !== 0} pull={swipe.handlers}>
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
      {verses && layout && <AyahStage verses={verses} layout={layout} surah={now.view.surah} t={time.t} onSeek={player.seek} />}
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
                <span dir="rtl" lang="ar">
                  {dragText.split(' ').slice(0, 3).join(' ')}…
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
              player.seek(Number(e.target.value))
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
          <span>−{fmt(time.d - time.t)}</span>
        </div>
        <div className="pl-controls">
          <Glass className="pl-pair">
            <SurahArrow dir="prev" to={player.near.prev} onGo={(n) => void player.play(now.reciter, n)} />
            <button className="pl-skip press" onClick={() => player.seek(Math.max(0, time.t - 10))} aria-label="Back 10 seconds">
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
            <button className="pl-skip press" onClick={() => player.seek(Math.min(time.d, time.t + 10))} aria-label="Forward 10 seconds">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4" />
              </svg>
            </button>
            <SurahArrow dir="next" to={player.near.next} onGo={(n) => void player.play(now.reciter, n)} />
          </Glass>
        </div>
      </div>
      <Glass radius={30} className="pl-bar">
        <button className="press" onClick={() => player.setRate(RATES[(RATES.indexOf(player.rate) + 1) % RATES.length])} aria-label="Playback speed">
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
          onClick={repeatNext}
          aria-label={rep ? `Repeating ayah ${rep.ayah}, ${rep.done + 1} of ${rep.times}` : player.loop ? 'Repeating the surah' : 'Repeat'}
          title={verses ? 'Repeat: surah, then this ayah 3 or 5 times' : 'Repeat the surah'}
        >
          {repeatLabel}
        </button>
        <button className={`press${player.sleep ? ' on' : ''}`} onClick={() => player.setSleep(nextSleep(player.sleep))} aria-label={`Sleep timer: ${sleepLabel(player.sleep)}`}>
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
