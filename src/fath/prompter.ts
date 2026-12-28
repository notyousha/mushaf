import { getAudio } from '../db/audio'
import { loadTimings } from '../mushaf/data'
import { seekTable, type SeekTable } from '../player/exact'

/**
 * The voice of Fath: Sheikh Muhammad Barhaji, from the Prophet's Mosque. His is the one recitation here with every word
 * of the Quran timed by its publishers (QUA, CC BY 4.0) and the byte of every tenth frame known. The other mosque
 * recordings are timed by our own alignment, good to an ayah and not to a word: they would say the wrong word.
 */
export const VOICE = 'burhaji-nabawi'

/** Words made ready ahead of the reader, so that help begins the moment it is due. */
export const AHEAD = 12
/** Seconds of the sound before a word, so that its first letter is whole. */
const LEAD = 0.04
/** Frames decoded before the place wanted: an MP3 frame leans on those before it. In table steps (ten frames each). */
const RUN_IN = 1

export type Timed = { key: string; from: number; to: number }

/** Every word of a surah with where it is said (seconds). The last word runs to the end of the recording. */
export function wordsOf(surah: number, verses: [number, number[]][], total: number): Timed[] {
  const all = verses.flatMap(([a, starts]) => starts.map((ms, i) => ({ key: `${surah}:${a}:${i + 1}`, from: ms / 1000 })))
  return all.map((w, i) => ({ ...w, to: all[i + 1]?.from ?? total }))
}

/** The bytes that hold a stretch of the recording, and the time their first frame begins. */
export function bytesFor(t: Pick<SeekTable, 'at' | 'step'>, from: number, to: number): { a: number; b: number; starts: number } {
  const k = Math.max(0, Math.min(Math.floor(from / t.step), t.at.length - 1) - RUN_IN)
  const e = Math.ceil(to / t.step) + 1
  return { a: t.at[k], b: e < t.at.length ? t.at[e] : Infinity, starts: k * t.step }
}

type Held = { lo: number; hi: number; starts: number; sound: AudioBuffer }

export function createPrompter() {
  /** Made in the tap, or an iPhone never lets it sound. */
  let ctx: AudioContext | null = null
  let table: SeekTable | null = null
  let saved: Blob | null = null
  let words: Timed[] = []
  let place = new Map<string, number>()
  let held: Held | null = null
  let coming: { lo: number; hi: number; p: Promise<Held | null> } | null = null
  let playing: AudioBufferSourceNode | null = null
  let open = 0

  const cut = async (lo: number, hi: number): Promise<Held | null> => {
    const mine = open
    if (!table || !ctx || !words[lo]) return null
    const { a, b, starts } = bytesFor(table, Math.max(0, words[lo].from - LEAD), words[hi - 1].to)
    try {
      const bytes = saved
        ? await saved.slice(a, Math.min(b, saved.size)).arrayBuffer()
        : await fetch(table.open, { headers: { Range: `bytes=${a}-${b === Infinity ? '' : b - 1}` } }).then((r) => (r.status === 206 ? r.arrayBuffer() : null))
      if (!bytes) return null
      const sound = await ctx.decodeAudioData(bytes)
      return mine === open ? { lo, hi, starts, sound } : null
    } catch {
      return null
    }
  }

  const ready = async (lo: number, hi: number): Promise<Held | null> => {
    if (held && held.lo <= lo && held.hi >= hi) return held
    if (!coming || coming.lo > lo || coming.hi < hi) {
      const p = cut(lo, Math.min(words.length, Math.max(hi, lo + AHEAD)))
      const c = { lo, hi: Math.min(words.length, Math.max(hi, lo + AHEAD)), p }
      coming = c
      void p.then((h) => {
        if (coming === c) coming = null
        if (h) held = h
      })
      return p
    }
    return coming.p
  }

  const hush = () => {
    const n = playing
    playing = null
    n?.stop()
  }

  return {
    /** Call from the tap that starts the listening. */
    unlock() {
      ctx ??= new AudioContext()
      void ctx.resume()
    },
    /** False when this surah cannot be read out here: no connection and not saved. The word is then only shown. */
    async load(surah: number): Promise<boolean> {
      const mine = ++open
      hush()
      table = held = coming = null
      words = []
      const [timings, copy] = await Promise.all([loadTimings(VOICE).catch(() => null), getAudio(VOICE, surah).catch(() => null)])
      const t = await seekTable(VOICE, surah, copy ?? undefined).catch(() => null)
      if (mine !== open || !t || !timings?.surahs[surah]) return false
      table = t
      saved = copy
      words = wordsOf(surah, timings.surahs[surah], t.total)
      place = new Map(words.map((w, i) => [w.key, i]))
      return true
    },
    /** The reader is about to need these words. */
    prepare(key: string) {
      const i = place.get(key)
      if (i !== undefined) void ready(i, Math.min(words.length, i + 3))
    },
    /** Says from one word to another, both included. True once it has been heard to its end. */
    async say(from: string, to: string): Promise<boolean> {
      const lo = place.get(from)
      const last = place.get(to)
      if (lo === undefined || last === undefined || !ctx) return false
      const mine = open
      const h = await ready(lo, last + 1)
      if (!h || mine !== open) return false
      // A call or another app stops the clock, and what is started then is never heard.
      if (ctx.state !== 'running') await ctx.resume().catch(() => {})
      hush()
      const at = Math.max(0, words[lo].from - LEAD - h.starts)
      const long = words[last].to - h.starts - at
      if (long <= 0 || at >= h.sound.duration) return false
      const node = ctx.createBufferSource()
      const soft = ctx.createGain()
      node.buffer = h.sound
      node.connect(soft).connect(ctx.destination)
      const t0 = ctx.currentTime
      soft.gain.setValueAtTime(0, t0)
      soft.gain.linearRampToValueAtTime(1, t0 + 0.03)
      soft.gain.setValueAtTime(1, t0 + Math.max(0.03, long - 0.05))
      soft.gain.linearRampToValueAtTime(0, t0 + long)
      playing = node
      return new Promise((done) => {
        // A clock that has stopped never says that the sound has ended.
        const late = setTimeout(() => node.stop(), (long + 3) * 1000)
        node.onended = () => {
          clearTimeout(late)
          const whole = playing === node
          if (whole) playing = null
          done(whole)
        }
        node.start(t0, at, long)
      })
    },
    stop: hush,
    dispose() {
      open++
      hush()
      void ctx?.close()
      ctx = null
    },
  }
}
export type Prompter = ReturnType<typeof createPrompter>
