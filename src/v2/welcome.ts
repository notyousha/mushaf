import { useSyncExternalStore } from 'react'
import { lsKey, lsPut } from '../storage/ns'

/** The first launch: shown once, to someone who has never used the app here, and again from Settings when asked for. */
const KEY = lsKey('v2-welcome')
/** The iPhone app's own mark that it looked for a tester's things (storage/fromPreview.ts), set before this is asked: not a use. */
const CARRIED = lsKey('from-preview')
/** Shown on Home when nothing at all is stored here yet; 'open' until it is finished or skipped. A shared link opens what it names. */
export function firstTime(store: Pick<Storage, 'getItem' | 'length' | 'key'> = localStorage, hash = location.hash): boolean {
  const said = store.getItem(KEY)
  if (said !== null) return said === 'open' && atHome(hash)
  const used = Array.from({ length: store.length }, (_, i) => store.key(i) ?? '').some((k) => k.startsWith(lsKey('')) && k !== CARRIED)
  if (!used) lsPut(KEY, 'open')
  return !used && atHome(hash)
}
const atHome = (hash: string) => /^(#\/?2?\/?)?$/.test(hash)
const isNew = () => {
  try {
    return firstTime()
  } catch {
    return false
  }
}
let open = isNew()
const subs = new Set<() => void>()
export function setWelcome(on: boolean) {
  open = on
  if (!on) lsPut(KEY, '1')
  subs.forEach((f) => f())
}
export const useWelcome = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => open,
  )

export type Want = 'read' | 'recite' | 'hifz' | 'listen'
/** Where the app opens after the welcome: the first thing chosen, in this order. */
export function startOf(wants: ReadonlySet<Want>): string {
  if (wants.has('hifz')) return '#/2/hifz/604'
  if (wants.has('recite')) return '#/2/recite/604'
  if (wants.has('read')) return '#/2/mushaf/1'
  if (wants.has('listen')) return '#/2/library/makkah'
  return '#/2'
}
