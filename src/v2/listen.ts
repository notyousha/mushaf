import { WORKER } from './salah'

/**
 * The real loudness of the recitation that is playing, for the Haramain scene, where that can be read.
 *
 * The player's own element is left alone. Routing it through Web Audio (createMediaElementSource) is for
 * life: every later surah would go through the graph too, and one from a host that sends no CORS headers
 * (archive.org's redirects, most reciter hosts) would play as silence. On an iPhone the graph can also stop
 * when the phone locks. So, only for audio served by our own mushaf-audio Worker, which does send CORS
 * headers, a second element plays the same file at the same place into an analyser that goes nowhere: the
 * listener hears the player, the scene reads this copy.
 *
 * shortcut: the copy downloads the stream a second time while the scene is on screen; only Worker audio
 * qualifies and Save-Data turns it off. Upgrade if the Worker ever serves audio levels itself.
 */

const HOST = new URL(WORKER).host
/** Audio from the Worker only. Blob copies of downloads are left out: their URL says nothing of the source. */
export const canHear = (url: string | null | undefined) => {
  try {
    return !!url && new URL(url).host === HOST
  } catch {
    return false
  }
}

// iPhone and iPad: a second playing element there can take the lock screen's controls from the player.
const ios = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
const saveData = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

export type Heard = { level: number | null; beat: boolean }
const NOTHING: Heard = { level: null, beat: false }

export function listener() {
  let ctx: AudioContext | null = null
  let el: HTMLAudioElement | null = null
  let an: AnalyserNode | null = null
  let buf: Float32Array<ArrayBuffer> | null = null
  let heard = false
  let avg = 0.02
  let since = 9

  const rest = () => {
    if (el && !el.paused) el.pause()
  }

  /** Called each frame: what the player is playing, where it is, and the seconds since the last frame. */
  const read = (url: string | null | undefined, playing: boolean, at: number, rate: number, dt: number): Heard => {
    if (!playing || !canHear(url) || ios() || saveData() || typeof AudioContext === 'undefined') {
      rest()
      return NOTHING
    }
    try {
      if (!ctx) {
        ctx = new AudioContext()
        an = ctx.createAnalyser()
        an.fftSize = 1024
        buf = new Float32Array(an.fftSize)
        el = new Audio()
        el.crossOrigin = 'anonymous'
        el.preload = 'auto'
        const mute = ctx.createGain()
        mute.gain.value = 0
        ctx.createMediaElementSource(el).connect(an)
        an.connect(mute).connect(ctx.destination)
      }
      // Started without a tap of its own, the context waits; the tap on Play lets it resume.
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      if (el!.src !== url) {
        el!.src = url!
        heard = false
      }
      if (Math.abs(el!.currentTime - at) > 0.3) el!.currentTime = at
      el!.playbackRate = rate
      if (el!.paused) void el!.play().catch(() => {})
      an!.getFloatTimeDomainData(buf!)
    } catch {
      return NOTHING
    }
    let s = 0
    for (const v of buf!) s += v * v
    const rms = Math.sqrt(s / buf!.length)
    // All zeros until the copy is playing (or forever, if CORS refuses it): no level, rather than a made-up one.
    if (rms > 0) heard = true
    if (!heard) return NOTHING
    avg += (rms - avg) * Math.min(1, dt * 0.8)
    since += dt
    const beat = rms > avg * 1.45 && rms > 0.03 && since > 0.45
    if (beat) since = 0
    return { level: Math.min(1, rms * 6), beat }
  }

  const close = () => {
    rest()
    if (el) el.removeAttribute('src')
    void ctx?.close().catch(() => {})
    ctx = null
    el = null
  }

  return { read, rest, close }
}
