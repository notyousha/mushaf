import { openDB } from 'idb'

/**
 * Until the App Store the iPhone app opened the preview, which keeps everything under its own names. The first opening of the
 * real app there copies the reader's own things across: what is already here wins, and nothing is taken away from the preview.
 * Only in the iPhone app: in a browser the two are separate on purpose.
 * shortcut: downloads and saved pages are not copied (hundreds of MB before the first screen); they are fetched again.
 */
const OLD = 'mushaf-preview'
const DONE = 'mushaf:from-preview'
const STORES = ['prefs', 'stumbles', 'pages', 'faces']
// These say that something is kept on the phone, and it is not copied.
const NOT = ['v2-print-words', 'v2-print-round', 'v2-recite-model', 'ia-nodes'].map((k) => `${OLD}:${k}`)

const oldKeys = () => Object.keys(localStorage).filter((k) => (k.startsWith(`${OLD}:`) || k.startsWith(`${OLD}.`)) && !NOT.includes(k))

/** True once something has come across and that is noted, so that the page may be read again with it. */
export async function carry(db: Awaited<ReturnType<typeof import('../db').getDB>>): Promise<boolean> {
  if (localStorage.getItem(DONE) !== null) return false
  const any = oldKeys().length > 0
  if ((await indexedDB.databases()).some((d) => d.name === OLD)) {
    const old = await openDB(OLD)
    for (const s of STORES) {
      if (!old.objectStoreNames.contains(s)) continue
      for (const k of await old.getAllKeys(s)) if ((await db.getKey(s, k)) === undefined) await db.put(s, await old.get(s, k), k)
    }
    old.close()
  }
  const voice = `${OLD}-my-voice`
  if ('caches' in globalThis && (await caches.has(voice))) {
    const [from, to] = await Promise.all([caches.open(voice), caches.open('mushaf-my-voice')])
    for (const r of await from.keys()) if (!(await to.match(r))) await to.put(r, (await from.match(r))!)
  }
  for (const k of oldKeys()) {
    const now = 'mushaf' + k.slice(OLD.length)
    if (localStorage.getItem(now) === null) localStorage.setItem(now, localStorage.getItem(k)!)
  }
  localStorage.setItem(DONE, '1')
  return any && localStorage.getItem(DONE) === '1'
}
