import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'

const subs = new Set<() => void>()

/** The colour of the app's glass: the bars, the tab bar, the player's controls. Clear is glass as it always was. */
export const GLASSES = [
  { id: 'clear', label: 'Clear', dot: '' },
  { id: 'gold', label: 'Gold', dot: '#dba93f' },
  { id: 'orange', label: 'Orange', dot: '#ee8a4a' },
  { id: 'rose', label: 'Rose', dot: '#e5738f' },
  { id: 'violet', label: 'Violet', dot: '#9b78e6' },
  { id: 'blue', label: 'Blue', dot: '#4c8ce8' },
  { id: 'teal', label: 'Teal', dot: '#2fb0b6' },
  { id: 'green', label: 'Green', dot: '#41ad74' },
] as const
export type GlassHue = (typeof GLASSES)[number]['id']
const GLASS_KEY = lsKey('v2-glass-hue')
let hue: GlassHue = GLASSES.find((a) => a.id === (typeof localStorage === 'undefined' ? '' : localStorage.getItem(GLASS_KEY)))?.id ?? 'clear'
const stain = () => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const dot = GLASSES.find((g) => g.id === hue)!.dot
  root.toggleAttribute('data-glass-hue', !!dot)
  dot ? root.style.setProperty('--glass-hue', dot) : root.style.removeProperty('--glass-hue')
}
stain()
export function setGlassHue(g: GlassHue) {
  hue = g
  localStorage.setItem(GLASS_KEY, g)
  stain()
  subs.forEach((f) => f())
}
export const useGlassHue = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => hue,
  )
