import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'

/** The app's one accent colour, for buttons, progress and links. The values for each theme are in tokens.css. */
export const ACCENTS = [
  { id: 'gold', label: 'Gold', dot: '#c9a45c' },
  { id: 'emerald', label: 'Emerald', dot: '#2f9e6e' },
  { id: 'sapphire', label: 'Sapphire', dot: '#4a7fd6' },
  { id: 'rose', label: 'Rose', dot: '#c9677c' },
] as const
export type Accent = (typeof ACCENTS)[number]['id']
const KEY = lsKey('v2-accent')
let now: Accent = ACCENTS.find((a) => a.id === (typeof localStorage === 'undefined' ? '' : localStorage.getItem(KEY)))?.id ?? 'gold'
const subs = new Set<() => void>()
const paint = () => typeof document !== 'undefined' && void (document.documentElement.dataset.v2Accent = now)
paint()
export function setAccent(a: Accent) {
  now = a
  localStorage.setItem(KEY, a)
  paint()
  subs.forEach((f) => f())
}
export const useAccent = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => now,
  )
