/**
 * The real loudness and pitch of the recitation that is playing, for the Haramain scene.
 *
 * The player's own element is left alone: routing it through Web Audio is for life, a host without CORS headers
 * would then play as silence, and on an iPhone it can stop when the phone locks. Instead a short stretch of the
 * same file around the place being played is fetched, decoded in memory and measured. Nothing is played twice, so
 * this works on an iPhone too, and a downloaded surah (a blob) is read from the device.
 *
 * Where the file cannot be read (no CORS, no ranges, Data Saver) the level is null and the scene keeps its calm.
 *
 * shortcut: a stretch is found by its share of the file's bytes, exact for a constant bit rate and a little out on
 * a variable one; upgrade by serving the levels from the Worker.
 */

import { playTime } from './playTime'

export type Heard = { level: number | null; bands: Float32Array | null }
const NOTHING: Heard = { level: null, bands: null }

/** Measurements a second, and seconds to a stretch. */
export const FPS = 30
const STRETCH = 20
const RATE = 16000
const N = 1024

const saveData = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

/** In-place radix-2 FFT. */
export function fft(re: Float32Array, im: Float32Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const wr = Math.cos((-2 * Math.PI) / len)
    const wi = Math.sin((-2 * Math.PI) / len)
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < len / 2; k++) {
        const a = i + k
        const b = a + len / 2
        const tr = re[b] * cr - im[b] * ci
        const ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
        const next = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = next
      }
    }
  }
}

const EDGES = Array.from({ length: 17 }, (_, i) => Math.round((110 * (4200 / 110) ** (i / 16) * N) / RATE))
const HANN = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))
const db = (v: number) => 20 * Math.log10(v + 1e-6)

const STEP = 10
/** Loudness and 16 pitch bands (110 Hz to 4.2 kHz) from 0 to 1, FPS times a second: 17 numbers to a frame. Pauses after every `STEP` frames. */
function* measuring(x: Float32Array, rate: number): Generator<void, Float32Array> {
  const frames = Math.floor((x.length / rate) * FPS)
  const out = new Float32Array(frames * 17)
  const re = new Float32Array(N)
  const im = new Float32Array(N)
  for (let f = 0; f < frames; f++) {
    const at = Math.round((f * rate) / FPS) - N / 2
    for (let i = 0; i < N; i++) re[i] = (x[at + i] ?? 0) * HANN[i]
    im.fill(0)
    fft(re, im)
    let sum = 0
    for (let b = 0; b < 16; b++) {
      let top = 0
      for (let k = EDGES[b]; k <= Math.max(EDGES[b], EDGES[b + 1] - 1); k++) {
        const p = re[k] * re[k] + im[k] * im[k]
        sum += p
        if (p > top) top = p
      }
      out[f * 17 + 1 + b] = db(Math.sqrt(top))
    }
    out[f * 17] = db(Math.sqrt(sum))
    if (f % STEP === STEP - 1) yield
  }
  // Each against its own loud moments, so a quiet recording moves the scene as much as a loud one. True silence stays dark.
  for (let c = 0; c < 17 && frames; c++) {
    const all = Array.from({ length: frames }, (_, f) => out[f * 17 + c]).sort((a, b) => a - b)
    const loud = Math.max(-20, all[Math.floor(frames * 0.97)])
    for (let f = 0; f < frames; f++) out[f * 17 + c] = Math.max(0, Math.min(1, (out[f * 17 + c] - loud + 27) / 27)) ** 1.35
    yield
  }
  return out
}
export function measure(x: Float32Array, rate = RATE): Float32Array {
  const work = measuring(x, rate)
  for (;;) {
    const step = work.next()
    if (step.done) return step.value
  }
}
/** The same numbers, a few milliseconds at a time: all at once it held the page for a tenth of a second on a laptop, every 20 s of sound. Null once `signal` has stopped it. */
export async function measureGently(x: Float32Array, signal?: AbortSignal, rate = RATE): Promise<Float32Array | null> {
  const work = measuring(x, rate)
  for (;;) {
    const until = performance.now() + 4
    do {
      const step = work.next()
      if (step.done) return step.value
    } while (performance.now() < until)
    await new Promise((r) => setTimeout(r))
    if (signal?.aborted) return null
  }
}

/** The byte range that holds seconds `from` to `to` of a file: the audio starts after its tag (`head` bytes). */
export function bytesFor(from: number, to: number, seconds: number, size: number, head: number): [number, number] {
  const per = (size - head) / seconds
  return [Math.max(0, Math.floor(head + from * per)), Math.min(size - 1, Math.ceil(head + to * per))]
}

/** An ID3v2 tag's length from its first ten bytes, or 0. */
export const tagLength = (b: Uint8Array) => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 ? 10 + ((b[6] & 127) << 21) + ((b[7] & 127) << 14) + ((b[8] & 127) << 7) + (b[9] & 127) : 0)

export function listener() {
  let url = ''
  let size: Promise<{ size: number; head: number }> | null = null
  let stretches = new Map<number, Float32Array | null>()
  let stop = new AbortController()

  const reset = (next: string) => {
    stop.abort()
    stop = new AbortController()
    url = next
    size = null
    stretches = new Map()
  }

  const part = async (from: number, to: number, signal: AbortSignal) => {
    const r = await fetch(url, { headers: { Range: `bytes=${from}-${to}` }, signal })
    // A host that ignores ranges would send the whole surah: leave it.
    if (r.status !== 206) {
      void r.body?.cancel()
      throw new Error('no ranges')
    }
    return r
  }
  const about = async (signal: AbortSignal) => {
    const first = await part(0, 9, signal)
    const head = tagLength(new Uint8Array(await first.arrayBuffer()))
    // Content-Range is not readable everywhere; the length of the whole file is.
    const total = Number(first.headers.get('Content-Range')?.split('/')[1]) || Number((await fetch(url, { method: 'HEAD', signal })).headers.get('Content-Length'))
    if (!(total > head)) throw new Error('no length')
    return { size: total, head }
  }

  const load = async (k: number, seconds: number) => {
    stretches.set(k, null)
    const mine = stretches
    const signal = stop.signal
    try {
      const { size: total, head } = await (size ??= about(signal))
      const [a, b] = bytesFor(k * STRETCH, (k + 1) * STRETCH, seconds, total, head)
      const audio = await (await part(a, b, signal)).arrayBuffer()
      // Decoding in an offline context needs no tap and makes no sound.
      const heard = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(audio)
      mine.set(k, await measureGently(heard.getChannelData(0), signal))
    } catch {
      // Not readable: this stretch stays null, and the scene keeps its calm.
    }
  }

  /** Called each frame: what the player is playing, whether it is, where it is and how long the file runs. */
  const read = (next: string | null | undefined, playing: boolean, at: number, seconds: number): Heard => {
    if (!playing || !next || !(seconds > 0) || saveData() || typeof OfflineAudioContext === 'undefined') return NOTHING
    if (next !== url) reset(next)
    const k = Math.floor(at / STRETCH)
    if (!stretches.has(k)) void load(k, seconds)
    else if (at % STRETCH > STRETCH - 8 && (k + 1) * STRETCH < seconds && !stretches.has(k + 1)) void load(k + 1, seconds)
    const m = stretches.get(k)
    const o = Math.floor((at - k * STRETCH) * FPS) * 17
    if (!m || o + 17 > m.length) return NOTHING
    return { level: m[o], bands: m.subarray(o + 1, o + 17) }
  }

  return { read, close: () => reset('') }
}

/** What the player is playing, for a drawing that moves with it: `tick` once a frame, then `hear` as often as it likes. */
export function voice() {
  const ear = listener()
  let live = 0
  let [url, playing, second, long]: [string | null | undefined, boolean, number, number] = [null, false, 0, 0]
  return {
    /** How far it is on, 0 to 1, coming and going softly. */
    tick(player: { now: { view: { url: string | null } } | null; playing: boolean; clock: () => number }, dt: number) {
      live += ((player.playing ? 1 : 0) - live) * Math.min(1, dt * 3)
      ;[url, playing, second, long] = [player.now?.view.url, player.playing, player.playing ? player.clock() : 0, playTime().d || 0]
      return live
    },
    live: () => live,
    seconds: () => playTime().d || 0,
    /** The voice, 0 to 1, so many seconds ago in one of 16 pitch bands. */
    hear(ago: number, band: number) {
      if (live < 0.01 || second < ago) return 0
      const h = ear.read(url, playing, second - ago, long)
      return h.bands ? (0.4 * (h.level ?? 0) + 0.6 * h.bands[band]) ** 1.7 * live : 0
    },
    close: ear.close,
  }
}
