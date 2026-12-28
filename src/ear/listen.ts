import { createResampler } from '../recite/resample'
import { NS } from '../storage/ns'
import { RATE } from './features'
import type { Heard } from './voices'
import type { EarCommand, EarEvent } from './worker'

/** Seconds of sound after which it is asked whose voice it is. "Very likely" ends the listening; the last ends it anyway. */
export const ASKS = [8, 14, 20]
/** Bytes of a file the phone will unpack: a long recording fills its memory. */
const LARGEST = 40 * 1024 * 1024
/** Below this (RMS) there was nothing to hear. */
const SILENT = 0.002

export type Trouble = 'mic' | 'load' | 'quiet' | 'file' | 'large' | 'short'
export type Answer = Heard | Trouble

const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / Math.max(1, x.length))

export function createEar(onShare: (share: number) => void) {
  const base = new URL(import.meta.env.BASE_URL, location.href).href
  let worker: Worker | null = null
  let ready: Promise<boolean> | null = null
  let next = 0
  const waiting = new Map<number, (h: Heard | null) => void>()

  const load = () =>
    (ready ??= new Promise<boolean>((done) => {
      const w = (worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }))
      const failed = () => {
        w.terminate()
        ready = null
        done(false)
        waiting.forEach((f) => f(null))
        waiting.clear()
      }
      w.onerror = failed
      w.onmessage = ({ data }: MessageEvent<EarEvent>) => {
        if (data.type === 'progress') onShare(data.share)
        else if (data.type === 'ready') done(true)
        else if (data.type === 'error') failed()
        else {
          waiting.get(data.id)?.(data)
          waiting.delete(data.id)
        }
      }
      w.postMessage({ type: 'load', base, cache: `${NS}-ear` } satisfies EarCommand)
    }))

  const hear = async (pcm: Float32Array): Promise<Answer> => {
    if (rms(pcm) < SILENT) return 'quiet'
    if (!(await load())) return 'load'
    const id = next++
    const h = await new Promise<Heard | null>((f) => {
      waiting.set(id, f)
      worker!.postMessage({ type: 'hear', id, pcm } satisfies EarCommand)
    })
    return h ?? 'load'
  }

  let stop: (() => void) | null = null
  return {
    load,

    /** Call from a tap. Null when it was stopped first. */
    async microphone(onLevel: (l: number) => void, onOpen: () => void): Promise<Answer | null> {
      stop?.()
      let ctx = new AudioContext()
      void ctx.resume()
      let stream: MediaStream | null = null
      let stopped = false
      let end = (_: Answer | null) => {}
      const answer = new Promise<Answer | null>((f) => (end = f))
      const close = () => {
        stopped = true
        stream?.getTracks().forEach((t) => t.stop())
        void ctx.close().catch(() => {})
        stop = null
        onLevel(0)
      }
      stop = () => {
        close()
        end(null)
      }
      try {
        void load()
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop())
          return null
        }
        // An iPhone may stop for good a clock made before the microphone opened (src/recite/client.ts).
        await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1000))])
        if ((ctx.state as string) !== 'running') {
          void ctx.close()
          ctx = new AudioContext()
          await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1000))])
          if ((ctx.state as string) !== 'running') throw new Error('The sound clock does not run')
        }
        await ctx.audioWorklet.addModule(`${base}recite/tap-worklet.js`)
        if (stopped) return null
        const tap = new AudioWorkletNode(ctx, 'recite-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
        const ch = new MessageChannel()
        tap.port.postMessage({ port: ch.port1 }, [ch.port1])
        ctx.createMediaStreamSource(stream).connect(tap)
        stream.getAudioTracks()[0].onended = () => {
          if (stopped) return
          close()
          end('mic')
        }
        const all = new Float32Array(ASKS[ASKS.length - 1] * RATE)
        const to16k = createResampler(ctx.sampleRate)
        let n = 0
        let asked = 0
        let asking = false
        const ask = async () => {
          asking = true
          const last = asked === ASKS.length - 1
          const h = await hear(all.slice(0, ASKS[asked] * RATE))
          asked++
          asking = false
          if (stopped && !last) return
          if (last || h === 'load' || (typeof h === 'object' && h.verdict === 'likely')) {
            if (!stopped) close()
            end(h)
          }
        }
        ch.port2.onmessage = (m: MessageEvent<{ pcm: Float32Array }>) => {
          if (stopped) return
          const x = to16k(m.data.pcm)
          onLevel(Math.min(1, rms(x) * 6))
          all.set(x.subarray(0, all.length - n), n)
          n = Math.min(all.length, n + x.length)
          if (!asking && asked < ASKS.length && n >= ASKS[asked] * RATE) void ask()
        }
        onOpen()
      } catch {
        if (stopped) return null
        close()
        return 'mic'
      }
      return answer
    },

    /** The middle of a recording: beginnings are often an introduction. */
    async file(f: File): Promise<Answer> {
      if (f.size > LARGEST) return 'large'
      let x: Float32Array
      try {
        x = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await f.arrayBuffer())).getChannelData(0)
      } catch {
        return 'file'
      }
      if (x.length < 5 * RATE) return 'short'
      const n = Math.min(x.length, ASKS[ASKS.length - 1] * RATE)
      const from = (x.length - n) >> 1
      return hear(x.slice(from, from + n))
    },

    stop: () => stop?.(),
    dispose() {
      stop?.()
      worker?.terminate()
    },
  }
}
export type Ear = ReturnType<typeof createEar>
