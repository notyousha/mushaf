import type { getDB } from '../db'
import { isNativeShell, send } from '../native/shell'

/**
 * A first opening of the iPhone app without internet shows the app's own copy of these screens (ios/Sources/AlMauiza/OwnCopy.swift).
 * iOS forgets whatever that copy stores as soon as it is closed, so the app holds it: this tells it what there is, and puts it back
 * into the next opening. In the live site what is already there wins, and then the app lets go of its copy.
 * The app itself puts back localStorage, before the page is drawn; the database is for here.
 * shortcut: a reader's own pictures and voice clips are not held; the live site keeps them from its first opening.
 */
type Kept = { ls: Record<string, string>; db: Partial<Record<Store, [IDBValidKey, unknown][]>> }
type Store = 'prefs' | 'stumbles' | 'pages'
type DB = Awaited<ReturnType<typeof getDB>>
declare global {
  interface Window {
    MauizaKept?: Kept
  }
}
const STORES: Store[] = ['prefs', 'stumbles', 'pages']
// Notes of what this phone has or has done, not the reader's: with the first a tester's own things would never come across.
const NOT = ['from-preview', 'v2-print-words', 'v2-print-round', 'v2-recite-model', 'ia-nodes'].map((k) => `mushaf:${k}`)

export const inOwnCopy = () => isNativeShell() && !!window.MushafNative?.own

export async function putBack(db: DB): Promise<void> {
  const kept = window.MauizaKept
  if (!kept) return
  for (const s of STORES) for (const [k, v] of kept.db[s] ?? []) if ((await db.getKey(s, k)) === undefined) await db.put(s, v, k)
  delete window.MauizaKept
  // Only once it is all in: cut short, the next opening does it again.
  if (!inOwnCopy()) send('kept', null)
}

export async function whatIsHere(db: DB): Promise<Kept> {
  const ls = Object.fromEntries(Object.entries({ ...localStorage }).filter(([k]) => /^mushaf[:.]/.test(k) && !NOT.includes(k))) as Kept['ls']
  const rows = async (s: Store) => {
    const [keys, all] = await Promise.all([db.getAllKeys(s), db.getAll(s)])
    return [s, keys.map((k, i) => [k, all[i]])] as const
  }
  return { ls, db: Object.fromEntries(await Promise.all(STORES.map(rows))) }
}

/** As the app is left, and every few seconds: it may be closed without a word. */
export function keepTelling(db: DB) {
  let told = ''
  const tell = () =>
    void whatIsHere(db).then((k) => {
      const now = JSON.stringify(k)
      if (now === told) return
      told = now
      send('keep', k)
    }, () => {})
  document.addEventListener('visibilitychange', tell)
  setInterval(tell, 4000)
}
