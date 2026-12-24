import { lsKey, lsPut } from '../storage/ns'

/**
 * The app's own sounds: a short tune of ours when the app opens (a file), and the rest made on the spot from sine waves
 * (no licence): a small touch on the buttons that record and memorise, and a low double tap when a recitation mistake is
 * caught. All follow the Sounds setting.
 */
const KEY = lsKey('v2-sounds')
export const soundsOn = () => localStorage.getItem(KEY) !== 'off'
export const setSounds = (on: boolean) => (on ? localStorage.removeItem(KEY) : lsPut(KEY, 'off'))

let ctx: AudioContext | null = null
const context = () => (typeof AudioContext === 'undefined' ? null : (ctx ??= new AudioContext()))

let hall: ConvolverNode | null = null
/** A small stone room: noise dying away over a second and a half, so a touch rings instead of clicking. */
function room(c: AudioContext) {
  if (hall) return hall
  const b = c.createBuffer(2, c.sampleRate * 1.5, c.sampleRate)
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4
  }
  hall = c.createConvolver()
  hall.buffer = b
  hall.connect(c.destination)
  return hall
}
/** What is sounding now, so a recitation can silence it. */
const sounding = new Set<GainNode>()

type Note = { hz: number; at: number; rise: number; fall: number; level: number }
function sound(c: AudioContext, notes: Note[], wet = 0, start = c.currentTime + 0.02) {
  const out = c.createGain()
  out.connect(c.destination)
  if (wet) {
    const send = c.createGain()
    send.gain.value = wet
    out.connect(send).connect(room(c))
  }
  sounding.add(out)
  let end = 0
  for (const n of notes) {
    const o = c.createOscillator()
    const g = c.createGain()
    o.frequency.value = n.hz
    const t = start + n.at
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(n.level, t + n.rise)
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.rise + n.fall)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + n.rise + n.fall + 0.05)
    end = Math.max(end, n.at + n.rise + n.fall)
  }
  setTimeout(() => (out.disconnect(), sounding.delete(out)), (end + 0.4) * 1000)
}

/** One bell-like touch: a tone with two quieter partials that die sooner. */
const bell = (hz: number, at: number, level: number, fall: number): Note[] => [
  { hz, at, rise: 0.012, fall, level },
  { hz: hz * 2.01, at, rise: 0.008, fall: fall * 0.5, level: level * 0.28 },
  { hz: hz * 3.02, at, rise: 0.006, fall: fall * 0.25, level: level * 0.1 },
]
/** For a tap on the opening, which ends it. */
const TAPPED: Note[] = [...bell(587.3, 0, 0.06, 1.1), ...bell(880, 0.16, 0.03, 0.9)]
/** A touch: a soft wooden tap with a little tone above it. Recording rises, stopping falls. */
const tap = (hz: number, at: number, level: number): Note[] => [
  { hz: hz / 3, at, rise: 0.003, fall: 0.05, level: level * 1.3 },
  { hz, at, rise: 0.004, fall: 0.16, level },
  { hz: hz * 2, at, rise: 0.003, fall: 0.07, level: level * 0.22 },
]
const PRESS = {
  tap: tap(659.3, 0, 0.09),
  start: [...tap(587.3, 0, 0.09), ...tap(880, 0.085, 0.08)],
  stop: [...tap(880, 0, 0.075), ...tap(587.3, 0.085, 0.085)],
}
const WRONG: Note[] = [
  { hz: 311, at: 0, rise: 0.006, fall: 0.11, level: 0.2 },
  { hz: 233, at: 0.13, rise: 0.006, fall: 0.19, level: 0.22 },
]

let tune: Promise<AudioBuffer | null> | null = null
/** Fetched as the app starts, so it is there when the book opens (public/opening.mp3, scripts/make-opening-sound.py). */
export function loadOpeningSound(url: string) {
  tune ??= fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => (b && context()?.decodeAudioData(b)) ?? null)
    .catch(() => null)
}
/**
 * With the opening, and only while it shows: a sound that is late joins at the picture's own moment, or not at all. A
 * browser that wants a touch before any sound (Safari, and Chrome in a tab) keeps the context suspended: then the
 * opening is silent, unless it is tapped itself.
 */
export function openingSound(began: number, tapped = false) {
  const c = soundsOn() ? context() : null
  if (!c) return
  if (tapped) {
    hushSounds()
    return void c.resume().then(() => sound(c, TAPPED, 0.35), () => {})
  }
  void Promise.all([tune, c.state === 'running' ? null : c.resume()]).then(([b]) => {
    const late = (performance.now() - began) / 1000
    if (!b || late > 1) return
    const s = c.createBufferSource()
    const g = c.createGain()
    s.buffer = b
    g.gain.setValueAtTime(0.0001, c.currentTime)
    g.gain.exponentialRampToValueAtTime(1, c.currentTime + 0.04)
    s.connect(g).connect(c.destination)
    s.onended = () => sounding.delete(g)
    sounding.add(g)
    s.start(0, Math.max(0, late))
  }, () => {})
}

/** From a tap: lets later sounds play without one (the mistake sound comes while the reader's hands are still). */
export const unlockSounds = () => void (soundsOn() ? context() : null)?.resume().catch(() => {})

/** A recitation is starting: nothing of ours sounds over it. */
export function hushSounds() {
  for (const g of sounding) g.gain.setTargetAtTime(0, g.context.currentTime, 0.03)
}

/** The buttons that record and memorise. Call from the tap itself. */
export function pressSound(kind: keyof typeof PRESS = 'tap') {
  const c = soundsOn() ? context() : null
  if (!c) return
  if (c.state === 'running') sound(c, PRESS[kind], 0.12)
  else void c.resume().then(() => sound(c, PRESS[kind], 0.12), () => {})
}

let lastWrong = 0
export function wrongSound() {
  const c = soundsOn() ? context() : null
  // Several words found missing at once are one mistake to the ear.
  if (!c || performance.now() - lastWrong < 700) return
  lastWrong = performance.now()
  void c.resume().then(() => sound(c, WRONG), () => {})
}
