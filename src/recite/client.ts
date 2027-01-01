import { NS } from '../storage/ns'
import { noteFact } from '../player/mediaSession'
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
  type Passage = { surah: number; fromAyah: number; toAyah: number }
  /** What is being listened to: where the reader is in it, and the microphone's tap. */
  let live: { passage: Passage; tap: AudioWorkletNode; hears: () => boolean } | null = null
  let hushed = false
  let revived = -Infinity
  const hear = (e: ReciteEvent) => {
    if (live && (e.type === 'moved' || (e.type === 'position' && e.key && e.state === 'locked'))) {
      const [surah, ayah] = e.key!.split(':').map(Number)
      const toAyah = e.type === 'moved' ? e.toAyah : surah === live.passage.surah ? live.passage.toAyah : undefined
      if (toAyah) live.passage = { surah, fromAyah: Math.max(1, ayah - 1), toAyah }
    }
    // The recogniser fell over in the middle of a recitation: another takes its place, and the microphone stays open.
    if (e.type === 'error' && e.stage !== 'microphone' && live && performance.now() - revived > 20000) {
      noteFact('recogniser replaced', e.message)
      return revive()
    }
    onEvent(e)
  }
  const born = () => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<ReciteEvent>) => w === worker && hear(e.data)
    w.onerror = (e) => w === worker && hear({ type: 'error', stage: 'load', message: e.message || 'The recognition worker failed to start' })
    return w
  }
  let worker = born()
  const wake = () => send({ type: 'load', base: `${base}v3/`, cache: `${NS}-recite-models` })
  /** Gives the microphone's sound to the worker; it is kept for a worker still waking. */
  const join = () => {
    const ch = new MessageChannel()
    live!.tap.port.postMessage({ port: ch.port1 }, [ch.port1])
    send({ type: 'start', ...live!.passage, port: ch.port2 }, [ch.port2])
  }
  const revive = () => {
    revived = performance.now()
    worker.terminate()
    worker = born()
    wake()
    if (!live) return
    join()
    if (hushed) send({ type: 'hush', on: true })
  }
  const send = (c: ReciteCommand, t: Transferable[] = []) => worker.postMessage(c, t)
  const base = new URL(`${import.meta.env.BASE_URL}recite/`, location.href).href
  let teardown: (() => void) | null = null
  /** Goes up on every stop: a start still waiting on the permission prompt then lets go of the microphone it is given. */
  let turn = 0

  return {
    load: () => {
      dispatchEvent(new Event('voice-load'))
      wake()
    },
    /** Whether the microphone gives any sound at all, whatever the recogniser is doing. */
    hears: () => !!live?.hears(),
    revive,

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
        const meter = ctx.createAnalyser()
        const level = new Float32Array(meter.fftSize)
        src.connect(meter)
        src.connect(tap)
        hushed = false
        live = { passage, tap, hears: () => (meter.getFloatTimeDomainData(level), level.some((x) => x !== 0)) }
        join()
        // A call, another app or an unplugged headset takes the microphone: said at once, never a pill that listens to nothing.
        // Behind another app or a dark screen it waits for the reader to come back, and goes on if the phone lets it.
        const clock = ctx
        const track = stream.getAudioTracks()[0]
        const lost = async () => {
          if (mine !== turn) return
          if (document.hidden) {
            await new Promise<void>((r) => {
              const back = () => document.hidden || (document.removeEventListener('visibilitychange', back), r())
              document.addEventListener('visibilitychange', back)
            })
            if (mine !== turn || (track.readyState === 'live' && (await runs(clock)))) return
          }
          if (mine === turn) onEvent({ type: 'error', stage: 'microphone', message: 'The microphone was taken away' })
        }
        track.onended = lost
        clock.onstatechange = () => clock.state !== 'running' && mine === turn && void runs(clock).then((ok) => (ok ? undefined : lost()))
        teardown = () => {
          live = null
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
      hushed = on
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
