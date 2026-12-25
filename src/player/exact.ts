/**
 * Seeking to the exact frame of an MP3 whose bitrate varies.
 *
 * Such a file carries a table of a hundred rounded places, and a browser asked for minute twenty goes to where that
 * table says it roughly is, then calls it minute twenty: Sheikh Burhaji's surahs came out seconds away from their own
 * words after any seek, and only a play from the first ayah was in step. So the byte of every tenth frame is published
 * with the app (scripts/seek-table.py), and a seek opens the recording there instead: the Worker serves
 * `?from=<byte>`, a saved copy is sliced. The element goes on answering `currentTime` and `duration` for the whole surah.
 */
const WORKER = 'https://mushaf-audio.mushaftarteel.workers.dev'
/** Those recordings, and where the Worker has each: some are played from archive.org, which cannot open a file part way. */
const VBR: Record<string, string> = {
  'burhaji-nabawi': 'b',
  dosari: 'd',
  'nabawi-1447': 'nabawi/1447',
  'nabawi-1441': 'nabawi/1441',
  'haram-1438': 'haram/1438',
  'haram-1435': 'haram/1435',
}

export interface SeekTable {
  /** Byte of every tenth frame. */
  at: Uint32Array
  /** Seconds between two entries, and of the whole. */
  step: number
  total: number
  /** The address that takes `?from=<byte>`. */
  open: string
}

/** A u32 first byte, a u32 frame count, a u32 sample rate, then u16 distances. */
export function readTable(buf: ArrayBuffer): Omit<SeekTable, 'open'> {
  const [first, frames, rate] = new Uint32Array(buf, 0, 3)
  const gaps = new Uint16Array(buf, 12)
  const at = new Uint32Array(gaps.length + 1)
  at[0] = first
  gaps.forEach((g, i) => (at[i + 1] = at[i] + g))
  return { at, step: 11520 / rate, total: (frames * 1152) / rate }
}

/** Whether a file of this size can be the one the table was made from: its last ten frames, and tags, end it. */
export const fits = (t: { at: Uint32Array }, size: number) => size - t.at[t.at.length - 1] > 0 && size - t.at[t.at.length - 1] < 20_000

/** `saved`: the copy on the device, when that is what plays. */
export async function seekTable(reciterId: string, surah: number, saved?: Blob): Promise<SeekTable | null> {
  const place = VBR[reciterId]
  if (!place) return null
  const r = await fetch(`${import.meta.env.BASE_URL}seek/${reciterId}/${surah}.bin`).catch(() => null)
  // A host that answers a missing file with a page is not giving a table.
  if (!r?.ok || /html/.test(r.headers.get('content-type') ?? '')) return null
  const table = { ...readTable(await r.arrayBuffer()), open: `${WORKER}/${place}/${surah}.mp3` }
  // Recordings are replaced at their source now and then, and an old table would misplace every seek.
  const size = saved ? saved.size : Number((await fetch(table.open, { headers: { Range: 'bytes=0-0' } })).headers.get('content-range')?.split('/')[1])
  return fits(table, size) ? table : null
}

/** Takes over the clock of `el`. Call before anything else listens to it. */
export function exactClock(el: HTMLAudioElement) {
  const of = (k: 'currentTime' | 'duration') => Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, k)!
  const time = of('currentTime')
  const length = of('duration')
  let now: (SeekTable & { source: string | Blob }) | null = null
  let base = 0
  let want: number | null = null
  let swapping = false
  let again = false
  let last = -Infinity
  let timer: ReturnType<typeof setTimeout> | undefined
  let slice = ''

  const clear = () => {
    clearTimeout(timer)
    if (slice) URL.revokeObjectURL(slice)
    slice = ''
    now = null
    base = 0
    want = null
    swapping = again = false
  }
  const go = () => {
    if (!now || want === null) return
    const k = Math.min(Math.floor(want / now.step), now.at.length - 1)
    again ||= !el.paused
    base = k * now.step
    want = null
    last = performance.now()
    swapping = true
    if (slice) URL.revokeObjectURL(slice)
    slice = typeof now.source === 'string' ? '' : URL.createObjectURL(now.source.slice(now.at[k], undefined, 'audio/mpeg'))
    el.src = slice || `${now.open}?from=${now.at[k]}`
    if (again) void el.play().catch(() => {})
  }
  // Opening the recording elsewhere is a seek to everyone else: not a pause, not a new surah.
  for (const type of ['pause', 'emptied', 'timeupdate', 'durationchange'])
    el.addEventListener(type, (e) => swapping && e.stopImmediatePropagation())
  el.addEventListener('loadedmetadata', () => {
    if (!swapping) return
    swapping = again = false
    el.dispatchEvent(new Event('seeked'))
  })
  el.addEventListener('error', () => (swapping = again = false))
  el.addEventListener('seeking', () => {
    // Repeating the surah: the browser goes back to the start of what it was given, which may be the middle.
    if (now && base > 0 && el.loop && !swapping && (time.get!.call(el) as number) < 0.1) el.currentTime = 0
  })

  Object.defineProperty(el, 'currentTime', {
    configurable: true,
    get: () => (now ? (want ?? base + (swapping ? 0 : time.get!.call(el))) : time.get!.call(el)),
    set: (t: number) => {
      if (!now) return time.set!.call(el, t)
      want = Math.min(Math.max(t, 0), now.total)
      clearTimeout(timer)
      // A finger on the scrubber asks many times a second: the first at once, then the last.
      const wait = 250 - (performance.now() - last)
      if (wait <= 0) go()
      else timer = setTimeout(go, wait)
    },
  })
  Object.defineProperty(el, 'duration', { configurable: true, get: () => (now ? now.total : length.get!.call(el)) })

  return {
    clear,
    /** From here on, seeks in what is playing go by this table. */
    use(table: SeekTable, source: string | Blob) {
      clear()
      now = { ...table, source }
    },
  }
}
