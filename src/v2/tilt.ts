import { useEffect, useSyncExternalStore } from 'react'
import { lsKey, lsPut } from '../storage/ns'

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
  lsPut(KEY, on ? 'on' : 'off')
  listeners.forEach((f) => f())
  return true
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
