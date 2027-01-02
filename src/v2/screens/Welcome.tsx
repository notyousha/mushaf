import { useEffect, useMemo, useRef, useState } from 'react'
import { loadLayout, loadSurahTimings, type Layout } from '../../mushaf/data'
import type { Reciter } from '../../catalog/types'
import { haptic } from '../../native/shell'
import { ListenPill } from '../ListenPill'
import { usePlayTime } from '../playTime'
import { recordRight, recordSlip } from '../practice'
import { Mushafs } from '../reader/Mushafs'
import { setThemePref, useTheme, useThemePref, type ThemePref } from '../theme'
import { useOnlineEar } from '../onlineEar'
import { useRecitation } from '../useRecitation'
import { lettersOf, Verses, versesOf } from '../Verses'
import { voiceMarks } from '../voiceMarks'
import { setWelcome, startOf, type Want } from '../welcome'
import { LANGS2, setLang, t, useLang } from '../words'
import { wantVoice } from '../offline'
import { Beta, isArabic, type Player } from './common'
import '../reader.css'
import '../exam.css'
import '../reader/goto.css'
import '../welcome.css'
import { useBackCloses } from '../backCloses'

const STEPS = ['hello', 'look', 'mushaf', 'wants', 'recite', 'years', 'gift'] as const
type Step = (typeof STEPS)[number]
const SURAH = 112
const READER = 'afasy'
const WANTS: [Want, string, string][] = [
  ['read', 'Read the Quran', 'M4 5.500c3-1 6-.5 8 1.500 2-2 5-2.500 8-1.500V18c-3-1-6-.5-8 1.500-2-2-5-2.500-8-1.500Z'],
  ['recite', 'Improve my recitation', 'M12 4a2.500 2.500 0 0 1 2.500 2.500v5a2.500 2.500 0 0 1-5 0v-5A2.500 2.500 0 0 1 12 4ZM6.500 11.500a5.500 5.500 0 0 0 11 0M12 17v3'],
  ['hifz', 'Memorise and revise', 'M12 5v14M5 12h14M7 7l10 10M17 7 7 17'],
  ['listen', 'Listen to Makkah and Madinah', 'M5 14v-2a7 7 0 0 1 14 0v2M5 14h2.500v5H6a1 1 0 0 1-1-1ZM19 14h-2.500v5H18a1 1 0 0 0 1-1Z'],
]
/** The Ramadans in the archive, glided back through on their screen. */
const YEARS = [1447, 1440, 1430, 1420, 1414]

/**
 * The first minute: the language, the mushaf, what brings the reader here, their own recitation of al-Ikhlas followed
 * by the real listener on this device, and what else is here. Every step can be skipped. Nothing is shown that did not
 * happen: the words light only when they were heard, and "on this device" is said only after they were.
 */
export function Welcome({ byId, player }: { byId: Map<string, Reciter>; player: Player }) {
  useLang()
  const [step, setStep] = useState<Step>('hello')
  const [wants, setWants] = useState<Set<Want>>(new Set())
  const at = STEPS.indexOf(step)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => void box.current?.focus({ preventScroll: true }), [step])
  const next = () => {
    haptic('selection')
    if (step === 'recite' && player.playing) player.toggle()
    setStep(STEPS[Math.min(at + 1, STEPS.length - 1)])
  }
  // Back returns to the step before.
  useBackCloses(at, () => {
    if (step === 'recite' && player.playing) player.toggle()
    setStep(STEPS[at - 1])
  })
  const leave = (to = '#/2') => {
    if (player.playing) player.toggle()
    location.hash = '#/2'
    dispatchEvent(new Event('welcome-done'))
    setWelcome(false)
    if (to === '#/2') return
    // Home first, for the ribbon that draws the mark (5.4 s, scene.ts), then what they came for, unless they go on by themselves.
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const stay = () => (clearTimeout(on), removeEventListener('pointerdown', stay))
    const on = setTimeout(() => (stay(), location.hash === '#/2' && (location.hash = to)), still ? 0 : 6200)
    addEventListener('pointerdown', stay)
  }
  return (
    <div className="hi" role="dialog" aria-modal="true" aria-label={t('Welcome')} ref={box} tabIndex={-1}>
      <header className="hi-top">
        <span className="hi-dots" role="img" aria-label={t('Step {n} of {m}', { n: at + 1, m: STEPS.length })}>
          {STEPS.map((s, i) => (
            <i key={s} className={i <= at ? 'on' : undefined} />
          ))}
        </span>
        <button className="hi-skip press" onClick={() => leave()}>
          {t('Skip')}
        </button>
      </header>
      <div className="hi-step" key={step}>
        {step === 'hello' && <Hello onNext={next} />}
        {step === 'look' && <Look onNext={next} />}
        {step === 'mushaf' && <Script onNext={next} />}
        {step === 'wants' && (
          <>
            <h1>{t('What brings you here?')}</h1>
            <p>{t('Choose as many as you like. The app opens there first.')}</p>
            <div className="hi-wants">
              {WANTS.map(([id, name, d]) => (
                <button
                  key={id}
                  className="hi-want press"
                  aria-pressed={wants.has(id)}
                  onClick={() => {
                    haptic('selection')
                    const w = new Set(wants)
                    if (!w.delete(id)) w.add(id)
                    setWants(w)
                  }}
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={d} />
                  </svg>
                  {t(name)}
                </button>
              ))}
            </div>
            <Go onClick={next}>{t('Continue')}</Go>
          </>
        )}
        {step === 'recite' && <Recite byId={byId} player={player} onNext={next} />}
        {step === 'years' && <Years onNext={next} />}
        {step === 'gift' && (
          <div className="hi-mid">
            <img className="hi-mark" src={`${import.meta.env.BASE_URL}mauiza-mark.webp`} alt="" />
            <h1>{t('A gift for the Ummah')}</h1>
            <p>{t("Al Mau'iza was made as sadaqah jariyah, so that the Quran and the means to learn it are open to everyone.")}</p>
            <p>{t('No subscriptions. No adverts. Completely free.')}</p>
            <p className="hi-dua">{t('May Allah accept it from us.')}</p>
            <Go onClick={() => leave(startOf(wants))}>{t("Enter Al Mau'iza")}</Go>
          </div>
        )}
      </div>
    </div>
  )
}

const Go = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button className="hi-go press" onClick={onClick}>
    {children}
  </button>
)

function Hello({ onNext }: { onNext: () => void }) {
  const lang = useLang()
  return (
    <div className="hi-mid">
      <img className="hi-mark in" src={`${import.meta.env.BASE_URL}mauiza-mark.webp`} alt="" />
      <p className="hi-salam" lang="ar" dir="rtl" translate="no">
        {isArabic() ? 'السلام عليكم' : 'Assalamu alaikum'}
      </p>
      <h1>{t("Welcome to Al Mau'iza")}</h1>
      <p>{t('Read, listen, recite and memorise the Quran.')}</p>
      <div className="hi-langs" role="radiogroup" aria-label={t('Language')}>
        {LANGS2.map((l) => (
          <button key={l.code} role="radio" aria-checked={lang === l.code} lang={l.code} translate="no" className="press" onClick={() => (haptic('selection'), setLang(l.code))}>
            {l.label}
          </button>
        ))}
      </div>
      <Go onClick={onNext}>{t('Get started')}</Go>
    </div>
  )
}

const LOOKS: [ThemePref, string, string][] = [
  ['light', 'Light', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M18.400 5.600l-1.100 1.100M6.700 17.300l-1.100 1.100'],
  ['dark', 'Dark', 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z'],
  ['auto', 'Automatic', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 3v18M12 8h8M12 12h9M12 16h8'],
]
function Look({ onNext }: { onNext: () => void }) {
  const pref = useThemePref()
  return (
    <>
      <h1>{t('Light or dark?')}</h1>
      <p>{t('You can change it at any time.')}</p>
      <div className="hi-wants" role="radiogroup" aria-label={t('Light or dark?')}>
        {LOOKS.map(([id, name, d]) => (
          <button key={id} role="radio" aria-checked={pref === id} className="hi-want press" onClick={() => (haptic('selection'), setThemePref(id))}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={d} />
            </svg>
            {t(name)}
          </button>
        ))}
      </div>
      <Go onClick={onNext}>{t('Continue')}</Go>
    </>
  )
}

function Script({ onNext }: { onNext: () => void }) {
  const dim = useTheme() === 'dark'
  return (
    <>
      <h1>{t('Choose your mushaf')}</h1>
      <p>{t('You can change it at any time.')}</p>
      <Mushafs ink={dim ? '#e8e3d8' : '#1c1712'} bg={dim ? '#000000' : '#faf7f0'} dim={dim} />
      <Go onClick={onNext}>{t('Continue')}</Go>
    </>
  )
}

function Recite({ byId, player, onNext }: { byId: Map<string, Reciter>; player: Player; onNext: () => void }) {
  const [layout, setLayout] = useState<Layout | null>(null)
  const [starts, setStarts] = useState<[number, number[]][] | null>(null)
  useEffect(() => {
    void loadLayout().then(setLayout, () => {})
    void loadSurahTimings(READER, SURAH).then((x) => setStarts((x?.surahs[String(SURAH)] as [number, number[]][] | undefined) ?? null), () => {})
  }, [])
  // In the printed mushaf's own letters; if they cannot be had, in the app's font.
  const [letters, setLetters] = useState<Map<string, string> | null>(null)
  useEffect(() => void lettersOf(604).then(setLetters, () => {}), [])
  const tone = useTheme()
  const print = useMemo(() => (letters ? { n: 604, g: letters, tone, ink: tone === 'dark' ? '#e8e3d8' : '#1c1712', bg: tone === 'dark' ? '#000000' : '#f2ede1' } : null), [letters, tone])
  const ayahs = useMemo(() => (layout ? versesOf(layout.pages.flat()).filter((x) => x.s === SURAH) : []), [layout])
  const words = useMemo(() => ayahs.flatMap((x) => x.w.map((w) => w[1])), [ayahs])
  const voice = useRecitation(true, undefined, (ref, w, v) => (w.length || v.length ? recordSlip(ref, 604, w, v) : recordRight(ref)))
  // Every ayah on one line: the longest sets the size.
  const sheet = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(34)
  useEffect(() => {
    const fit = () => {
      const lines = [...(sheet.current?.querySelectorAll<HTMLElement>('.vs-ar') ?? [])]
      if (!lines.length) return
      const over = Math.max(...lines.map((p) => p.scrollWidth / p.clientWidth))
      if (over > 1) setSize((s) => Math.max(16, Math.floor((s / over) * 0.98)))
    }
    fit()
    void document.fonts?.ready.then(fit)
  }, [ayahs, letters])
  // Until the app's own listener is on the phone, Apple's hears the surah, at the first tap and with nothing to download.
  const net = useOnlineEar(useMemo(() => ayahs.flatMap((x) => x.w.map((w) => w[0])), [ayahs]))
  const [linked, setLinked] = useState(navigator.onLine)
  useEffect(() => {
    const see = () => setLinked(navigator.onLine)
    addEventListener('online', see)
    addEventListener('offline', see)
    return () => {
      removeEventListener('online', see)
      removeEventListener('offline', see)
    }
  }, [])
  const online = net.listening || (net.can && linked && !voice.stored && voice.phase === 'idle')
  const listening = net.listening || voice.phase === 'listening'
  const heard = useMemo(() => (online ? new Set([...net.heard].map((i) => words[i])) : voice.heard), [online, net.heard, voice.heard, words])
  /** The word the glass stands on: the first, from the moment the microphone opens. */
  const here = !listening ? null : online ? (words[net.next] ?? words[words.length - 1]) : (voice.pos?.key ?? words[0])
  // Skipped while the model is still coming: the app goes on fetching it.
  const skip = () => {
    if (voice.phase === 'loading' && !voice.stored) wantVoice()
    onNext()
  }
  const marks = useMemo(() => voiceMarks('recite', voice.mistakes, listening ? voice.pos : null, heard, words, false), [voice.mistakes, voice.pos, heard, listening, words])
  const read = ayahs.filter((x) => x.w.every(([, k]) => heard.has(k) || marks[k] === 'mistake' || marks[k] === 'harakat')).length
  const [done, setDone] = useState<{ offline: boolean; online: boolean } | null>(null)
  const listen = () => {
    if (player.playing) player.toggle()
    if (online) return net.toggle()
    void voice.toggle({ surah: SURAH, fromAyah: 1, toAyah: 4 })
  }
  const stopRef = useRef<(() => void) | null>(null)
  stopRef.current = listening ? listen : null
  // Also when the reader stopped it themselves, or the last word was heard as a slip: only Skip was left then (owner, 2 January 2027).
  const ended = words.length > 0 && (heard.has(words[words.length - 1]) || read === ayahs.length)
  useEffect(() => {
    if (!ended) return
    const timer = setTimeout(() => {
      stopRef.current?.()
      haptic('success')
      // The app's own listener comes down behind the app, for Recite and Hifz.
      if (online) wantVoice()
      setDone({ offline: !navigator.onLine, online })
    }, 1500)
    return () => clearTimeout(timer)
  }, [ended])

  // The recording, for whoever would rather hear it: its own word timings, and said to be a recording.
  const reciter = byId.get(READER)
  const mine = player.now?.reciter.id === READER && player.now.view.surah === SURAH
  const time = usePlayTime()
  const sounding = useMemo(() => {
    if (!mine || !player.playing || !starts) return null
    let key: string | null = null
    for (const [a, ws] of starts) ws.forEach((ms, i) => ms <= time.t * 1000 && (key = `${SURAH}:${a}:${i + 1}`))
    return key
  }, [mine, player.playing, starts, time.t])

  if (done)
    return (
      <div className="hi-mid" role="status">
        <p className="hi-salam" lang="ar" dir="rtl" translate="no">
          {isArabic() ? 'ما شاء الله' : 'Ma sha Allah'}
        </p>
        <h1>{t('You have recited your first surah')}</h1>
        <p>{done.online ? t('Apple listened over the internet this time. In the app, your own device listens, and your voice stays on it.') : t('Your recitation was followed on this device. Your voice was not sent anywhere.')}</p>
        {done.offline && <p>{t('No internet. Just you and the Quran.')}</p>}
        <p>{t('And it is completely free.')}</p>
        <Go onClick={onNext}>{t('Continue')}</Go>
      </div>
    )
  return (
    <>
      <h1>
        {t('Recite Surah Al-Ikhlas')} <Beta />
      </h1>
      <p role="status">
        {voice.error
          ? t(voice.error)
          : listening
            ? t('Listening. Take your time.')
            : voice.phase === 'loading'
              ? voice.cached || !voice.progress
                ? t('Getting voice following ready…')
                : t('Downloading voice following: {n}%', { n: Math.round(voice.progress * 100) })
              : voice.phase === 'ready'
                  ? t('Try turning on Aeroplane Mode first. It still follows your recitation.')
                  : online
                    ? t('Tap the microphone and recite. For this first try, Apple listens over the internet. In the app, your voice stays on this device.')
                    : voice.stored
                    ? t('Tap the microphone and recite.')
                    : t('Tap the microphone and recite. The first time, it downloads voice following: 48 MB, once. Your voice stays on this device.')}
      </p>
      <div className="ex-page rd-page hi-page word-glass" ref={sheet}>
        <Verses print={print} ayahs={ayahs} size={size} marks={marks} current={here ?? sounding} />
      </div>
      <div className="hi-count" role="img" aria-label={t('{n} of {m} ayahs', { n: read, m: 4 })}>
        {ayahs.map((x, i) => (
          <i key={x.a} className={i < read ? 'on' : undefined} />
        ))}
      </div>
      <ListenPill on={listening} busy={voice.phase === 'loading'} onToggle={listen} flowRef={(el) => (voice.levelEl.current = net.levelEl.current = el)} />
      {heard.size > 0 && <Go onClick={skip}>{t('Continue')}</Go>}
      <div className="hi-row">
        {reciter && !listening && (
          <button className="hi-skip press" onClick={() => (mine ? player.toggle() : void player.play(reciter, SURAH))}>
            {mine && player.playing ? t('Pause the recording') : t('Hear it recited by Mishary Alafasy')}
          </button>
        )}
        {!heard.size && (
          <button className="hi-skip press" onClick={skip}>
            {t('Skip for now')}
          </button>
        )}
      </div>
      {player.error && mine && <p>{player.error}</p>}
    </>
  )
}

function Years({ onNext }: { onNext: () => void }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (i >= YEARS.length - 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => setI(i + 1), 700)
    return () => clearTimeout(timer)
  }, [i])
  return (
    <div className="hi-mid">
      <p className="hi-year" aria-hidden="true">
        <b key={i}>{YEARS[i]}</b>
      </p>
      <h1>{t('Travel through decades of Ramadan')}</h1>
      <p>{t('Taraweeh from Makkah and Madinah, year by year, as far back as 1414. Save any of it to hear without internet.')}</p>
      <Go onClick={onNext}>{t('Continue')}</Go>
    </div>
  )
}
