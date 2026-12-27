import { useEffect, useRef, useState } from 'react'
import type { Clip } from '../recite/events'
import { wavOf } from '../recite/voice'
import { quiet } from './playTime'
import { mic } from './useRecitation'
import { t } from './words'

const Glyph = ({ on }: { on: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={on ? 'M7 6h10v12H7z' : 'M8 5.5v13l11-6.5z'} />
  </svg>
)

/**
 * A slip, heard again: what the reader said, and beside it a reciter reading the same words. The reader's voice is a few
 * seconds held in memory (recite/voice.ts) and is gone with the mark; without one, only the reciter is offered.
 */
export function OwnVoice({ clip, playing, onHear, onStop }: { clip?: Clip; playing: boolean; onHear: () => Promise<boolean>; onStop: () => void }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [mine, setMine] = useState(false)
  const [none, setNone] = useState(false)
  useEffect(() => {
    if (!clip) return
    const url = URL.createObjectURL(wavOf(clip))
    const a = new Audio(url)
    a.onended = a.onpause = () => setMine(false)
    a.onplay = () => setMine(true)
    audio.current = a
    return () => {
      a.onended = a.onpause = a.onplay = null
      a.pause()
      audio.current = null
      setMine(false)
      URL.revokeObjectURL(url)
    }
  }, [clip])
  const own = () => {
    const a = audio.current
    if (!a) return
    if (mine) return a.pause()
    // Listening on, it would take this for the reader reciting.
    if (mic.on) mic.stop()
    quiet.now()
    a.currentTime = 0
    void a.play().catch(() => setMine(false))
  }
  return (
    <div className="pg-why-play">
      {clip && (
        <button className="press" onClick={own} aria-pressed={mine}>
          <Glyph on={mine} /> {t('Your recitation')}
        </button>
      )}
      <button
        className="press"
        aria-pressed={playing}
        onClick={() => {
          audio.current?.pause()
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
