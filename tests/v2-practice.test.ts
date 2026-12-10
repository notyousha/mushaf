import { beforeEach, describe, expect, it } from 'vitest'
import { duePages, pageMemory, recordFinished, strengthOf } from '../src/v2/practice'

const DAY = 86_400_000

describe('page memory', () => {
  beforeEach(() => localStorage.clear())

  it('fades a clean page over weeks and keeps a slipped one faint', () => {
    const now = Date.now()
    expect(strengthOf(undefined, now)).toBe(0)
    expect(strengthOf({ at: now, clean: true }, now)).toBe(1)
    expect(strengthOf({ at: now - 21 * DAY, clean: true }, now)).toBeCloseTo(Math.exp(-1))
    expect(strengthOf({ at: now - 400 * DAY, clean: true }, now)).toBe(0.15)
    expect(strengthOf({ at: now, clean: false }, now)).toBe(0.1)
  })

  it('lists clean pages three days old or more as due, oldest first', () => {
    recordFinished(5, true)
    recordFinished(6, false)
    const mem = pageMemory()
    mem[7] = { at: Date.now() - 10 * DAY, clean: true }
    mem[8] = { at: Date.now() - 4 * DAY, clean: true }
    localStorage.setItem(Object.keys(localStorage).find((k) => k.endsWith('v2-page-memory'))!, JSON.stringify(mem))
    expect(duePages()).toEqual([7, 8])
  })
})

describe('khatm', () => {
  beforeEach(() => localStorage.clear())
  it('starts at page 1 and moves only one or two pages on', async () => {
    const { khatm, readInOrder } = await import('../src/v2/practice')
    readInOrder(5)
    expect(khatm()).toBe(0)
    readInOrder(1)
    readInOrder(2)
    readInOrder(4)
    expect(khatm()).toBe(4)
    readInOrder(300)
    readInOrder(3)
    expect(khatm()).toBe(4)
  })
})

describe('meaning search words', () => {
  it('keeps English words of three letters or more, drops common ones and Arabic', async () => {
    const { meaningWords } = await import('../src/v2/screens/Find')
    expect(meaningWords('the patient and the Mercy')).toEqual(['patient', 'mercy'])
    expect(meaningWords('سديس')).toEqual([])
    expect(meaningWords('1440')).toEqual([])
  })
})
