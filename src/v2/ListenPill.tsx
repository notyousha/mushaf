import { Glass } from './glass'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { haptic, isNativeShell, send } from '../native/shell'
import { calm, clamp, dragX, frames, mix, spring, throwTo } from './spring'
// Its colours are set on the document by the reader's settings.
import './readerPrefs'

/**
 * The recording pill: a round button that slides to the right to listen and back to the left to stop. Its microphone parts into
 * two bars, and the line beside it swells with your voice. In the iPhone app Apple's glass draws it (ios/, PillGlass).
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

/** How long the button waits where it was sent before it goes back: the microphone was refused, or something is asked first. */
const WAIT = 1200

function Pill({ on, onToggle, busy = false, flowRef, className = '' }: Controlled & { className?: string }) {
  const pill = useRef<HTMLButtonElement>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const disc = useRef<HTMLSpanElement>(null)
  const was = useRef(0)
  /** What the loop below reads: it lives as long as the pill, across every drawing of it. */
  const now = useRef({ on, onToggle, wake: () => {} })
  now.current.on = on
  now.current.onToggle = onToggle

  // Alone at the foot of the page while it listens, it glides from where it stood among the other buttons.
  useLayoutEffect(() => {
    const el = pill.current!
    const mid = el.offsetLeft + el.offsetWidth / 2
    if (was.current && Math.abs(mid - was.current) > 1 && !calm()) el.animate?.([{ translate: `${was.current - mid}px` }, { translate: '0px' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' })
    was.current = mid
    now.current.wake()
  }, [on])

  useEffect(() => {
    const el = pill.current!
    const cv = canvas.current!
    const g = cv.getContext('2d')
    const bars = [...disc.current!.querySelectorAll('rect')]
    const arc = disc.current!.querySelector('path')!
    const x = spring(now.current.on ? 1 : 0, calm() ? 0.001 : 0.38, 0.82)
    const run = () => Math.max(1, el.clientWidth - 48)
    let amp = 0.07
    let held = false
    let from = 0
    /** Where it was sent, until the microphone has caught up. */
    let aim: boolean | null = null
    let until = 0
    let told = 0
    const draw = (t: number, level: number) => {
      const w = el.clientWidth
      const h = 48
      const z = clamp(x.x, 0, 1)
      const lift = now.current.on && !calm() ? level * z : 0
      disc.current!.style.transform = `translateX(${x.x * run()}px)`
      arc.style.opacity = String(clamp(1 - z * 2.6, 0, 1))
      const k = clamp(z * 2.2 - 1.1, 0, 1)
      bars.forEach((r, i) => {
        const tall = mix(12, 14 + lift * (i ? 4 : 5.5), k)
        r.setAttribute('x', String(mix(8.5, i ? 13.7 : 5.7, k)))
        r.setAttribute('width', String(mix(7, 4.6, k)))
        r.setAttribute('height', String(tall))
        r.setAttribute('y', String(mix(8.5, 12, k) - tall / 2))
        r.setAttribute('rx', String(mix(3.5, 1.6, k)))
      })
      if (!g || !w) return
      const d = Math.min(devicePixelRatio || 1, 3)
      if (cv.width !== Math.round(w * d)) {
        cv.width = Math.round(w * d)
        cv.height = h * d
      }
      g.setTransform(d, 0, 0, d, 0, 0)
      g.clearRect(0, 0, w, h)
      const time = calm() ? 1 : t
      const [a, b] = [mix(52, 12, x.x), mix(w - 14, w - 52, x.x)]
      const at = (u: number, q: number) => h / 2 + Math.pow(Math.sin(Math.PI * u), 1.5) * 16 * amp * mix(Math.sin(u * 5.2 - time * 1.7) + Math.sin(u * 9 + time * 2.6) * 0.22, Math.sin(u * 6.1 + time * 2.1 + 2.5) * 0.85, q * 0.36)
      const ink = getComputedStyle(cv).color
      g.beginPath()
      for (let i = 0; i <= 40; i++) g.lineTo(mix(a, b, i / 40), at(i / 40, 0))
      for (let i = 40; i >= 0; i--) g.lineTo(mix(a, b, i / 40), at(i / 40, 1))
      g.fillStyle = g.strokeStyle = g.shadowColor = ink
      g.lineJoin = g.lineCap = 'round'
      g.lineWidth = 1.3
      g.globalAlpha = 1 - Math.sin(Math.PI * z) * 0.92
      for (const blur of [7 + amp * 12, 3]) {
        g.shadowBlur = blur * d
        g.fill()
        g.stroke()
      }
      g.shadowBlur = 0
      // The rim of the glass takes the light of the voice inside it.
      const rim = g.createLinearGradient(a - 26, 0, b + 26, 0)
      rim.addColorStop(0, 'transparent')
      rim.addColorStop(0.5, ink)
      rim.addColorStop(1, 'transparent')
      g.strokeStyle = rim
      for (const [q, much] of [[1.2, 0.75], [3, 0.28], [5.5, 0.1]]) {
        g.beginPath()
        g.roundRect?.(q, q, w - 2 * q, h - 2 * q, 24 - q)
        g.lineWidth = q < 2 ? 1.2 : 2.4
        g.globalAlpha = clamp((amp - 0.1) * much * 1.3, 0, 1)
        g.stroke()
      }
    }
    const loop = frames((dt, t) => {
      if (aim !== null && (aim === now.current.on || t * 1000 > until)) aim = null
      const listening = now.current.on
      const level = listening ? clamp(Number(cv.style.getPropertyValue('--lvl')) || 0, 0, 1) : 0
      if (isNativeShell()) {
        // The shell draws it, and needs only the voice: thirty times a second is smooth and light.
        if (listening && t - told > 0.032) {
          told = t
          send('level', level)
        }
        return listening
      }
      if (!held) {
        x.to = (aim ?? listening) ? 1 : 0
        x.step(dt)
      }
      amp = mix(amp, listening ? 0.2 + level * 0.95 : 0.07, 0.14)
      draw(t, level)
      return listening || held || aim !== null || !x.rests() || Math.abs(amp - 0.07) > 0.004
    })
    now.current.wake = loop.wake
    const ask = (go: boolean) => {
      if (go !== now.current.on) {
        aim = go
        until = performance.now() + WAIT
        haptic('medium')
        now.current.onToggle()
      }
      loop.wake()
    }
    const off = dragX(el, {
      start: () => {
        held = true
        from = x.x
        loop.wake()
      },
      move: (p) => {
        const to = from + p.dx / run()
        const before = x.x > 0.5
        x.set(to > 1 ? 1 + (to - 1) * 0.12 : to < 0 ? to * 0.12 : to)
        if (x.x > 0.5 !== before) haptic('light')
      },
      end: (p) => {
        held = false
        x.v = p.vx / run()
        ask(x.x + (throwTo(p.vx) * 0.3) / run() > 0.5)
      },
    })
    const tap = () => ask(!(aim ?? now.current.on))
    el.addEventListener('click', tap)
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(() => draw(1, 0)) : null
    seen?.observe(el)
    draw(1, 0)
    loop.wake()
    return () => {
      off()
      el.removeEventListener('click', tap)
      seen?.disconnect()
      loop.stop()
    }
  }, [])

  return (
    <button ref={pill} className={`listen-pill${on ? '' : ' off'}${busy ? ' busy' : ''} ${className}`} dir="ltr" data-tick="" aria-label={busy ? 'Loading the recognition model' : on ? 'Stop listening' : 'Start listening'} aria-pressed={on} aria-busy={busy || undefined}>
      <Glass className="fill" radius={24} aria-hidden="true" />
      <canvas
        aria-hidden="true"
        ref={(el) => {
          canvas.current = el ?? canvas.current
          flowRef?.(el)
        }}
      />
      <span className="disc" ref={disc}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect />
          <rect />
          <path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
    </button>
  )
}
