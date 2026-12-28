import type { Clip } from './events'

const RATE = 16000
/** Seconds of the reader's voice in hand at a time: a slip is called a few words after it is made. */
const KEPT_S = 30
/** Room left before and after what is cut out, seconds. */
const ROOM = [0.35, 0.45]
const LONGEST = 9

/**
 * The last half minute of the reader's voice, in the worker's memory and nowhere else, so that the few seconds round a
 * slip can be heard again. Older sound is overwritten as it goes; what is not cut out is never kept.
 */
export function createVoice(kept = KEPT_S) {
  const ring = new Int16Array(kept * RATE)
  let total = 0
  return {
    /** Seconds heard so far. */
    now: () => total / RATE,
    push(pcm: Float32Array) {
      for (let i = 0; i < pcm.length; i++) ring[(total + i) % ring.length] = Math.max(-1, Math.min(1, pcm[i])) * 32767
      total += pcm.length
    },
    /** What was said from one second to another, with a little room; undefined when it is no longer in hand. */
    cut(from: number, to: number): Clip | undefined {
      const b = Math.min(total, Math.round((to + ROOM[1]) * RATE))
      const a = Math.max(0, total - ring.length, Math.round((from - ROOM[0]) * RATE), b - LONGEST * RATE)
      if (b - a < RATE * 0.3) return undefined
      return Int16Array.from({ length: b - a }, (_, i) => ring[(a + i) % ring.length])
    },
    /** A new listening run: nothing of the last one stays. */
    clear() {
      ring.fill(0)
      total = 0
    },
  }
}

/** A clip as a sound file, for the page to play. */
export function wavOf(pcm: Clip): Blob {
  const h = new DataView(new ArrayBuffer(44))
  const text = (at: number, s: string) => [...s].forEach((c, i) => h.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  h.setUint32(4, 36 + pcm.byteLength, true)
  text(8, 'WAVEfmt ')
  h.setUint32(16, 16, true)
  h.setUint16(20, 1, true)
  h.setUint16(22, 1, true)
  h.setUint32(24, RATE, true)
  h.setUint32(28, RATE * 2, true)
  h.setUint16(32, 2, true)
  h.setUint16(34, 16, true)
  text(36, 'data')
  h.setUint32(40, pcm.byteLength, true)
  return new Blob([h, pcm], { type: 'audio/wav' })
}
