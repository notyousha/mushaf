import { lsKey } from '../storage/ns'

/**
 * The app's own sounds, made on the spot from sine waves (no file to download, no licence): a soft swell when the app
 * opens, a small touch on the buttons that record and memorise, and a low double tap when a recitation mistake is
 * caught. All follow the Sounds setting.
 */
const KEY = lsKey('v2-sounds')
export const soundsOn = () => localStorage.getItem(KEY) !== 'off'
export const setSounds = (on: boolean) => (on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off'))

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
const OPENING: Note[] = [
  // The points gather (a breath of low air), then the wordmark lights (one clear touch and its fifth, far softer).
  { hz: 146.8, at: 0, rise: 0.9, fall: 1.4, level: 0.05 },
  { hz: 220, at: 0.15, rise: 0.8, fall: 1.4, level: 0.035 },
  ...bell(587.3, 0.95, 0.075, 1.5),
  ...bell(880, 1.12, 0.035, 1.2),
]
/** The same without the breath, for a first touch that comes after the opening has gone. */
const LATE: Note[] = [...bell(587.3, 0, 0.06, 1.1), ...bell(880, 0.16, 0.03, 0.9)]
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

/** How long after the opening a first touch may still bring its sound. */
const LATE_MS = 12_000
let owed = 0
let late = 0

/**
 * With the opening. A browser that wants a touch before any sound (Safari, and Chrome in a tab) leaves the context
 * suspended: a touch on the opening itself brings it in, or else the first touch soon after (`unlockSounds`).
 */
export function openingSound(until: number) {
  const c = soundsOn() ? context() : null
  if (!c) return
  const play = () => {
    if (performance.now() >= until) return
    owed = 0
    clearTimeout(late)
    sound(c, OPENING, 0.35)
  }
  if (c.state === 'running') return play()
  owed = performance.now() + LATE_MS
  const t = performance.now()
  void c.resume().then(() => performance.now() - t < 400 && play(), () => {})
}

/** From a tap: lets later sounds play without one (the mistake sound comes while the reader's hands are still). */
export function unlockSounds() {
  const c = context()
  if (!c) return
  const due = soundsOn() && performance.now() < owed
  owed = 0
  void c.resume().catch(() => {})
  // A moment later, so a touch that has its own sound, or starts a recitation, takes its place.
  if (due) late = window.setTimeout(() => c.state === 'running' && sound(c, LATE, 0.35), 200)
}

/** A recitation is starting: nothing of ours sounds over it. */
export function hushSounds() {
  owed = 0
  clearTimeout(late)
  for (const g of sounding) g.gain.setTargetAtTime(0, g.context.currentTime, 0.03)
}

/** The buttons that record and memorise. Call from the tap itself. */
export function pressSound(kind: keyof typeof PRESS = 'tap') {
  owed = 0
  clearTimeout(late)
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
