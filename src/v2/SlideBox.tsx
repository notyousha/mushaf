import { Glass } from './glass'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { glassNow } from '../native/glass'
import { haptic } from '../native/shell'
import { calm, clamp, dragX, frames, mix, spring, throwTo } from './spring'
import './home.css'

export type Slide = { key: string | number; colour: string; name: string; body: ReactNode; href?: string; tick?: string | number }

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Between the items' own colours, as a CSS colour. */
export const between = (colours: number[][], at: number) => {
  const i = clamp(Math.floor(at), 0, Math.max(0, colours.length - 2))
  const next = colours[i + 1] ?? colours[i]
  return `rgb(${colours[i].map((c, k) => Math.round(mix(c, next[k], clamp(at - i, 0, 1)))).join()})`
}

/** How far each number of the tape stands from the next. */
const TAPE = 48

/**
 * A coloured window and the bar beneath it that moves what stands in it. The bar is a slider, so a keyboard and a screen reader
 * have it too, and in the iPhone app Apple draws it (native/glass.ts). `tape`: numbers that run under a fixed knob instead.
 * Every item that passes is felt.
 */
export function SlideBox({ items, start = 0, tape = 0, label, className = '', onAt }: { items: Slide[]; start?: number; tape?: number; label: string; className?: string; onAt?: (key: Slide['key']) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLElement>(null)
  const [at, setAt] = useState(start)
  const go = useRef<(i: number) => void>(() => {})
  const last = items.length - 1
  const told = useRef(onAt)
  told.current = onAt

  useEffect(() => {
    const b = box.current!
    const r = rail.current!
    const x = spring(start, calm() ? 0.001 : 0.36, 0.9)
    const its = [...b.querySelectorAll<HTMLElement>('.sb-it')]
    const nums = [...r.querySelectorAll<HTMLElement>('s')]
    const colours = items.map((i) => rgb(i.colour))
    let shown = start
    /** Moved by a finger on the window or the tape: the slider's own steps are felt already (feel.ts). */
    let felt = false
    let from = 0
    const draw = () => {
      const q = clamp(x.x, 0, last)
      const w = b.offsetWidth
      b.style.setProperty('--c', between(colours, q))
      its.forEach((el, k) => {
        if (Math.abs(k - x.x) >= 1 && el.style.visibility === 'hidden') return
        el.style.transform = `translateX(${(k - x.x) * w}px)`
        el.style.visibility = Math.abs(k - x.x) < 1 ? '' : 'hidden'
      })
      if (knob.current && !tape) knob.current.style.transform = `translateX(${26 + (last ? q / last : 0) * (r.clientWidth - 52)}px)`
      nums.forEach((el, k) => {
        const off = Math.abs(k - x.x)
        if (off >= 5 && el.style.visibility === 'hidden') return
        el.style.visibility = off < 5 ? '' : 'hidden'
        el.style.transform = `translateX(${(k - x.x) * tape}px)`
        // Under Apple's glass (home.css, --plain) a number gives way to the one written on it.
        el.style.opacity = off < 0.5 ? `max(var(--plain, 1), ${(off * 1.1).toFixed(3)})` : String(clamp(1 - off * 0.2, 0.12, 1) * 0.62)
      })
      const now = Math.round(q)
      if (now === shown) return
      shown = now
      if (felt) haptic('selection')
      setAt(now)
      told.current?.(items[now].key)
    }
    const loop = frames((dt) => {
      x.step(dt)
      draw()
      return !x.rests()
    })
    const to = (i: number) => {
      x.to = clamp(Math.round(i), 0, last)
      loop.wake()
    }
    go.current = (i) => {
      felt = false
      to(i)
    }
    /** Past either end it gives a little. */
    const hold = (p: number) => {
      x.set(p < 0 ? p * 0.3 : p > last ? last + (p - last) * 0.3 : p)
      draw()
    }
    const off = [
      dragX(b, {
        start: () => ((felt = true), loop.stop(), (from = x.x)),
        move: (p) => hold(from - p.dx / b.offsetWidth),
        end: (p) => {
          const lands = x.x - (throwTo(p.vx) * 0.4) / b.offsetWidth
          x.v = -p.vx / b.offsetWidth
          to(Math.round(from) + (Math.abs(lands - from) > 0.2 ? Math.sign(lands - from) : 0))
        },
      }),
    ]
    if (tape)
      off.push(
        dragX(r, {
          start: () => ((felt = true), loop.stop(), (from = x.x)),
          move: (p) => hold(from - p.dx / tape),
          end: (p) => {
            x.v = -p.vx / tape
            to(x.x - (throwTo(p.vx) * 1.6) / tape)
          },
        }),
      )
    const tap = (e: MouseEvent) => {
      if (!tape || !e.detail) return
      felt = true
      to(x.x + (e.clientX - r.getBoundingClientRect().left - r.clientWidth / 2) / tape)
    }
    r.addEventListener('click', tap)
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : null
    seen?.observe(b)
    draw()
    return () => {
      loop.stop()
      seen?.disconnect()
      r.removeEventListener('click', tap)
      off.forEach((f) => f())
    }
    // The items are fixed for as long as the box stands: their keys say whether they are the same.
  }, [items.map((i) => i.key).join(), tape])

  // Apple's glass has the number written on it: told as it changes.
  useEffect(glassNow, [at])

  const now = items[Math.min(at, last)]
  const inner = items.map((i) => (
    <span key={i.key} className="sb-it" aria-hidden="true">
      {i.body}
    </span>
  ))
  return (
    <div className={`sb ${className}`} dir="ltr">
      <div className="sb-box sq" ref={box}>
        {now.href ? (
          <a className="sb-in" href={now.href} aria-label={now.name}>
            {inner}
          </a>
        ) : (
          <div className="sb-in">{inner}</div>
        )}
      </div>
      <div className="sb-rail sq" ref={rail} data-steps={tape ? undefined : ''}>
        {!tape && items.map((i, k) => <i key={i.key} style={{ left: `calc(26px + (100% - 52px) * ${last ? k / last : 0})` }} />)}
        <u ref={knob} className={tape ? 'mid' : ''}>
          <Glass className="fill" radius={15} />
        </u>
        {tape > 0 && items.map((i, k) => <s key={i.key}>{i.tick ?? k + 1}</s>)}
        <input type="range" min={0} max={last} step={1} value={at} onChange={(e) => go.current(+e.target.value)} aria-label={label} aria-valuetext={now.name} />
      </div>
    </div>
  )
}
SlideBox.TAPE = TAPE
