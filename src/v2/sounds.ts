import { lsKey } from '../storage/ns'

/**
 * The app's own two sounds, made on the spot from sine waves (no file to download, no licence): a soft swell when the
 * app opens, and a low double tap when a recitation mistake is caught. Both follow the Sounds setting.
 */
const KEY = lsKey('v2-sounds')
export const soundsOn = () => localStorage.getItem(KEY) !== 'off'
export const setSounds = (on: boolean) => (on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off'))

let ctx: AudioContext | null = null
const context = () => (typeof AudioContext === 'undefined' ? null : (ctx ??= new AudioContext()))

type Note = { hz: number; at: number; rise: number; fall: number; level: number }
function sound(c: AudioContext, notes: Note[], start = c.currentTime + 0.02) {
  const out = c.createGain()
  out.connect(c.destination)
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
  setTimeout(() => out.disconnect(), (end + 0.4) * 1000)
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
const WRONG: Note[] = [
  { hz: 311, at: 0, rise: 0.006, fall: 0.11, level: 0.2 },
  { hz: 233, at: 0.13, rise: 0.006, fall: 0.19, level: 0.22 },
]

/**
 * With the opening. A browser that wants a touch before any sound (Safari, and Chrome in a tab) leaves the context
 * suspended: then nothing plays late over the app; a touch on the opening itself still brings it in.
 */
export function openingSound(until: number) {
  const c = soundsOn() ? context() : null
  if (!c) return
  const play = () => performance.now() < until && sound(c, OPENING)
  if (c.state === 'running') return play()
  const t = performance.now()
  void c.resume().then(() => performance.now() - t < 400 && play(), () => {})
}

/** From a tap: lets later sounds play without one (the mistake sound comes while the reader's hands are still). */
export const unlockSounds = () => void context()?.resume()

let lastWrong = 0
export function wrongSound() {
  const c = soundsOn() ? context() : null
  // Several words found missing at once are one mistake to the ear.
  if (!c || performance.now() - lastWrong < 700) return
  lastWrong = performance.now()
  void c.resume().then(() => sound(c, WRONG), () => {})
}
