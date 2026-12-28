import { NS } from '../storage/ns'
import type { ReciteCommand, ReciteEvent } from './events'

/** Asks for the sound clock until it runs; false when it does not within a second. */
async function runs(ctx: AudioContext) {
  if (ctx.state !== 'running') await Promise.race([Promise.resolve(ctx.resume()).catch(() => {}), new Promise((r) => setTimeout(r, 1000))])
  return ctx.state === 'running'
}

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
  /** Goes up on every stop: a start still waiting on the permission prompt then lets go of the microphone it is given. */
  let turn = 0

  return {
    load: () => {
      dispatchEvent(new Event('voice-load'))
      send({ type: 'load', base: `${base}v3/`, cache: `${NS}-recite-models` })
    },

    /** Call from a tap: iOS only lets audio start inside the gesture, so the context is made before any await. False when it was stopped before it began. */
    async start(passage: { surah: number; fromAyah: number; toAyah: number }): Promise<boolean> {
      const mine = ++turn
      let ctx = new AudioContext()
      void ctx.resume()
      let stream: MediaStream | null = null
      const letGo = () => {
        stream?.getTracks().forEach((t) => t.stop())
        void ctx.close()
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          // Browser processing distorts recitation more than it helps a phoneme model.
          audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        })
        // Going from playing to listening, an iPhone interrupts the clock made before the microphone opened, and it may
        // never run again: the pill then stood there hearing nothing. One made now, with the microphone open, does.
        if (mine === turn && !(await runs(ctx))) {
          void ctx.close()
          ctx = new AudioContext()
          if (!(await runs(ctx))) throw new Error('The sound clock does not run')
        }
        await ctx.audioWorklet.addModule(`${base}tap-worklet.js`)
        if (mine !== turn) {
          letGo()
          return false
        }
        const src = ctx.createMediaStreamSource(stream)
        const tap = new AudioWorkletNode(ctx, 'recite-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
        const ch = new MessageChannel()
        tap.port.postMessage({ port: ch.port1 }, [ch.port1])
        src.connect(tap)
        send({ type: 'start', ...passage, port: ch.port2 }, [ch.port2])
        // A call, another app or an unplugged headset takes the microphone: said at once, never a pill that listens to nothing.
        const lost = () => mine === turn && onEvent({ type: 'error', stage: 'inference', message: 'The microphone was taken away' })
        stream.getAudioTracks()[0].onended = lost
        const clock = ctx
        clock.onstatechange = () => clock.state !== 'running' && mine === turn && void runs(clock).then((ok) => ok || lost())
        teardown = () => {
          src.disconnect()
          tap.disconnect()
          letGo()
        }
        return true
      } catch (err) {
        letGo()
        throw err
      }
    },

    /** The app is about to speak, or has finished: meanwhile the microphone's sound is given to the listener as silence. */
    hush(on: boolean) {
      send({ type: 'hush', on })
    },

    retarget(passage: { surah: number; fromAyah: number; toAyah: number }) {
      send({ type: 'retarget', ...passage })
    },

    stop() {
      turn++
      teardown?.()
      teardown = null
      send({ type: 'stop' })
    },

    dispose() {
      turn++
      teardown?.()
      teardown = null
      worker.terminate()
    },
  }
}

export type Recognizer = ReturnType<typeof createRecognizer>
