import { useSyncExternalStore } from 'react'
import { STRICT_FILES } from '../recite/strictFiles'
import type { StrictCommand, StrictEvent } from '../recite/strictWorker'
import { pageForKey } from '../mushaf/data'
import { NS, lsKey, lsPut } from '../storage/ns'
import { requestPersistence } from '../storage/quota'
import { wavOf } from '../recite/voice'
import { keepDoubt } from './doubts'
import { keepVoice } from './myVoice'
import { recordMaybe } from './practice'

/**
 * Strict mode: a second listener for single letters (Muaalem), off until the reader asks for it and has seen its notice.
 * What it doubts is kept with the mistakes as "possible", in a colour of its own. Everything runs on the device.
 */
const ON_KEY = lsKey('v2-strict')
const CACHE = `${NS}-strict-model`
export type StrictState = { on: boolean; phase: 'idle' | 'loading' | 'ready' | 'error'; progress: number; error: string }
let state: StrictState = { on: typeof localStorage !== 'undefined' && localStorage.getItem(ON_KEY) === '1', phase: 'idle', progress: 0, error: '' }
const subs = new Set<() => void>()
const put = (x: Partial<StrictState>) => {
  state = { ...state, ...x }
  subs.forEach((f) => f())
}
export const useStrict = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
  )
export const strictOn = () => state.on
/** Megabytes, once; the runtime's 11 besides the files. */
export const STRICT_MB = Math.round(([...STRICT_FILES.model, STRICT_FILES.bands, STRICT_FILES.sounds].reduce((a, f) => a + f.bytes, 0) + 11_131_135) / 1e6)

let worker: Worker | null = null
let leaving = 0
/** A screen that listens is open: until it closes the model stays awake. */
let wanted = false
const send = (c: StrictCommand, t: Transferable[] = []) => worker?.postMessage(c, t)
const quit = () => {
  clearTimeout(leaving)
  worker?.terminate()
  worker = null
}
function onEvent(e: StrictEvent) {
  if (e.type === 'progress') put({ progress: e.loaded / e.total })
  else if (e.type === 'ready') {
    put({ phase: 'ready', error: '' })
    // Or the phone may clear it, and the long download comes back.
    void requestPersistence()
    if (!wanted) restStrict()
  } else if (e.type === 'maybe') {
    for (const w of e.words) {
      keepDoubt(`${e.ref}:${w.w}`, w)
      if (w.clip) void keepVoice(`${e.ref}:${w.w}`, wavOf(w.clip))
    }
    void pageForKey(`${e.ref}:1`).then((page) => recordMaybe(e.ref, page, e.words.map((w) => w.w)))
  } else {
    put({ phase: 'error', error: /too slow/.test(e.message) ? 'This device is too slow for Strict mode, so it has stopped. Ordinary mistakes are still marked.' : 'Strict mode could not start. Check the connection and try again.' })
    quit()
  }
}
/** Wakes it: from the device once it has been downloaded. */
export function wakeStrict() {
  wanted = true
  start()
}
function start() {
  clearTimeout(leaving)
  if (!state.on || worker) return
  worker = new Worker(new URL('../recite/strictWorker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (m: MessageEvent<StrictEvent>) => onEvent(m.data)
  worker.onerror = (e) => onEvent({ type: 'error', message: e.message || 'The worker failed to start' })
  put({ phase: 'loading', progress: 0, error: '' })
  send({ type: 'load', base: new URL(`${import.meta.env.BASE_URL}recite/strict/`, location.href).href, cache: CACHE, files: STRICT_FILES })
}
/** The first listener's end of the line to it; null when Strict mode is off. */
export function strictLine(): MessagePort | null {
  if (!state.on) return null
  wakeStrict()
  const ch = new MessageChannel()
  send({ type: 'port', port: ch.port2 }, [ch.port2])
  return ch.port1
}
/** Reciting is over: it goes on for a little, to finish the last ayah, then gives its memory back. */
export function restStrict() {
  wanted = false
  clearTimeout(leaving)
  // A download goes on to its end; `ready` comes back here.
  if (state.phase === 'loading') return
  leaving = window.setTimeout(() => {
    quit()
    if (state.phase !== 'error') put({ phase: 'idle' })
  }, 20_000)
}
/** Turned on, it downloads at once where it has not been; the reader has been told the size. */
export function setStrict(on: boolean) {
  lsPut(ON_KEY, on ? '1' : '0')
  quit()
  put({ on, phase: 'idle', progress: 0, error: '' })
  if (on) start()
}
/** Whether the model is on this device. */
export async function strictStored(): Promise<boolean> {
  if (!('caches' in globalThis)) return false
  return (await caches.has(CACHE)) && (await (await caches.open(CACHE)).keys()).length >= STRICT_FILES.model.length + 2
}
export async function deleteStrict() {
  setStrict(false)
  await caches.delete(CACHE)
}
