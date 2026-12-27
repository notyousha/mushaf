import { useEffect, useRef, useState } from 'react'
import type { Clip } from '../recite/events'
import { wavOf } from '../recite/voice'
import { voiceOf } from './myVoice'
import { quiet } from './playTime'
import { mic } from './useRecitation'
import { t } from './words'

const Glyph = ({ on }: { on: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={on ? 'M7 6h10v12H7z' : 'M8 5.5v13l11-6.5z'} />
  </svg>
)

/** A slip's sound, ready before it is tapped (iOS plays only what a tap starts): the one in hand, or the one kept for word `k`. */
function useSlip(clip?: Clip, k?: string) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [sound, setSound] = useState<Blob | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    let live = true
    if (clip) setSound(wavOf(clip))
    else if (k) void voiceOf(k).then((b) => live && setSound(b))
    else setSound(null)
    return () => void (live = false)
  }, [clip, k])
  useEffect(() => {
    if (!sound) return
    const url = URL.createObjectURL(sound)
    const a = new Audio(url)
    a.onended = a.onpause = () => setOn(false)
    a.onplay = () => setOn(true)
    audio.current = a
    return () => {
      a.onended = a.onpause = a.onplay = null
      a.pause()
      audio.current = null
      setOn(false)
      URL.revokeObjectURL(url)
    }
  }, [sound])
  const press = () => {
    const a = audio.current
    if (!a) return
    if (on) return a.pause()
    // Listening on, it would take this for the reader reciting.
    if (mic.on) mic.stop()
    quiet.now()
    a.currentTime = 0
    void a.play().catch(() => setOn(false))
  }
  return { has: !!sound, on, press, stop: () => audio.current?.pause() }
}

/** One word slipped on, as the reader said it then. Nothing when its sound was not kept. */
export function HearWord({ k, word }: { k: string; word: string }) {
  const mine = useSlip(undefined, k)
  if (!mine.has) return null
  return (
    <button className="press mk-hear" onClick={mine.press} aria-pressed={mine.on} aria-label={`${t('Your recitation')}: ${word}`}>
      <Glyph on={mine.on} />{' '}
      <span dir="rtl" lang="ar" translate="no">
        {word}
      </span>
    </button>
  )
}

/**
 * A slip, heard again: what the reader said, and beside it a reciter reading the same words. `kept`: the word of a slip
 * from another day, whose sound is on the device (myVoice.ts). Without a sound only the reciter is offered.
 */
export function OwnVoice({ clip, kept, playing, onHear, onStop }: { clip?: Clip; kept?: string; playing: boolean; onHear: () => Promise<boolean>; onStop: () => void }) {
  const mine = useSlip(clip, kept)
  const [none, setNone] = useState(false)
  return (
    <div className="pg-why-play">
      {mine.has && (
        <button className="press" onClick={mine.press} aria-pressed={mine.on}>
          <Glyph on={mine.on} /> {t('Your recitation')}
        </button>
      )}
      <button
        className="press"
        aria-pressed={playing}
        onClick={() => {
          mine.stop()
          setNone(false)
          if (playing) onStop()
          else void onHear().then((ok) => setNone(!ok))
        }}
      >
        <Glyph on={playing} /> {t('Reciter')}
      </button>
      {none && (
        <p className="pg-why-heard" role="alert">
          {t('It could not be loaded. Check the connection and try again.')}
        </p>
      )}
    </div>
  )
}
