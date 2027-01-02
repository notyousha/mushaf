import { useCallback, useEffect, useRef, useState } from 'react'
import { createRecognizer, type Recognizer } from '../recite/client'
import type { ReciteEvent } from '../recite/events'
import { NS, lsKey, lsPut } from '../storage/ns'
import { wavOf } from '../recite/voice'
import { noteFact } from '../player/mediaSession'
import { dropVoice, keepVoice } from './myVoice'
import { quiet } from './playTime'
import { createReadings, type ReadDone } from './readings'
import { pressSound } from './sounds'
import { requestPersistence } from '../storage/quota'

/** Set once the model has loaded on this device: from then on it is read from the phone, so it may preload. */
export const READY_KEY = lsKey('v2-recite-model')

export type VoicePos = Extract<ReciteEvent, { type: 'position' }>
export type VoiceMistake = Extract<ReciteEvent, { type: 'mistake' }>
export type Passage = { surah: number; fromAyah: number; toAyah: number }
type Phase = 'idle' | 'loading' | 'ready' | 'listening' | 'error'

/** Slips whose sound is kept: a clip is up to 288 KB, and a long sitting may have a hundred. */
const CLIPS = 20
/** The slips with this one added as the newest; past CLIPS the oldest keep their mark and lose their sound. */
export function withSlip(m: Record<string, VoiceMistake>, e: VoiceMistake): Record<string, VoiceMistake> {
  const { [e.id]: was, ...next } = m
  next[e.id] = e.clip || !was?.clip ? e : { ...e, clip: was.clip }
  for (const x of Object.values(next).filter((x) => x.clip).slice(0, -CLIPS)) next[x.id] = { ...x, clip: undefined }
  return next
}

/** Whether a reader is being listened to now: a new build waits for them. */
export const mic = { on: false, stop: () => {} }

/**
 * On-device recitation for the Recite and Hifz screens. The first tap
 * downloads the model (about 48 MB, once) and a second tap listens: iOS only
 * opens the microphone inside a tap, and a download outlasts the tap. After
 * that the model loads from the phone as soon as the screen opens.
 * Audio never leaves the device (src/recite/client.ts).
 */
export function useRecitation(enabled: boolean, onMoved?: (surah: number, key: string) => void, onRead?: ReadDone, onRaw?: (e: ReciteEvent) => void) {
  const rawRef = useRef(onRaw)
  rawRef.current = onRaw
  const readRef = useRef(onRead)
  readRef.current = onRead
  const [readings] = useState(() => createReadings((...x) => readRef.current?.(...x)))
  // Leaving the app may be the last we hear of it.
  useEffect(() => {
    const hidden = () => document.hidden && readings.end()
    document.addEventListener('visibilitychange', hidden)
    return () => document.removeEventListener('visibilitychange', hidden)
  }, [readings])
  const movedRef = useRef(onMoved)
  movedRef.current = onMoved
  const rec = useRef<Recognizer | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  useEffect(() => {
    mic.on = phase === 'listening'
    return () => void (mic.on = false)
  }, [phase])
  const [progress, setProgress] = useState(0)
  const [cached, setCached] = useState(false)
  const [pos, setPos] = useState<VoicePos | null>(null)
  const [mistakes, setMistakes] = useState<Record<string, VoiceMistake>>({})
  const [heard, setHeard] = useState<Set<string>>(() => new Set())
  const [error, setError] = useState('')
  /** Whether the model is already on this phone: null until the cache has been checked. */
  const [stored, setStored] = useState<boolean | null>(() => (localStorage.getItem(READY_KEY) ? true : null))
  /** The listening pill's colour layer: the level is written to it directly, ten times a second, without a render. */
  const levelEl = useRef<HTMLElement | null>(null)
  const smooth = useRef(0)

  /** Slips from before the microphone was last started. */
  const carried = useRef(new Set<string>())
  /** Slips whose sound was put on the device: one withdrawn takes its own away, never an older one's. */
  const voiced = useRef(new Set<string>())
  const opening = useRef(false)
  /** Sound has come in since the microphone was last started. */
  const alive = useRef(false)
  /** Counts the starts: a check belongs to its own. */
  const starts = useRef(0)
  /** Opens the microphone once more, where the phone takes it back in the first moments: going from playing to listening, an iPhone may. */
  const again = useRef<((e: ReciteEvent) => void) | null>(null)
  const onEvent = useCallback((e: ReciteEvent) => {
    rawRef.current?.(e)
    if (e.type === 'progress') {
      setCached(e.fromCache)
      if (e.stage === 'model' && e.total > 1) setProgress(e.loaded / e.total)
      // The phone had thrown the model away: this is the long download again, not a moment's wait with the microphone open.
      if (e.stage === 'model' && !e.fromCache && e.loaded < e.total && localStorage.getItem(READY_KEY)) {
        localStorage.removeItem(READY_KEY)
        setStored(false)
        rec.current?.stop()
        setPhase('loading')
      }
    } else if (e.type === 'ready') {
      lsPut(READY_KEY, '1')
      setStored(true)
      // Ask the phone to keep the model: without this iOS may clear it, and the 48 MB download comes back.
      void requestPersistence()
      setPhase((p) => (p === 'listening' ? p : 'ready'))
    } else if (e.type === 'position') {
      // Unsure for a moment is not gone: the glass stays on the last word heard.
      setPos((p) => (p?.key && (!e.key || e.state === 'lost') ? p : e))
      if (e.state === 'locked' && e.key) {
        const k = e.key
        setHeard((h) => {
          if (h.has(k) && !e.withdrawn.length) return h
          const n = new Set(h)
          n.add(k)
          for (const w of e.withdrawn) n.delete(w)
          return n
        })
      }
    } else if (e.type === 'moved') {
      // The glass goes there at once: the listener opening again at that place takes a moment to say its first word.
      setPos({ type: 'position', key: e.key, expectedKey: null, state: 'locked', confidence: 1, timeMs: 0, withdrawn: [] })
      movedRef.current?.(e.surah, e.key)
    } else if (e.type === 'heard') {
      setHeard((h) => (h.has(e.key) ? h : new Set(h).add(e.key)))
      // Read again after the microphone was stopped and started: that word's old slip is mended.
      setMistakes((m) => {
        const mended = Object.keys(m).filter((id) => carried.current.has(id) && m[id].key === e.key)
        if (!mended.length) return m
        const next = { ...m }
        for (const id of mended) delete next[id]
        return next
      })
    } else if (e.type === 'said') readings.said(e.key, e.of)
    else if (e.type === 'ended') readings.end()
    else if (e.type === 'mistake') {
      if (e.status === 'confirmed' && e.clip) {
        voiced.current.add(e.id)
        void keepVoice(e.key, wavOf(e.clip))
      } else if (e.status === 'uncertain' && voiced.current.delete(e.id)) void dropVoice([e.key])
      if (e.status === 'confirmed') readings.slip(e.id, e.key, e.kind === 'harakat')
      else if (e.status === 'resolved') readings.mended(e.id)
      else if (e.status === 'uncertain') readings.withdrawn(e.id)
      setMistakes((m) => {
        if (e.status !== 'resolved' && e.status !== 'uncertain') return withSlip(m, e)
        const next = { ...m }
        delete next[e.id]
        return next
      })
    } else if (e.type === 'level') {
      // Digital silence is no microphone: a real one always has some noise.
      if (e.db > -95) alive.current = true
      const x = Math.min(1, Math.max(0, (e.db + 60) / 45))
      // Rise fast, fall slowly, as the level-only pill did.
      smooth.current = x > smooth.current ? smooth.current + (x - smooth.current) * 0.6 : smooth.current + (x - smooth.current) * 0.25
      levelEl.current?.style.setProperty('--lvl', smooth.current.toFixed(3))
      levelEl.current?.style.setProperty('--air', (e.air ?? 0).toFixed(3))
    } else if (e.type === 'error') {
      const retry = e.stage === 'microphone' ? again.current : null
      again.current = null
      if (retry) return retry(e)
      noteFact('listening stopped', `${e.stage}: ${e.message}`)
      setError(
        e.stage === 'load'
          ? 'The recognition model could not load. Check the connection and try again.'
          : e.stage === 'microphone'
            ? 'The phone paused the microphone. Tap to go on.'
            : 'Listening stopped after an error. Tap to try again.',
      )
      rec.current?.stop()
      setPhase(rec.current && e.stage === 'microphone' ? 'ready' : 'error')
      levelEl.current?.style.setProperty('--lvl', '0')
      // What fell over does not run again: the next tap makes a new one.
      if (e.stage !== 'microphone') {
        rec.current?.dispose()
        rec.current = null
      }
    }
  }, [readings])

  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent
  const load = useCallback(() => {
    if (!rec.current) rec.current = createRecognizer((e) => onEventRef.current(e))
    setError('')
    setPhase('loading')
    rec.current.load()
  }, [])

  // Preload from the phone once it has been downloaded before; never start a 48 MB download unasked.
  // The cache itself is the record, so a lost flag (or a flag from another install) never asks for the download again.
  useEffect(() => {
    if (!enabled) return
    let live = true
    if (localStorage.getItem(READY_KEY)) {
      if (!rec.current) load()
    } else if ('caches' in window) {
      void caches
        .open(`${NS}-recite-models`)
        .then((c) => c.keys())
        .then((k) => {
          if (!live) return
          setStored(k.length > 0)
          if (k.length && !rec.current) load()
        })
        .catch(() => live && setStored(false))
    } else setStored(false)
    return () => {
      live = false
      rec.current?.dispose()
      rec.current = null
      levelEl.current?.style.setProperty('--lvl', '0')
      readings.end()
      setPhase('idle')
      setPos(null)
    }
  }, [enabled, load, readings])

  /** Call straight from the tap: the microphone has to open inside it. */
  const toggle = useCallback(
    async (passage: Passage) => {
      // On this phone already: the microphone opens in this very tap, and what is said while the model wakes is kept for it.
      const soon = phase === 'ready' || !!localStorage.getItem(READY_KEY)
      pressSound(phase === 'listening' ? 'stop' : soon ? 'start' : 'tap')
      if (phase === 'listening') {
        again.current = null
        rec.current?.stop()
        levelEl.current?.style.setProperty('--lvl', '0')
        setPhase('ready')
        return
      }
      if (phase === 'idle' || phase === 'error') load()
      if (!soon || !rec.current) return
      if (opening.current) return
      opening.current = true
      const mine = rec.current
      alive.current = false
      const nth = ++starts.current
      setPos(null)
      carried.current = new Set(Object.keys(mistakes))
      setError('')
      // Or it would hear the reciter and credit the reader with it.
      quiet.now()
      try {
        const open = () =>
          mine.start(passage).catch(async (err: unknown) => {
            if (err instanceof DOMException && ['NotAllowedError', 'NotFoundError'].includes(err.name)) throw err
            // The phone had not yet let go of the sound that was playing.
            await new Promise((r) => setTimeout(r, 400))
            return rec.current === mine && mine.start(passage)
          })
        if ((await open()) && rec.current === mine) {
          const since = performance.now()
          again.current = (e) => {
            if (performance.now() - since > 8000) return onEventRef.current(e)
            noteFact('microphone opened again', e.type === 'error' ? e.message : '')
            mine.stop()
            mine.start(passage).catch(() => rec.current === mine && onEventRef.current(e))
          }
          setPhase('listening')
          mic.on = true
          mic.stop = () => {
            mic.on = false
            mine.stop()
            levelEl.current?.style.setProperty('--lvl', '0')
            setPhase((p) => (p === 'listening' ? 'ready' : p))
          }
          // A reciter that began while the phone was asking.
          quiet.now()
          // Woken already, so it should hear at once. When it does not, say so, and let the next tap begin afresh.
          // A microphone that does hear has only a busy listener, as on a phone saving its battery: it is given time, then replaced.
          const check = (tries: number) => {
            if (rec.current !== mine || !mic.on || alive.current || nth !== starts.current) return
            if (tries < 2 && mine.hears()) {
              if (tries) mine.revive()
              return void setTimeout(check, 9000, tries + 1)
            }
            noteFact('listening stopped', 'silence')
            mine.dispose()
            rec.current = null
            setError('Listening stopped after an error. Tap to try again.')
            setPhase('error')
          }
          if (phase === 'ready') setTimeout(check, 3500, 0)
        }
      } catch (err) {
        setError(
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Microphone access is off for this app. Allow it in your browser or phone settings, then tap the microphone again.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'No microphone was found. Connect one, or use a phone, then tap the microphone again.'
              : 'The microphone could not be opened. Close other apps using it, then tap the microphone again.',
        )
      } finally {
        opening.current = false
      }
    },
    [phase, load, mistakes],
  )

  /** While listening, follow another surah (mistakes and words heard so far are kept). */
  const retarget = useCallback(
    (passage: Passage) => {
      if (phase !== 'listening') return
      setPos(null)
      rec.current?.retarget(passage)
    },
    [phase],
  )

  /** Start the page over: nothing heard, no mistakes. */
  const resetHeard = useCallback(() => {
    readings.end()
    setHeard(new Set())
    setMistakes({})
  }, [readings])

  /** The app is speaking: the listener is not to hear it. */
  const hush = useCallback((on: boolean) => rec.current?.hush(on), [])

  return { phase, progress, cached, stored, pos, mistakes, heard, error, levelEl, toggle, retarget, resetHeard, hush, excuse: readings.excuse }
}
