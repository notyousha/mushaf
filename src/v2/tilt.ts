import { useEffect, useSyncExternalStore, type RefObject } from 'react'
import { lsKey } from '../storage/ns'

/**
 * The Haramain cards' photos shift a few pixels as the phone tilts. Off until
 * the reader turns it on in Settings: iOS asks for motion permission, and that
 * request has to come from a tap.
 */
const KEY = lsKey('v2-tilt')
const listeners = new Set<() => void>()
const tiltOn = () => localStorage.getItem(KEY) === 'on'
export const useTiltSetting = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    tiltOn,
  )

type Askable = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }

/** Call from the tap. Returns false when the phone declines. */
export async function setTilt(on: boolean): Promise<boolean> {
  if (on) {
    const ask = (window.DeviceOrientationEvent as Askable | undefined)?.requestPermission
    if (ask && (await ask().catch(() => 'denied')) !== 'granted') return false
  }
  localStorage.setItem(KEY, on ? 'on' : 'off')
  listeners.forEach((f) => f())
  return true
}

/** Writes --tx and --ty (px) on the element, smoothed, without renders. */
export function useTilt(ref: RefObject<HTMLElement | null>) {
  const on = useTiltSetting()
  useEffect(() => {
    const el = ref.current
    if (!on || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const MAX = 9
    const clamp = (v: number) => Math.max(-1, Math.min(1, v))
    let goal = { x: 0, y: 0 }
    const cur = { x: 0, y: 0 }
    let raf = 0
    const tick = () => {
      cur.x += (goal.x - cur.x) * 0.12
      cur.y += (goal.y - cur.y) * 0.12
      el.style.setProperty('--tx', `${cur.x.toFixed(2)}px`)
      el.style.setProperty('--ty', `${cur.y.toFixed(2)}px`)
      raf = Math.abs(goal.x - cur.x) + Math.abs(goal.y - cur.y) > 0.02 ? requestAnimationFrame(tick) : 0
    }
    // gamma: left-right tilt; beta: front-back, about 45 degrees when the phone is held to read.
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      goal = { x: -clamp(e.gamma / 30) * MAX, y: -clamp((e.beta - 45) / 30) * MAX }
      if (!raf) raf = requestAnimationFrame(tick)
    }
    addEventListener('deviceorientation', onTilt)
    return () => {
      removeEventListener('deviceorientation', onTilt)
      cancelAnimationFrame(raf)
      el.style.removeProperty('--tx')
      el.style.removeProperty('--ty')
    }
  }, [on, ref])
}

const held: [number, number] = [0, 0]
/** How the phone is held now, eased, -1 to 1 each way; nothing until the reader turns tilt on. For the scene. */
export const tiltNow = (): readonly [number, number] => held
export function useTilting() {
  const on = useTiltSetting()
  useEffect(() => {
    if (!on) return
    const clamp = (v: number) => Math.max(-1, Math.min(1, v))
    const read = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      held[0] += (clamp(e.gamma / 30) - held[0]) * 0.15
      held[1] += (clamp((e.beta - 45) / 30) - held[1]) * 0.15
    }
    addEventListener('deviceorientation', read)
    return () => {
      removeEventListener('deviceorientation', read)
      held[0] = held[1] = 0
    }
  }, [on])
}
