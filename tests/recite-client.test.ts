// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import type { ReciteCommand, ReciteEvent } from '../src/recite/events'
import { createRecognizer } from '../src/recite/client'

class W {
  static all: W[] = []
  sent: ReciteCommand[] = []
  ended = false
  onmessage: (e: { data: ReciteEvent }) => void = () => {}
  onerror = () => {}
  constructor() {
    W.all.push(this)
  }
  postMessage(c: ReciteCommand) {
    this.sent.push(c)
  }
  terminate() {
    this.ended = true
  }
}
const track = { stop: vi.fn(), readyState: 'live', onended: () => {} }
let clock: { state: string; onstatechange: () => void }
class Ctx {
  state = 'running'
  onstatechange = () => {}
  audioWorklet = { addModule: async () => {} }
  constructor() {
    clock = this
  }
  resume = async () => {}
  close = async () => {}
  createMediaStreamSource = () => ({ connect() {}, disconnect() {} })
  createAnalyser = () => ({ fftSize: 4, getFloatTimeDomainData: (x: Float32Array) => x.fill(0.1) })
}
const passage = { surah: 18, fromAyah: 54, toAyah: 110 }
let hidden = false
beforeEach(() => {
  W.all = []
  hidden = false
  vi.stubGlobal('Worker', W)
  vi.stubGlobal('AudioContext', Ctx)
  vi.stubGlobal('AudioWorkletNode', class { port = { postMessage() {} }; disconnect() {} })
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) } })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
})
const settled = () => new Promise((r) => setTimeout(r, 5))

it('puts another recogniser in the place of one that failed, where the reader is, with the microphone open', async () => {
  const told: ReciteEvent[] = []
  const r = createRecognizer((e) => told.push(e))
  await r.start(passage)
  expect(r.hears()).toBe(true)
  track.stop.mockClear()
  W.all[0].onmessage({ data: { type: 'position', key: '18:68:2', expectedKey: null, state: 'locked', confidence: 1, timeMs: 0, withdrawn: [] } })
  const failed: ReciteEvent = { type: 'error', stage: 'inference', message: 'memory' }
  W.all[0].onmessage({ data: failed })
  expect(told.some((e) => e.type === 'error')).toBe(false)
  expect([W.all.length, W.all[0].ended, track.stop.mock.calls.length]).toEqual([2, true, 0])
  expect(W.all[1].sent.map((c) => c.type)).toEqual(['load', 'start'])
  expect(W.all[1].sent[1]).toMatchObject({ surah: 18, fromAyah: 67, toAyah: 110 })
  // Failing again at once is said.
  W.all[1].onmessage({ data: failed })
  expect(told.at(-1)).toEqual(failed)
})

it('waits behind another app for the reader, and goes on', async () => {
  const told: ReciteEvent[] = []
  await createRecognizer((e) => told.push(e)).start(passage)
  hidden = true
  track.onended()
  await settled()
  expect(told).toEqual([])
  hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  await settled()
  expect([told, clock.state]).toEqual([[], 'running'])
  track.onended()
  await settled()
  expect(told.at(-1)).toMatchObject({ type: 'error', stage: 'microphone' })
})
