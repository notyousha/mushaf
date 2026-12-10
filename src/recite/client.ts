import { NS } from '../storage/ns'
import type { ReciteCommand, ReciteEvent } from './events'

/**
 * The page's side of on-device recitation. The worker loads the model and
 * runs it; this side owns the microphone, because AudioContext cannot live in
 * a worker. Audio goes from an AudioWorklet straight to the worker over a
 * MessagePort, never through React, and is never stored or sent anywhere.
 */
export function createRecognizer(onEvent: (e: ReciteEvent) => void) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent<ReciteEvent>) => onEvent(e.data)
  worker.onerror = (e) => onEvent({ type: 'error', stage: 'load', message: e.message || 'The recognition worker failed to start' })
  const send = (c: ReciteCommand, t: Transferable[] = []) => worker.postMessage(c, t)
  const base = new URL(`${import.meta.env.BASE_URL}recite/`, location.href).href
  let teardown: (() => void) | null = null

  return {
    load: () => send({ type: 'load', base: `${base}v3/`, cache: `${NS}-recite-models` }),

    /** Call from a tap: iOS only lets audio start inside the gesture, so the context is made before any await. */
    async start(passage: { surah: number; fromAyah: number; toAyah: number }) {
      const ctx = new AudioContext()
      void ctx.resume()
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          // Browser processing distorts recitation more than it helps a phoneme model.
          audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        })
        await ctx.audioWorklet.addModule(`${base}tap-worklet.js`)
        const src = ctx.createMediaStreamSource(stream)
        const tap = new AudioWorkletNode(ctx, 'recite-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
        const ch = new MessageChannel()
        tap.port.postMessage({ port: ch.port1 }, [ch.port1])
        src.connect(tap)
        send({ type: 'start', ...passage, port: ch.port2 }, [ch.port2])
        teardown = () => {
          src.disconnect()
          tap.disconnect()
          stream.getTracks().forEach((t) => t.stop())
          void ctx.close()
        }
      } catch (err) {
        void ctx.close()
        throw err
      }
    },

    retarget(passage: { surah: number; fromAyah: number; toAyah: number }) {
      send({ type: 'retarget', ...passage })
    },

    stop() {
      teardown?.()
      teardown = null
      send({ type: 'stop' })
    },

    dispose() {
      teardown?.()
      teardown = null
      worker.terminate()
    },
  }
}

export type Recognizer = ReturnType<typeof createRecognizer>
