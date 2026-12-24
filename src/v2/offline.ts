import { useEffect, useRef, useState } from 'react'
import { createRecognizer, type Recognizer } from '../recite/client'
import { NS, lsKey, lsPut } from '../storage/ns'
import { requestPersistence } from '../storage/quota'
import { READY_KEY } from './useRecitation'
import { TRANSLATIONS, defaultFor } from '../mushaf/translations'
import { useReader } from './readerPrefs'
import { useLang, type Lang2 } from './words'

/**
 * Reading with no internet. The service worker holds the app, the Quran's text, all 604 pages of the app's own print
 * and its fonts from the first visit. A translation is a file of its own: the reader's one is fetched quietly once the
 * app is idle, the rest when asked for. The King Fahd and IndoPak prints stay online (see qf.ts).
 */
const BASE = import.meta.env?.BASE_URL ?? '/'
const urlOf = (id: string) => `${BASE}trans/${id}.json`
export const meaningOf = (chosen: string, lang: Lang2) => chosen || defaultFor(lang)

const hasSW = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof caches !== 'undefined'
export const isKept = async (id: string) => hasSW() && !!(await caches.match(urlOf(id)))
/** Through the service worker, which is what keeps it: a page it does not control yet waits for it. */
export async function keepTranslation(id: string): Promise<boolean> {
  if (!hasSW()) return false
  if (await isKept(id)) return true
  await navigator.serviceWorker.ready
  const r = await fetch(urlOf(id))
  await r.arrayBuffer()
  return r.ok
}
export async function pagesKept(): Promise<boolean> {
  if (!hasSW()) return false
  for (const name of await caches.keys())
    for (const r of await (await caches.open(name)).keys()) if (r.url.includes(BASE) && /\/mushaf-layout-[\w-]+\.js/.test(r.url)) return true
  return false
}

/** Fetches the reader's translation once, when nothing else is going on. Not for a reader who asked their phone to save data. */
export function useKeepReading() {
  const id = meaningOf(useReader().meaning, useLang())
  useEffect(() => {
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
    const timer = setTimeout(() => void keepTranslation(id).catch(() => {}), 8000)
    return () => clearTimeout(timer)
  }, [id])
}

/** For Settings: what can be read right now with no internet. Null while looking. */
export function useOfflineReading() {
  const [state, setState] = useState<{ pages: boolean; kept: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const look = async () => {
    const kept: string[] = []
    for (const x of TRANSLATIONS) if (await isKept(x.id)) kept.push(x.id)
    setState({ pages: await pagesKept(), kept })
  }
  useEffect(() => void look().catch(() => setState({ pages: false, kept: [] })), [])
  const saveTranslations = async () => {
    setBusy(true)
    setFailed(false)
    try {
      for (const x of TRANSLATIONS) {
        if (!(await keepTranslation(x.id))) throw new Error(x.id)
        await look()
      }
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }
  return { state, busy, failed, saveTranslations }
}

/** Voice following needs the model, the text it matches against and the runtime, all three on this device. */
async function voiceKept(): Promise<boolean> {
  if (!hasSW()) return false
  const own = (await (await caches.open(`${NS}-recite-models`)).keys()).map((r) => r.url)
  const runtime = await caches.match(`${BASE}recite/v3/runtime/ort-wasm-simd-threaded.wasm`)
  return own.length > 1 && own.some((u) => u.includes('reference')) && !!runtime
}

const WANTED = lsKey('v2-voice-wanted')
/** Voice following asked for in the welcome: it comes down behind the app, with no one waiting for it. */
export const wantVoice = () => lsPut(WANTED, '1')
/** Carries on what wantVoice began, each launch until it is here; what has come is kept by the browser's own cache or begun again. */
export function fetchWantedVoice(): () => void {
  if (!localStorage.getItem(WANTED)) return () => {}
  let rec: Recognizer | null = null
  let live = true
  const end = () => {
    rec?.dispose()
    rec = null
  }
  const go = () =>
    void voiceKept()
      .then((kept) => {
        if (kept) localStorage.removeItem(WANTED)
        if (kept || rec || !live || !navigator.onLine) return
        void requestPersistence()
        rec = createRecognizer((e) => {
          if (e.type === 'ready') {
            lsPut(READY_KEY, '1')
            localStorage.removeItem(WANTED)
            end()
          } else if (e.type === 'error') end()
        })
        rec.load()
        // Anyone else who begins to load it takes over: never two downloads of one file.
        addEventListener('voice-load', end, { once: true })
      })
      .catch(() => {})
  // Once the first screen has settled.
  const wait = setTimeout(go, 4000)
  addEventListener('online', go)
  return () => {
    live = false
    clearTimeout(wait)
    removeEventListener('online', go)
    removeEventListener('voice-load', end)
    end()
  }
}

/** For Settings: is voice following ready with no internet, and fetching it here, before it is needed. `got` is the share that has come. */
export function useOfflineVoice() {
  const [ready, setReady] = useState<boolean | null>(null)
  const [got, setGot] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const rec = useRef<Recognizer | null>(null)
  const drop = () => {
    rec.current?.dispose()
    rec.current = null
    setGot(null)
  }
  useEffect(() => {
    void voiceKept().then(setReady, () => setReady(false))
    return () => rec.current?.dispose()
  }, [])
  const save = () => {
    if (rec.current) return
    setFailed(false)
    setGot(0)
    void requestPersistence()
    rec.current = createRecognizer((e) => {
      if (e.type === 'progress') e.stage === 'model' && setGot(e.loaded / e.total)
      else if (e.type === 'ready') {
        lsPut(READY_KEY, '1')
        void voiceKept().then(setReady, () => setReady(false))
        drop()
      } else if (e.type === 'error') {
        setFailed(true)
        drop()
      }
    })
    rec.current.load()
  }
  return { ready, got, failed, save, stop: drop }
}
