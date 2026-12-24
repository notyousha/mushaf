import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'

/**
 * The listening pill: a round stop button with soft colours flowing beside it.
 * Turning it on opens the microphone and the colours swell with your voice.
 * The level is measured on the device and nothing is recorded or sent.
 */
type Controlled = {
  /** Driven from outside (the recognizer owns the microphone): the pill only shows and toggles. */
  on: boolean
  onToggle: () => void
  busy?: boolean
  flowRef?: (el: HTMLElement | null) => void
}

export function ListenPill(props: { onChange?: (on: boolean) => void; className?: string } | (Controlled & { className?: string })) {
  return 'onToggle' in props ? <Pill {...props} /> : <LevelPill {...props} />
}

function LevelPill({ onChange, className = '' }: { onChange?: (on: boolean) => void; className?: string }) {
  const [on, setOn] = useState(false)
  const [err, setErr] = useState('')
  const flow = useRef<HTMLElement | null>(null)
  const stop = useRef<() => void>(() => {})

  useEffect(() => () => stop.current(), [])

  async function start() {
    setErr('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const ctx = new AudioContext()
      const an = ctx.createAnalyser()
      an.fftSize = 1024
      ctx.createMediaStreamSource(stream).connect(an)
      const buf = new Float32Array(an.fftSize)
      let raf = 0
      let smooth = 0
      const tick = () => {
        an.getFloatTimeDomainData(buf)
        let sum = 0
        for (const v of buf) sum += v * v
        const db = 20 * Math.log10(Math.sqrt(sum / buf.length) || 1e-8)
        const x = Math.min(1, Math.max(0, (db + 55) / 40))
        // Rise fast, fall slowly, so the colours breathe rather than flicker.
        smooth = x > smooth ? smooth + (x - smooth) * 0.5 : smooth + (x - smooth) * 0.08
        flow.current?.style.setProperty('--lvl', smooth.toFixed(3))
        raf = requestAnimationFrame(tick)
      }
      tick()
      stop.current = () => {
        cancelAnimationFrame(raf)
        stream.getTracks().forEach((t) => t.stop())
        void ctx.close()
        flow.current?.style.setProperty('--lvl', '0')
        stop.current = () => {}
      }
      setOn(true)
      onChange?.(true)
    } catch (e) {
      setErr(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Microphone permission was declined.' : 'The microphone could not be opened.')
    }
  }

  const toggle = () => {
    if (on) {
      stop.current()
      setOn(false)
      onChange?.(false)
    } else void start()
  }

  return (
    <>
      {err && <p className="pill-err" role="alert">{err}</p>}
      <Pill on={on} onToggle={toggle} className={className} flowRef={(el) => (flow.current = el)} />
    </>
  )
}

function Pill({ on, onToggle, busy = false, flowRef, className = '' }: Controlled & { className?: string }) {
  return (
    <>
      {on && createPortal(<span className="lp-wave" aria-hidden="true" />, document.body)}
      <button
        className={`listen-pill${on ? '' : ' off'}${busy ? ' busy' : ''} ${className}`}
        onClick={onToggle}
        aria-label={busy ? 'Loading the recognition model' : on ? 'Stop listening' : 'Start listening'}
        aria-pressed={on}
        aria-busy={busy || undefined}
      >
        <span className="flow" ref={flowRef} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="stop">
          {on ? (
            <span className="stop-square" />
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
            </svg>
          )}
        </span>
      </button>
    </>
  )
}
