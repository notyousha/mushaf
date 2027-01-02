import { useCallback, useEffect, useRef, useState } from 'react'
import { send } from '../native/shell'
import { quiet } from './playTime'

/** Letters only, and those a listener writes in more than one way made one: for comparing, never for showing. */
const plain = (w: string) =>
  w
    .normalize('NFC')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-غف-ي]/g, '')
/** The same word, or one letter off: a listener often misses a joining letter. */
function near(a: string, b: string) {
  if (a === b) return true
  if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const [x, y] = [a.slice(i), b.slice(i)]
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1)
}
/** Said before a surah, and no part of this one. */
const BEFORE = new Set(['اعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم', 'بسم', 'الرحمن', 'الرحيم'])

/**
 * Which of the surah's words are in what was heard, in their order, from `from` on. A word the listener missed is passed
 * over (two at most) and stays unlit: only what was heard lights.
 */
export function follow(said: string, words: string[], from = 0): number[] {
  const want = words.map(plain)
  const got = said.split(/\s+/).map(plain).filter(Boolean)
  const out: number[] = []
  let at = from
  got.forEach((g, i) => {
    if (BEFORE.has(g) || got[i - 1] === 'بسم') return
    for (let k = at; k < Math.min(at + 3, want.length); k++)
      if (near(g, want[k])) {
        out.push(k)
        at = k + 1
        return
      }
  })
  return out
}

const shell = () => window.MushafNative
const post = (payload: string[] | null) => send('ear', payload)

/**
 * The welcome's Al-Ikhlas, heard at the first tap: Apple's own listener over the internet, in the iPhone app, while the
 * app's own is not on the phone yet. The one place the reader's voice leaves the phone; the owner asked for it on 24
 * December and the screen says so before the tap.
 */
export function useOnlineEar(words: string[]) {
  const [can, setCan] = useState(() => !!shell()?.ear)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState<ReadonlySet<number>>(() => new Set())
  const levelEl = useRef<HTMLElement | null>(null)
  const list = useRef(words)
  list.current = words
  /** Where the listener's present text begins in the surah, and that text's length: Apple starts a new one after a pause. */
  const run = useRef({ from: 0, next: 0, length: 0 })

  const stop = useCallback(() => {
    post(null)
    levelEl.current?.style.setProperty('--lvl', '0')
    setListening(false)
  }, [])
  useEffect(() => {
    const s = shell()
    if (!s?.ear) return
    s.ear = (kind, value) => {
      if (kind === 'level') levelEl.current?.style.setProperty('--lvl', Math.min(1, Math.max(0, ((value as number) + 60) / 45)).toFixed(3))
      else if (kind === 'air') levelEl.current?.style.setProperty('--air', Number(value).toFixed(3))
      else if (kind === 'words') {
        const text = String(value)
        const length = text.split(/\s+/).length
        const r = run.current
        if (length < r.length / 2) r.from = r.next
        r.length = length
        const found = follow(text, list.current, r.from)
        if (!found.length) return
        r.next = Math.max(r.next, found[found.length - 1] + 1)
        setHeard((h) => (found.every((i) => h.has(i)) ? h : new Set([...h, ...found])))
      } else if (kind === 'state') {
        setListening(value === 'on')
        // Refused, or not to be had: the app's own listener takes over, download and all.
        if (value === 'denied' || value === 'failed') setCan(false)
        if (value !== 'on') levelEl.current?.style.setProperty('--lvl', '0')
      }
    }
    const away = () => document.hidden && stop()
    document.addEventListener('visibilitychange', away)
    return () => {
      document.removeEventListener('visibilitychange', away)
      post(null)
    }
  }, [stop])

  const toggle = () => {
    if (listening) return stop()
    quiet.now()
    run.current = { from: 0, next: 0, length: 0 }
    setHeard(new Set())
    post(list.current)
  }
  const next = heard.size ? Math.max(...heard) + 1 : 0
  return { can, listening, heard, next, toggle, stop, levelEl }
}
