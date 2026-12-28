import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import surahMeta from '../../../data/surahs.json'
import { createHearing, type Hearing } from '../../fath/hearing'
import { createPrompter, type Prompter } from '../../fath/prompter'
import { createStuck, PATIENCE, type Patience, type Prompt, type Stuck } from '../../fath/stuck'
import { loadLayout, pageForKey, type Layout } from '../../mushaf/data'
import { lsKey, lsPut } from '../../storage/ns'
import type { ReciteEvent } from '../../recite/events'
import { useAwake } from '../awake'
import { goBack } from '../nav'
import { markToday, recordRight, recordSlip } from '../practice'
import { useRecitation } from '../useRecitation'
import { END, versesOf } from '../Verses'
import { t } from '../words'
import { Beta, meta } from './common'
import '../reader.css'
import '../exam.css'
import '../fath.css'

const SURAHS = surahMeta as { surah: number }[]
const PATIENCE_KEY = lsKey('v2-fath-patience')
const WAITS: [Patience, string][] = [
  ['soon', 'Soon'],
  ['normal', 'Normal'],
  ['long', 'Patient'],
]
type Help = Prompt & { key: string }

/**
 * Fath: the reader recites from memory with the phone put away, and when they are stuck the imam says the next word,
 * then a few, then the ayah. There is one light on the screen and no words, unless the voice cannot be had.
 */
export function Fath({ surah }: { surah: number }) {
  const [layout, setLayout] = useState<Layout | null>(null)
  useEffect(() => void loadLayout().then(setLayout), [])
  const all = useMemo(() => (layout ? versesOf(layout.pages.flat()) : []), [layout])
  const [which, setWhich] = useState(surah)
  const [from, setFrom] = useState(1)
  const [patience, setPatience] = useState<Patience>(() => {
    const p = localStorage.getItem(PATIENCE_KEY)
    return p && p in PATIENCE ? (p as Patience) : 'normal'
  })
  const ayahs = useMemo(() => all.filter((x) => x.s === which), [all, which])
  const words = useMemo(() => ayahs.filter((x) => x.a >= from).flatMap((x) => x.w), [ayahs, from])
  const textOf = useMemo(() => new Map(words.map(([text, key]) => [key, text])), [words])

  const passage = { surah: which, fromAyah: from, toAyah: ayahs[ayahs.length - 1]?.a ?? from }

  const [helps, setHelps] = useState<Help[]>([])
  const [saying, setSaying] = useState<Help | null>(null)
  /** The voice of this surah cannot be had: the word is shown instead. */
  const [mute, setMute] = useState(false)
  const [done, setDone] = useState(false)
  const stuck = useRef<Stuck | null>(null)
  const helped = useRef(new Map<string, Set<number>>())
  const hearing = useRef<Hearing | null>(null)
  const prompter = useRef<Prompter | null>(null)
  const session = useRef(0)
  const back = useRef(() => {})
  const hold = useRef(0)

  const onRaw = useRef<(e: ReciteEvent) => void>(() => {})
  const voice = useRecitation(
    true,
    undefined,
    // An ayah read to its end. One the reader was helped in is not known yet, whatever was said after the help.
    (ref, wrong, vowels) =>
      void pageForKey(`${ref}:1`).then((page) => {
        const words = [...new Set([...wrong, ...(helped.current.get(ref) ?? [])])].sort((a, b) => a - b)
        helped.current.delete(ref)
        if (words.length || vowels.length) recordSlip(ref, page, words, vowels)
        else recordRight(ref)
      }),
    (e) => onRaw.current(e),
  )
  const listening = voice.phase === 'listening'
  useAwake(listening)
  back.current = () => voice.retarget(passage)

  onRaw.current = (e) => {
    const s = stuck.current
    if (!s) return
    hearing.current?.(e, performance.now())
    const next = words[s.last() + 1]
    if (e.type !== 'level' && next) prompter.current?.prepare(next[1])
  }

  const help = useCallback(
    async (p: Prompt) => {
      const mine = session.current
      const one = { ...p, key: words[p.at][1] }
      setHelps((h) => (h[h.length - 1]?.key === one.key ? [...h.slice(0, -1), one] : [...h, one]))
      setSaying(one)
      const i = one.key.lastIndexOf(':')
      const ref = one.key.slice(0, i)
      helped.current.set(ref, (helped.current.get(ref) ?? new Set()).add(Number(one.key.slice(i + 1))))
      voice.hush(true)
      navigator.vibrate?.(12)
      const spoken = await prompter.current?.say(one.key, words[p.to - 1][1])
      if (mine !== session.current) return
      if (!spoken) {
        // Not heard: it is shown, for long enough to be read.
        setMute(true)
        await new Promise((r) => setTimeout(r, 2500))
        if (mine !== session.current) return
      } else setMute(false)
      // The room still rings with the last word for a moment.
      await new Promise((r) => setTimeout(r, 250))
      if (mine !== session.current) return
      voice.hush(false)
      stuck.current?.said(performance.now())
      setSaying(null)
    },
    [words, voice.hush],
  )

  const finish = useCallback(() => {
    session.current++
    prompter.current?.stop()
    stuck.current = null
    setSaying(null)
    setDone(true)
    markToday()
    navigator.vibrate?.([12, 60, 12])
  }, [])

  // Asked ten times a second, by a timer and not by a frame: frames stop when the screen is covered.
  useEffect(() => {
    if (!listening) return
    const tick = setInterval(() => {
      const s = stuck.current
      const p = s?.ask(performance.now())
      if (p) void help(p)
    }, 100)
    return () => clearInterval(tick)
  }, [listening, help])
  // The last word may still be judged: the listening goes on for a moment after it.
  const last = words[words.length - 1]?.[1]
  const reached = !!last && voice.heard.has(last)
  useEffect(() => {
    if (!listening || !reached || done) return
    const late = setTimeout(() => void voice.toggle(passage).then(finish), 2500)
    return () => clearTimeout(late)
  }, [listening, reached, done])

  // The app left, a call, or an error: nothing goes on speaking.
  useEffect(() => {
    if (listening) return
    session.current++
    prompter.current?.stop()
    setSaying(null)
  }, [listening])
  useEffect(
    () => () => {
      session.current++
      prompter.current?.dispose()
      prompter.current = null
    },
    [],
  )

  const begin = () => {
    if (listening) return void voice.toggle(passage).then(() => (helps.length || voice.heard.size) && finish())
    prompter.current ??= createPrompter()
    prompter.current.unlock()
    if (voice.phase === 'ready' || voice.stored) {
      session.current++
      setHelps([])
      setDone(false)
      setMute(false)
      helped.current.clear()
      voice.resetHeard()
      const s = createStuck(words.map((w) => w[1]), patience)
      stuck.current = s
      // The listener is brought back from wherever it followed them to.
      hearing.current = createHearing(s, () => back.current())
      void prompter.current.load(which).then((ok) => {
        setMute(!ok)
        if (ok && words[1]) prompter.current?.prepare(words[1][1])
      })
    }
    void voice.toggle(passage)
  }

  const choose = (n: number) => {
    setWhich(n)
    setFrom(1)
  }
  const waiting = voice.phase === 'loading'
  const show = saying && mute ? words.slice(saying.at, saying.to).map((w) => w[0]) : null

  return (
    <div className={`ex fa${listening ? ' on' : ''}`} style={{ '--fa-say': saying ? 1 : 0 } as CSSProperties}>
      <header className="rd-top">
        <a
          className="rd-ico press"
          href="#/2/me"
          aria-label={t(listening ? 'Stop' : 'Back')}
          onClick={(e) => {
            if (!listening) return goBack(e)
            e.preventDefault()
            begin()
          }}
        >
          <svg className="chev-back" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 5.5 8 12l6.5 6.5" />
          </svg>
        </a>
      </header>

      {/* Held, not tapped: a pocket taps. From a keyboard or a screen reader a press is enough. */}
      {listening ? (
        <button
          className="fa-stage"
          aria-label={t('Stop')}
          onClick={(e) => e.detail === 0 && begin()}
          onPointerDown={() => {
            clearTimeout(hold.current)
            hold.current = window.setTimeout(begin, 900)
          }}
          onPointerUp={() => clearTimeout(hold.current)}
          onPointerCancel={() => clearTimeout(hold.current)}
          onPointerLeave={() => clearTimeout(hold.current)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div
            className={`fa-light${saying ? ' say' : ''}`}
            ref={(el) => void (voice.levelEl.current = el)}
            aria-hidden="true"
          />
          {show && (
            <span className="fa-word" dir="rtl" lang="ar">
              {show.join(' ') + END}
            </span>
          )}
          <span className="fa-hint">{t('Recite. Press and hold to stop.')}</span>
        </button>
      ) : done ? (
        <div className="ex-body fa-end">
          <h1>{helps.length ? t(helps.length === 1 ? 'Helped once' : 'Helped {n} times', { n: helps.length }) : t('Without any help')}</h1>
          <p className="ex-lead">{helps.length ? t('These words are kept with your mistakes, to be read again.') : t('You recited it all from memory.')}</p>
          <ul className="fa-list">
            {helps.map((h, i) => {
              const [s, a] = h.key.split(':')
              return (
                <li key={i}>
                  <span dir="rtl" lang="ar">
                    {(textOf.get(h.key) ?? '') + END}
                  </span>
                  <small>
                    {meta(Number(s)).nameEn} {s}:{a}
                  </small>
                </li>
              )
            })}
          </ul>
          <button className="rd-main press" onClick={() => setDone(false)}>
            {t('Again')}
          </button>
        </div>
      ) : (
        <div className="ex-body">
          <h1>
            {t('Fath')} <Beta />
          </h1>
          <p className="ex-lead">{t('Recite from memory. When you are stuck, the imam says the next word.')}</p>
          <h2 id="fa-what">{t('Recite')}</h2>
          <select className="ex-select" value={which} onChange={(e) => choose(Number(e.target.value))} aria-labelledby="fa-what">
            {SURAHS.map((x) => (
              <option key={x.surah} value={x.surah}>
                {x.surah}. {t(meta(x.surah).nameEn)}
              </option>
            ))}
          </select>
          <select className="ex-select" value={from} onChange={(e) => setFrom(Number(e.target.value))} aria-label={t('From ayah')}>
            {ayahs.map((x) => (
              <option key={x.a} value={x.a}>
                {t('From ayah {n}', { n: x.a })}
              </option>
            ))}
          </select>
          <h2 id="fa-wait">{t('How long he waits')}</h2>
          <div className="ex-opts three" role="radiogroup" aria-labelledby="fa-wait">
            {WAITS.map(([id, label]) => (
              <button
                key={id}
                role="radio"
                aria-checked={patience === id}
                className={patience === id ? 'on' : ''}
                onClick={() => {
                  setPatience(id)
                  lsPut(PATIENCE_KEY, id)
                }}
              >
                {t(label)}
              </button>
            ))}
          </div>
          <button className="rd-main press" onClick={begin} disabled={!words.length || waiting}>
            {waiting ? `${Math.round(voice.progress * 100)}%` : voice.stored === false ? t('Get voice following, 48 MB') : t('Start')}
          </button>
          {voice.error && (
            <p className="ex-past" role="alert">
              {t(voice.error)}
            </p>
          )}
          <p className="ex-past">{t('Best with one earphone. Keep the app open: lay the phone face down or put it in your pocket without locking it. Your voice stays on this device. The voice is Sheikh Muhammad Barhaji. This is for practice, not for prayer.')}</p>
        </div>
      )}
      <p className="fa-live" role="status">
        {saying ? t('Helping') : ''}
      </p>
    </div>
  )
}
