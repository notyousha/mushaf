import { Glass } from './glass'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { haptic, isNativeShell, send } from '../native/shell'
import { calm, clamp, frames, mix, spring } from './spring'
import { voiceLight } from './voiceLight'
import { brightness } from '../recite/brightness'
// Its colours are set on the document by the reader's settings.
import './readerPrefs'

/**
 * The recording pill: clear glass with a round button at its left, and beside it a light that swells with your voice: gold with
 * the voice itself, white with its breath and letters. In the iPhone app Apple's glass holds the same light (ios/, PillGlass).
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
        flow.current?.style.setProperty('--air', brightness(buf, ctx.sampleRate).toFixed(3))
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

/** How long it shows that it listens before it goes back: the microphone was refused, or something is asked first. */
const WAIT = 1200
const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((x) => Number(x) / 255)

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
    const body = disc.current!.querySelector('rect')!
    const arc = disc.current!.querySelector('path')!
    const light = voiceLight(cv)
    // shortcut: without WebGL it is plain glass and the button alone tells that it listens; draw the light in 2D if phones like that turn up.
    if (light) el.dataset.lit = ''
    const x = spring(now.current.on ? 1 : 0, calm() ? 0.001 : 0.38, 0.9)
    let voice = 0
    let breath = 0
    let a = 0.4
    let b = 2.1
    /** What it was asked for, until the microphone has caught up. */
    let aim: boolean | null = null
    let until = 0
    let told = 0
    const draw = () => {
      const [w, h] = [el.clientWidth, el.clientHeight]
      const z = clamp(x.x, 0, 1)
      // The body of the microphone becomes the square that stops it.
      const size = { x: mix(8.5, 6.5, z), y: mix(2.5, 6.5, z), width: mix(7, 11, z), height: mix(12, 11, z), rx: mix(3.5, 2.4, z) }
      for (const [k, v] of Object.entries(size)) body.setAttribute(k, String(v))
      arc.style.opacity = String(clamp(1 - z * 2.6, 0, 1))
      if (!light || !w) return
      const css = getComputedStyle(cv)
      light({ w, h, dx: h / 2 - w / 2, on: z, voice, breath, a, b, night: css.getPropertyValue('--night').trim() === '1', light: rgb(css.color), deep: rgb(css.caretColor) })
    }
    const loop = frames((dt, t) => {
      if (aim !== null && (aim === now.current.on || t * 1000 > until)) aim = null
      const listening = now.current.on
      const level = listening ? clamp(Number(cv.style.getPropertyValue('--lvl')) || 0, 0, 1) : 0
      const air = listening ? clamp(Number(cv.style.getPropertyValue('--air')) || 0, 0, 1) : 0
      if (isNativeShell()) {
        // The shell draws it, and needs only the voice: thirty times a second is smooth and light.
        if (listening && t - told > 0.032) {
          told = t
          send('air', air)
          send('level', level)
        }
        return listening
      }
      x.to = (aim ?? listening) ? 1 : 0
      x.step(dt)
      // Quick to rise and slow to fall: it breathes, it does not flicker.
      const ease = (from: number, to: number) => (Math.abs(to - from) < 0.002 ? to : mix(from, to, 1 - Math.exp(-dt * (to > from ? 22 : 5.5))))
      voice = ease(voice, level * (1 - air * 0.5))
      breath = ease(breath, level * (0.3 + air * 0.7))
      if (!calm()) {
        a += dt * (0.9 + voice * 3.4)
        b -= dt * (1.1 + breath * 4)
      }
      draw()
      return listening || aim !== null || !x.rests() || voice > 0 || breath > 0
    })
    now.current.wake = loop.wake
    const tap = () => {
      aim = !(aim ?? now.current.on)
      until = performance.now() + WAIT
      haptic('medium')
      now.current.onToggle()
      loop.wake()
    }
    el.addEventListener('click', tap)
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : null
    seen?.observe(el)
    // Asleep nothing is drawn by itself: another paper or another colour has to be told.
    const turned = new MutationObserver(loop.wake)
    const sheet = el.closest('.rd')
    for (const from of [document.documentElement, sheet]) if (from) turned.observe(from, { attributes: true, attributeFilter: ['class', 'data-v2-theme', 'data-silk'] })
    draw()
    loop.wake()
    return () => {
      el.removeEventListener('click', tap)
      seen?.disconnect()
      turned.disconnect()
      loop.stop()
    }
  }, [])

  return (
    <button ref={pill} className={`listen-pill${on ? '' : ' off'}${busy ? ' busy' : ''} ${className}`} dir="ltr" data-tick="" aria-label={busy ? 'Loading the recognition model' : on ? 'Stop listening' : 'Start listening'} aria-pressed={on} aria-busy={busy || undefined}>
      <Glass className="fill" radius={28} aria-hidden="true" />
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
          <path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
    </button>
  )
}
