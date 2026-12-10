// @vitest-environment node
/**
 * The worker's follower: one microphone, one surah at a time. A fake engine whose sessions close only when told
 * to, so the moment between one surah's session and the next can be held open and looked at.
 * tests/recite-real.test.ts runs the same code with the real engine on real audio, in CI.
 */
import { describe, expect, it } from 'vitest'
import type { Engine, TilawaSession } from '@tilawa/core'
import { createFollower } from '../src/recite/follow'
import type { ReciteEvent } from '../src/recite/events'

type Fake = { surah: number; got: number[]; ended: boolean; disposed: boolean; finish: () => void }

function fakeEngine() {
  const sessions: Fake[] = []
  const engine = {
    startMemorization(p: { surah: number }) {
      let finish = () => {}
      const done = new Promise<never[]>((r) => (finish = () => r([])))
      const f: Fake = { surah: p.surah, got: [], ended: false, disposed: false, finish }
      sessions.push(f)
      const s = {
        subscribe: () => () => {},
        pushAudio: async (pcm: Float32Array) => {
          if (f.ended) throw new Error('ended')
          f.got.push(pcm[0])
          return []
        },
        end: () => {
          f.ended = true
          return done
        },
        dispose: () => void (f.disposed = true),
        idle: async () => {},
      }
      return s as unknown as TilawaSession
    },
  }
  return { engine: engine as unknown as Engine, sessions }
}

/** A 40 ms chunk whose first sample says which chunk it is. */
const chunk = (n: number) => new Float32Array(640).fill(n)
const tick = () => new Promise((r) => setTimeout(r, 0))

describe('following one surah after another on one microphone', () => {
  it('gives the next surah the audio heard while the last one closed', async () => {
    const { engine, sessions } = fakeEngine()
    const f = createFollower(engine, () => {})
    await f.start({ surah: 112, fromAyah: 1, toAyah: 4 })
    f.push(chunk(1), 16000)
    const switching = f.retarget({ surah: 113, fromAyah: 1, toAyah: 5 })
    f.push(chunk(2), 16000) // the reader is already on al-Falaq
    f.push(chunk(3), 16000)
    await tick()
    expect(sessions.map((s) => s.surah)).toEqual([112])
    sessions[0].finish()
    await switching
    f.push(chunk(4), 16000)
    await tick()
    expect(sessions[0].got).toEqual([1])
    expect(sessions[0].disposed).toBe(true)
    expect(sessions[1].surah).toBe(113)
    expect(sessions[1].got).toEqual([2, 3, 4])
  })

  it('follows the last of two quick taps', async () => {
    const { engine, sessions } = fakeEngine()
    const f = createFollower(engine, () => {})
    await f.start({ surah: 112, fromAyah: 1, toAyah: 4 })
    const a = f.retarget({ surah: 113, fromAyah: 1, toAyah: 5 })
    const b = f.retarget({ surah: 114, fromAyah: 1, toAyah: 6 })
    sessions[0].finish()
    await Promise.all([a, b])
    expect(sessions.map((s) => s.surah)).toEqual([112, 114])
  })

  it('a stop during a switch is not undone by it', async () => {
    const { engine, sessions } = fakeEngine()
    const events: ReciteEvent['type'][] = []
    const f = createFollower(engine, (e) => events.push(e.type))
    await f.start({ surah: 112, fromAyah: 1, toAyah: 4 })
    const switching = f.retarget({ surah: 113, fromAyah: 1, toAyah: 5 })
    const stopped = f.stop()
    f.push(chunk(9), 16000)
    sessions[0].finish()
    await Promise.all([switching, stopped])
    expect(sessions.map((s) => s.surah)).toEqual([112])
    expect(sessions[0].got).toEqual([])
    expect(events).toContain('ended')
  })

  it('a new start during a switch opens one session, for the new start', async () => {
    const { engine, sessions } = fakeEngine()
    const f = createFollower(engine, () => {})
    await f.start({ surah: 112, fromAyah: 1, toAyah: 4 })
    const switching = f.retarget({ surah: 113, fromAyah: 1, toAyah: 5 })
    void f.stop()
    const started = f.start({ surah: 1, fromAyah: 1, toAyah: 7 })
    f.push(chunk(5), 16000)
    sessions[0].finish()
    await Promise.all([switching, started])
    await tick()
    expect(sessions.map((s) => s.surah)).toEqual([112, 1])
    expect(sessions[1].got).toEqual([5])
  })

  it('holds at most the limit, then drops', async () => {
    const { engine, sessions } = fakeEngine()
    const f = createFollower(engine, () => {}, 0.1)
    await f.start({ surah: 112, fromAyah: 1, toAyah: 4 })
    const switching = f.retarget({ surah: 113, fromAyah: 1, toAyah: 5 })
    for (let i = 1; i <= 5; i++) f.push(chunk(i), 16000)
    sessions[0].finish()
    await switching
    await tick()
    expect(sessions[1].got).toEqual([1, 2, 3])
  })
})
