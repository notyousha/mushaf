import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { imamsOf, PLACES, type Place } from '../../catalog/mosques'
import { imamAt, imamName } from '../../catalog/segments'
import type { Reciter } from '../../catalog/types'
import { createClip, type Clip } from '../../fath/clip'
import { loadAyahYears, takesOf, type AyahYears, type Take } from '../../fath/ayahYears'
import { loadLayout } from '../../mushaf/data'
import { useAwake } from '../awake'
import { goBack } from '../nav'
import { quiet } from '../playTime'
import { END, versesOf, type VerseAyah } from '../Verses'
import { t } from '../words'
import { ceYear, fmt, meta, PLACE_SHORT } from './common'
import '../reader.css'
import '../oneAyah.css'

/** Who recites it: by name where the recording says who, else everyone who led that year, and said to be so. */
function whoIn(x: Take, r: Reciter | undefined, surah: number): string {
  const sure = imamName(imamAt(x.place, x.year, surah, (x.from + x.to) / 2))?.nameEn ?? r?.surahs.find((s) => s.surah === surah)?.voiceEn
  if (sure) return t(sure)
  const all = imamsOf(x.place, x.year)
  return all.length === 1 ? t(all[0].nameEn) : all.length ? t('One of {n} imams', { n: all.length }) : ''
}

/**
 * One ayah, every Ramadan: the same words from the Haramain, one year after another, with nothing between them. The next
 * year is opened and waiting before this one ends.
 */
export function OneAyah({ s, a, byId }: { s: number; a: number; byId: Map<string, Reciter> }) {
  const [doc, setDoc] = useState<AyahYears | null>(null)
  const [failed, setFailed] = useState(false)
  const [ayah, setAyah] = useState<VerseAyah | null>(null)
  const [place, setPlace] = useState<Place | 'both'>('both')
  const [n, setN] = useState(0)
  const [on, setOn] = useState(false)
  const [lost, setLost] = useState('')
  useEffect(() => {
    loadAyahYears(s).then(setDoc, () => setFailed(true))
    void loadLayout().then((l) => setAyah(versesOf(l.pages.flat()).find((x) => x.s === s && x.a === a) ?? null))
  }, [s, a])
  const takes = useMemo(() => (doc ? takesOf(doc, a).filter((x) => (place === 'both' || x.place === place) && byId.has(x.id)) : []), [doc, a, place, byId])
  const now = takes[n] as Take | undefined
  useAwake(on)

  const clips = useRef<[Clip, Clip] | null>(null)
  const run = useRef(0)
  const row = useRef<HTMLDivElement | null>(null)
  const open = useCallback(
    (c: Clip, x: Take) => {
      const e = byId.get(x.id)?.surahs.find((v) => v.surah === s)
      return c.load({ reciter: x.id, surah: s, url: e?.url ?? null, fallbackUrl: e?.fallbackUrl })
    },
    [byId, s],
  )
  const stop = useCallback(() => {
    run.current++
    clips.current?.forEach((c) => c.stop())
    setOn(false)
  }, [])

  const play = useCallback(
    async (at: number) => {
      const mine = ++run.current
      if (!clips.current) clips.current = [createClip(), createClip()]
      const both = clips.current
      both.forEach((c) => c.stop())
      quiet.now()
      setOn(true)
      setLost('')
      let missed = 0
      for (let i = at; i < takes.length; i++) {
        setN(i)
        const x = takes[i]
        const c = both[i % 2]
        const next = takes[i + 1]
        await open(c, x)
        if (mine !== run.current) return
        // A sound a little early is a breath; a little late is a letter lost.
        const heard = c.play(Math.max(0, x.from - 0.15), x.to)
        if (next) void open(both[(i + 1) % 2], next).then((ok) => ok && mine === run.current && both[(i + 1) % 2].cue(Math.max(0, next.from - 0.15)))
        const whole = await heard
        if (mine !== run.current) return
        // One year that will not open is passed over; several in a row is no connection.
        missed = whole ? 0 : missed + 1
        if (missed >= 3) {
          setLost('These recordings could not be opened. Check the connection and try again.')
          break
        }
      }
      if (mine === run.current) setOn(false)
    },
    [takes, open],
  )
  useEffect(
    () => () => {
      run.current++
      clips.current?.forEach((c) => c.dispose())
    },
    [],
  )
  // Another mosque chosen: the same year if it has it, else the first.
  const choose = (p: Place | 'both') => {
    stop()
    const year = now?.year
    setPlace(p)
    setN(Math.max(0, (doc ? takesOf(doc, a) : []).filter((x) => (p === 'both' || x.place === p) && byId.has(x.id)).findIndex((x) => x.year === year)))
  }
  useEffect(() => {
    row.current?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [n, takes])

  const begin = () => {
    if (on) return stop()
    if (!clips.current) clips.current = [createClip(), createClip()]
    clips.current.forEach((c) => c.unlock())
    void play(n >= takes.length - 1 ? 0 : n)
  }

  return (
    <div className="oa">
      <header className="rd-top">
        <a className="rd-ico press" href={`#/2/surah/${s}`} aria-label={t('Back')} onClick={goBack}>
          <svg className="chev-back" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 5.5 8 12l6.5 6.5" />
          </svg>
        </a>
        <span className="oa-ref">
          {t(meta(s).nameEn)} {s}:{a}
        </span>
      </header>

      <div className="oa-text" dir="rtl" lang="ar">
        <p>{ayah ? ayah.w.map((w) => w[0]).join(' ') + END : ''}</p>
      </div>

      <div className="oa-now" aria-live="polite">
        {now ? (
          <>
            <b key={now.id}>{now.year}</b>
            <span>
              {t(PLACE_SHORT[now.place])}
              {byId.get(now.id) && ceYear(byId.get(now.id)!) ? `, ${ceYear(byId.get(now.id)!)}` : ''}
            </span>
            <span className="oa-who">{whoIn(now, byId.get(now.id), s)}</span>
          </>
        ) : failed ? (
          <p role="alert">{t('This needs the internet the first time.')}</p>
        ) : doc ? (
          <p>{t('No Ramadan on record has this ayah timed yet.')}</p>
        ) : null}
        {lost && <p role="alert">{t(lost)}</p>}
      </div>

      <div className="oa-years" ref={row}>
        {takes.map((x, i) => (
          <button
            key={x.id}
            className="press"
            aria-current={i === n ? 'true' : undefined}
            aria-label={`${t(PLACE_SHORT[x.place])} ${x.year}, ${fmt(x.to - x.from)}`}
            onClick={() => {
              if (!clips.current) {
                clips.current = [createClip(), createClip()]
                clips.current.forEach((c) => c.unlock())
              }
              void play(i)
            }}
          >
            {x.year}
          </button>
        ))}
      </div>

      <footer className="oa-foot">
        <div className="oa-places" role="radiogroup" aria-label={t('Mosque')}>
          {(['both', ...PLACES.map((p) => p.place)] as const).map((p) => (
            <button key={p} role="radio" aria-checked={place === p} onClick={() => choose(p)}>
              {t(p === 'both' ? 'Both' : PLACE_SHORT[p])}
            </button>
          ))}
        </div>
        <button className="rd-main press" onClick={begin} disabled={!takes.length}>
          {on ? t('Pause') : takes.length === 1 ? t('Hear it') : t('Hear {n} Ramadans', { n: takes.length })}
        </button>
      </footer>
    </div>
  )
}
