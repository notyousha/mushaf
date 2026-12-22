import { useSyncExternalStore } from 'react'
import { lsKey } from '../storage/ns'

/** Home's panels, each of which a reader may put away in Settings. */
export const PANELS = [
  { id: 'kept', label: 'Surahs you left half heard' },
  { id: 'prayers', label: 'Today’s prayers' },
  { id: 'cities', label: 'Prayer times side by side' },
  { id: 'latest', label: 'Latest, live and reading' },
  { id: 'taraweeh', label: 'Taraweeh archive' },
  { id: 'practice', label: 'Practice and khatm' },
  { id: 'day', label: 'Reciter of the day' },
] as const
export type Panel = (typeof PANELS)[number]['id']
const KEY = lsKey('v2-home-hidden')
let hidden: ReadonlySet<string> = (() => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.map(String) : [])
  } catch {
    return new Set<string>()
  }
})()
const subs = new Set<() => void>()
export function showPanel(id: Panel, on: boolean) {
  const h = new Set(hidden)
  if (on) h.delete(id)
  else h.add(id)
  hidden = h
  localStorage.setItem(KEY, JSON.stringify([...h]))
  subs.forEach((f) => f())
}
export const useHiddenPanels = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => hidden,
  )
