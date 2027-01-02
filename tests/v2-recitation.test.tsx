// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReciteEvent } from '../src/recite/events'

let emit: (e: ReciteEvent) => void = () => {}
const calls: string[] = []
let hears = false
vi.mock('../src/recite/client', () => ({
  createRecognizer: (on: (e: ReciteEvent) => void) => {
    emit = on
    return { load: () => calls.push('load'), start: async () => (calls.push('start'), true), stop: () => calls.push('stop'), retarget: (p: { surah: number }) => calls.push(`retarget ${p.surah}`), dispose: () => calls.push('dispose'), hears: () => hears, revive: () => calls.push('revive') }
  },
}))
const { useRecitation } = await import('../src/v2/useRecitation')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let v: ReturnType<typeof useRecitation>
function Probe({ on }: { on: boolean }) {
  v = useRecitation(on)
  return null
}
const pos = (key: string, state: 'locked' | 'lost' = 'locked', withdrawn: string[] = []): ReciteEvent => ({ type: 'position', key, expectedKey: null, state, confidence: 1, timeMs: 0, withdrawn })
const passage = { surah: 1, fromAyah: 1, toAyah: 7 }

afterEach(() => {
  calls.length = 0
  localStorage.clear()
})

describe('recitation on the Recite and Hifz screens', () => {
  it('never downloads unasked; the first tap loads, the second listens', async () => {
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<Probe on />))
    expect(calls).toEqual([])
    expect(v.phase).toBe('idle')
    await act(async () => v.toggle(passage))
    expect(calls).toEqual(['load'])
    await act(async () => emit({ type: 'ready', loadMs: 10, backend: 'wasm' }))
    expect(v.phase).toBe('ready')
    await act(async () => v.toggle(passage))
    expect(v.phase).toBe('listening')
    expect(calls).toContain('start')
    await act(async () => root.unmount())
    expect(calls).toContain('dispose')
  })

  it('gives a busy listener time, then another, and calls only a silent microphone an error', async () => {
    vi.useFakeTimers()
    try {
      const root = createRoot(document.createElement('div'))
      await act(async () => root.render(<Probe on />))
      await act(async () => v.toggle(passage))
      await act(async () => emit({ type: 'ready', loadMs: 10, backend: 'wasm' }))
      hears = true
      await act(async () => v.toggle(passage))
      await act(async () => vi.advanceTimersByTime(4000))
      expect([v.phase, v.error]).toEqual(['listening', ''])
      await act(async () => vi.advanceTimersByTime(9000))
      expect([v.phase, calls.includes('revive')]).toEqual(['listening', true])
      // Stopped and started again: the check of the first start says nothing of the second.
      await act(async () => emit({ type: 'level', db: -30 }))
      await act(async () => v.toggle(passage))
      await act(async () => v.toggle(passage))
      hears = false
      await act(async () => vi.advanceTimersByTime(3000))
      await act(async () => v.toggle(passage))
      await act(async () => v.toggle(passage))
      await act(async () => vi.advanceTimersByTime(1000))
      expect(v.phase).toBe('listening')
      await act(async () => vi.advanceTimersByTime(3000))
      expect(v.phase).toBe('error')
      await act(async () => root.unmount())
    } finally {
      hears = false
      vi.useRealTimers()
    }
  })

  it('opens the microphone again when the phone takes it back at the start, and says so if that is no use', async () => {
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<Probe on />))
    await act(async () => v.toggle(passage))
    await act(async () => emit({ type: 'ready', loadMs: 10, backend: 'wasm' }))
    await act(async () => v.toggle(passage))
    calls.length = 0
    const taken: ReciteEvent = { type: 'error', stage: 'microphone', message: 'taken away' }
    await act(async () => emit(taken))
    expect([v.phase, v.error, calls]).toEqual(['listening', '', ['stop', 'start']])
    await act(async () => emit(taken))
    expect(v.phase).toBe('ready')
    expect(v.error).not.toBe('')
    // Stopped by the reader: nothing opens it again.
    await act(async () => v.toggle(passage))
    await act(async () => v.toggle(passage))
    calls.length = 0
    await act(async () => emit(taken))
    expect(calls).not.toContain('start')
    await act(async () => root.unmount())
  })

  it('preloads once the model has been on this phone', async () => {
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<Probe on />))
    await act(async () => v.toggle(passage))
    await act(async () => emit({ type: 'ready', loadMs: 10, backend: 'wasm' }))
    await act(async () => root.unmount())
    calls.length = 0
    const again = createRoot(document.createElement('div'))
    await act(async () => again.render(<Probe on />))
    expect(calls).toEqual(['load'])
    await act(async () => again.unmount())
  })

  it('keeps the glass on the reader: at once at a new place, and through a moment of doubt', async () => {
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<Probe on />))
    await act(async () => v.toggle(passage))
    await act(async () => emit(pos('1:2:1')))
    await act(async () => emit(pos('1:1:9', 'lost')))
    expect(v.pos?.key).toBe('1:2:1')
    await act(async () => emit({ type: 'moved', surah: 1, key: '1:6:2' }))
    expect(v.pos?.key).toBe('1:6:2')
    await act(async () => root.unmount())
  })

  it('reveals locked words, takes back withdrawn ones, and drops resolved mistakes', async () => {
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<Probe on />))
    await act(async () => v.toggle(passage))
    await act(async () => {
      emit(pos('1:1:1'))
      emit(pos('1:1:2'))
      emit(pos('1:1:9', 'lost'))
    })
    expect([...v.heard]).toEqual(['1:1:1', '1:1:2'])
    await act(async () => emit(pos('1:1:3', 'locked', ['1:1:2'])))
    expect([...v.heard].sort()).toEqual(['1:1:1', '1:1:3'])
    await act(async () => emit({ type: 'mistake', id: 'a', status: 'confirmed', kind: 'wrong', key: '1:2:1', confidence: 1, timeMs: 0 }))
    expect(Object.keys(v.mistakes)).toEqual(['a'])
    await act(async () => emit({ type: 'mistake', id: 'a', status: 'resolved', kind: 'wrong', key: '1:2:1', confidence: 1, timeMs: 0 }))
    expect(v.mistakes).toEqual({})
    await act(async () => root.unmount())
  })

  // Page 604: al-Ikhlas, then al-Falaq, without the microphone closing in between.
  it('follows the next surah without stopping, keeping what was heard and marked', async () => {
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<Probe on />))
    await act(async () => v.retarget({ surah: 113, fromAyah: 1, toAyah: 5 }))
    expect(calls).not.toContain('retarget 113') // only while listening
    await act(async () => v.toggle(passage))
    await act(async () => emit({ type: 'ready', loadMs: 10, backend: 'wasm' }))
    await act(async () => v.toggle({ surah: 112, fromAyah: 1, toAyah: 4 }))
    await act(async () => {
      emit(pos('112:4:4'))
      emit({ type: 'mistake', id: '1-a', status: 'confirmed', kind: 'wrong', key: '112:4:2', confidence: 1, timeMs: 0 })
    })
    await act(async () => v.retarget({ surah: 113, fromAyah: 1, toAyah: 5 }))
    expect(calls.filter((c) => c === 'start' || c === 'stop' || c.startsWith('retarget'))).toEqual(['start', 'retarget 113'])
    expect(v.phase).toBe('listening')
    expect(v.pos).toBeNull()
    expect([...v.heard]).toEqual(['112:4:4'])
    expect(Object.keys(v.mistakes)).toEqual(['1-a'])
    await act(async () => root.unmount())
  })
})
