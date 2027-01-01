import { beforeEach, describe, expect, it, vi } from 'vitest'
import { under } from '../src/v2/liquid/under'

const rgba = (css: string): [number, number, number, number] => {
  const n = css.match(/[\d.]+/g)?.map(Number)
  return n ? [n[0] / 255, n[1] / 255, n[2] / 255, n[3] ?? 1] : [0, 0, 0, 0]
}

describe('the colour under a lens', () => {
  it('mixes a faint dark tint onto the paper instead of taking it as black', () => {
    document.body.innerHTML = '<div style="background-color: rgb(255, 255, 255)"><div style="background-color: rgba(0, 0, 0, 0.1)"><p></p></div></div>'
    expect(under(document.querySelector('p'), rgba)[0]).toBeCloseTo(0.9)
  })
})

describe('the back arrow', () => {
  beforeEach(() => vi.resetModules())
  it('counts a replaced address as no step', async () => {
    location.hash = '#/2'
    await new Promise((r) => setTimeout(r, 20))
    const { goBack, replaceHash } = await import('../src/v2/nav')
    const next = () => new Promise((r) => addEventListener('hashchange', r, { once: true }))
    let w = next()
    location.hash = '#/2/mushaf/5'
    await w
    for (const p of [6, 7]) {
      w = next()
      replaceHash(`#/2/mushaf/${p}`)
      await w
    }
    const go = vi.spyOn(history, 'go').mockImplementation(() => {})
    goBack({ preventDefault() {} } as never)
    expect(go).toHaveBeenCalledWith(-1)
  })
})

describe('the microphone', () => {
  it('lets go of a microphone granted after the reader has left', async () => {
    const stop = vi.fn()
    let grant = (_: unknown) => {}
    vi.stubGlobal('Worker', class { postMessage() {} terminate() {} })
    vi.stubGlobal('AudioContext', class { audioWorklet = { addModule: async () => {} }; resume() {} close() {} })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise((r) => (grant = r)) } })
    const { createRecognizer } = await import('../src/recite/client')
    const r = createRecognizer(() => {})
    const begun = r.start({ surah: 1, fromAyah: 1, toAyah: 7 })
    r.dispose()
    grant({ getTracks: () => [{ stop }] })
    expect(await begun).toBe(false)
    expect(stop).toHaveBeenCalled()
  })
})

describe('the sound clock on an iPhone', () => {
  it('is made again when opening the microphone has stopped it for good', async () => {
    const made: { state: string }[] = []
    vi.stubGlobal('Worker', class { postMessage() {} terminate() {} })
    vi.stubGlobal(
      'AudioContext',
      class {
        audioWorklet = { addModule: async () => {} }
        state = made.length ? 'running' : 'interrupted'
        constructor() {
          made.push(this)
        }
        resume() {
          return new Promise(() => {})
        }
        async close() {}
        createMediaStreamSource = () => ({ connect() {}, disconnect() {} })
        createAnalyser = () => ({ fftSize: 4, getFloatTimeDomainData() {} })
      },
    )
    vi.stubGlobal('AudioWorkletNode', class { port = { postMessage() {} }; disconnect() {} })
    vi.stubGlobal('MessageChannel', class { port1 = {}; port2 = {} })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }], getAudioTracks: () => [{}] }) } })
    const { createRecognizer } = await import('../src/recite/client')
    expect(await createRecognizer(() => {}).start({ surah: 1, fromAyah: 1, toAyah: 7 })).toBe(true)
    expect(made.map((c) => c.state)).toEqual(['interrupted', 'running'])
  })
})
