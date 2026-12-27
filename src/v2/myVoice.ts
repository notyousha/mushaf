import { NS, lsKey, lsPut } from '../storage/ns'

/**
 * The reader's own voice at each slip, kept on this device so that it can be heard again another day: the latest one for a
 * word, the newest hundred words. Never sent, and not part of a backup. Off, and emptied, in Settings.
 */
const CACHE = `${NS}-my-voice`
const MOST = 100
const OFF = lsKey('v2-my-voice-off')
// A made-up https address, as the model's (recite/worker.ts): the iPhone app's own is not one a cache takes.
const url = (k: string) => `https://my-voice.invalid/${k}`

export const keepsVoice = () => localStorage.getItem(OFF) !== '1'
export const setKeepsVoice = (on: boolean) => lsPut(OFF, on ? '' : '1')

/** One at a time, or two slips at once would each miss what the other wrote. */
let last: Promise<unknown> = Promise.resolve()
const inTurn = <T>(f: () => Promise<T>, none: T): Promise<T> => {
  // No storage, or a full one, never stops a recitation: the sound is only not kept.
  const p = last.then(f).catch(() => none)
  last = p
  return p
}

export const keepVoice = (k: string, sound: Blob) =>
  inTurn(async () => {
    if (!keepsVoice()) return
    const c = await caches.open(CACHE)
    // Taken out first, so that it goes in again as the newest.
    await c.delete(url(k))
    await c.put(url(k), new Response(sound))
    const all = await c.keys()
    for (const old of all.slice(0, -MOST)) await c.delete(old)
  }, undefined)

export const voiceOf = (k: string): Promise<Blob | null> => inTurn(async () => (await (await (await caches.open(CACHE)).match(url(k)))?.blob()) ?? null, null)
export const dropVoice = (ks: string[]) =>
  inTurn(async () => {
    const c = await caches.open(CACHE)
    for (const k of ks) await c.delete(url(k))
  }, undefined)
/** False when they could not be deleted: that must be said, not passed over. */
export const dropAllVoice = () => inTurn(async () => (await caches.delete(CACHE), true), false)
