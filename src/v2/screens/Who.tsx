import { useEffect, useRef, useState } from 'react'
import { createEar, type Answer, type Ear, type Trouble } from '../../ear/listen'
import { PEOPLE } from '../../ear/voices'
import { useAwake } from '../awake'
import { goBack } from '../nav'
import type { Person } from '../people'
import { quiet } from '../playTime'
import { mic } from '../useRecitation'
import { t } from '../words'
import { Beta } from './common'
import { Avatar } from './Find'
import '../reader.css'
import '../exam.css'
import '../fath.css'
import '../who.css'

const TROUBLE: Record<Trouble, string> = {
  mic: 'The microphone could not be used.',
  load: 'The voices could not be loaded. Check your connection.',
  quiet: 'Nothing was heard. Bring the phone closer.',
  file: 'This file could not be opened.',
  large: 'This file is too large. Choose a shorter recording.',
  short: 'This recording is too short. Five seconds are needed.',
}

/** Whose voice is this? Heard through the microphone or from a file, answered on the phone. */
export function Who({ people }: { people: Person[] }) {
  const [phase, setPhase] = useState<'idle' | 'opening' | 'listening' | 'file'>('idle')
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [share, setShare] = useState(1)
  const light = useRef<HTMLDivElement>(null)
  const ear = useRef<Ear | null>(null)
  const get = () => (ear.current ??= createEar(setShare))
  useEffect(
    () => () => {
      ear.current?.dispose()
      ear.current = null
      mic.on = false
    },
    [],
  )
  useAwake(phase === 'listening')

  const listen = async () => {
    // Or it would hear the app's own reciter.
    quiet.now()
    setAnswer(null)
    setPhase('opening')
    const e = get()
    const a = await e.microphone(
      (l) => light.current?.style.setProperty('--lvl', l.toFixed(3)),
      () => {
        quiet.now()
        mic.on = true
        mic.stop = e.stop
        setPhase('listening')
      },
    )
    mic.on = false
    if (ear.current !== e) return
    setAnswer(a)
    setPhase('idle')
  }
  const open = async (f: File | undefined) => {
    if (!f) return
    setAnswer(null)
    setPhase('file')
    const e = get()
    const a = await e.file(f)
    if (ear.current !== e) return
    setAnswer(a)
    setPhase('idle')
  }

  const heard = answer && typeof answer === 'object' ? answer : null
  const named = heard && heard.verdict !== 'unknown' ? people.find((p) => p.id === heard.who || p.studio.some((r) => r.id === heard.who)) : undefined
  const busy = phase !== 'idle'
  return (
    <div className="ex wh">
      <header className="rd-top">
        <a className="rd-ico press" href="#/2/search" aria-label={t('Back')} onClick={goBack}>
          <svg className="chev-back" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 5.5 8 12l6.5 6.5" />
          </svg>
        </a>
      </header>
      <div className="ex-body">
        <h1>
          {t('Who is reciting?')} <Beta />
        </h1>
        <div className="wh-mid" role="status">
          {busy ? (
            <>
              <div className="fa-light" ref={light} aria-hidden="true" />
              <p className="ex-lead">
                {share < 1 ? t('Getting the voices, once only: {n}%', { n: Math.round(share * 100) }) : t(phase === 'listening' ? 'Listening…' : 'One moment…')}
              </p>
            </>
          ) : named ? (
            <a className="wh-one press" href={`#/2/person/${named.id}`}>
              <small>{t(heard!.verdict === 'likely' ? 'Very likely' : 'Maybe')}</small>
              <Avatar person={named} size={132} />
              <b>{t(named.nameEn)}</b>
              <span>{t('Listen to him')}</span>
            </a>
          ) : heard ? (
            <>
              <b>{t('I do not know this voice')}</b>
              <p className="ex-lead">{t('He may not be one of the {n} I know, or there was too much noise.', { n: PEOPLE.length })}</p>
            </>
          ) : (
            <p className="ex-lead">{t(answer ? TROUBLE[answer as Trouble] : 'Hold the phone near a recitation for up to 20 seconds. The sound stays on this phone.')}</p>
          )}
        </div>
        {busy ? (
          phase !== 'file' && (
            <button className="rd-main press" onClick={() => ear.current?.stop()}>
              {t('Stop')}
            </button>
          )
        ) : (
          <>
            <button className="rd-main press" onClick={() => void listen()}>
              {t(answer ? 'Listen again' : 'Listen')}
            </button>
            <label className="wh-file press">
              {t('Choose a recording')}
              <input
                type="file"
                accept="audio/*,video/*"
                onChange={(e) => {
                  void open(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          </>
        )}
      </div>
    </div>
  )
}
