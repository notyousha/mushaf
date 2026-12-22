import { useEffect, useRef } from 'react'
import { SPRINGS, clamp, getGlassEngine, lerp, stepSpring, type GlassView, type Rgb, type Spring } from './engine'
import { zoomOf } from './glass-lens'

/**
 * The player's position knob as glass: held, it swells into a clear lens that bends the track and the ayah marks
 * under it; let go, it settles back into the white knob. The range input stays the control, this only draws.
 */
export default function ScrubLens() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const root = canvas?.parentElement
    const input = root?.querySelector('input')
    const track = root?.querySelector<HTMLElement>('.pl-track')
    const ctx = canvas?.getContext('2d')
    const engine = getGlassEngine()
    if (!canvas || !root || !input || !track || !ctx || !engine) return
    let active = false
    let held = false
    const x: Spring = { x: 0, v: 0 }
    const press: Spring = { x: 0, v: 0 }
    const white: Rgb = [1, 1, 1]
    const goal = () => (Number(input.max) ? clamp(Number(input.value) / Number(input.max)) : 0) * root.getBoundingClientRect().width
    const stop = () => {
      active = held = false
      press.x = press.v = 0
      delete root.dataset.lens
      view.dirty = true
    }
    const view: GlassView = {
      canvas,
      ctx,
      dirty: false,
      visible: true,
      step: (dt, still) => {
        if (!active) return false
        if (still) {
          stop()
          return false
        }
        const a = stepSpring(x, goal(), SPRINGS.drag, dt)
        const b = stepSpring(press, held ? 1 : 0, SPRINGS.press, dt)
        if (!held && !a && !b) stop()
        return a || b
      },
      lens: () => {
        if (!active) return null
        const z = zoomOf(root)
        canvas.style.zoom = String(1 / z)
        const box = root.getBoundingClientRect()
        const p = clamp(press.x, -0.1, 1.15)
        const pc = clamp(p)
        const pad = 34 * z
        const hx = lerp(7, 27, p) * z
        const hy = lerp(7, 15, p) * z
        const surface = engine.resolveColor(getComputedStyle(root).getPropertyValue('--bg') || '#000')
        return {
          left: -pad,
          top: -pad,
          width: box.width + 2 * pad,
          height: box.height + 2 * pad,
          unit: (hy * 2) / 108,
          cx: pad + x.x,
          cy: pad + box.height / 2,
          hx,
          hy,
          radius: 999,
          bodyX: 0,
          bevel: lerp(34, 56, pc),
          shadow: 0.12,
          shadowSoftness: 30,
          shadowOffset: 14,
          strength: pc,
          color: white,
          surface: [surface[0], surface[1], surface[2]],
          edgeClear: 0,
          refraction: {
            paint: (back, front) => {
              for (const c of [back, front]) {
                const bar = (el: Element, r: number) => {
                  const b = el.getBoundingClientRect()
                  c.beginPath()
                  c.roundRect(pad + b.left - box.left, pad + b.top - box.top, b.width, b.height, Math.min(r * z, b.width / 2, b.height / 2))
                  c.fillStyle = getComputedStyle(el).backgroundColor
                  c.fill()
                }
                bar(track, 3)
                for (const el of track.querySelectorAll('i, u')) bar(el, el.tagName === 'I' ? 3 : 1)
              }
            },
            refract: 34 * pc,
            magnify: 0.18 * pc,
            dispersion: 0.12 * pc,
            blurCenter: lerp(4, 0.35, pc),
            blurEdge: lerp(4, 2.2, pc),
            frost: 1 - pc,
          },
          screenX: box.left + x.x,
          screenY: box.top + box.height / 2,
        }
      },
      // The white knob goes only once the glass has drawn.
      drawn: () => {
        if (active) root.dataset.lens = ''
      },
      lost: stop,
    }
    const down = () => {
      held = true
      if (!active) {
        x.x = goal()
        x.v = 0
      }
      active = true
      engine.wake()
    }
    const move = () => held && engine.wake()
    const up = () => {
      if (!held) return
      held = false
      engine.wake()
    }
    root.addEventListener('pointerdown', down)
    input.addEventListener('input', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    engine.add(view)
    return () => {
      root.removeEventListener('pointerdown', down)
      input.removeEventListener('input', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      engine.remove(view)
      delete root.dataset.lens
    }
  }, [])
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'absolute', zIndex: 3, maxWidth: 'none', pointerEvents: 'none', width: 0, height: 0 }} />
}
