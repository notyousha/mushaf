import { describe, expect, it } from 'vitest'
import { SPRINGS, apple, springCss, springPoints, stepSpring } from '../src/v2/motion'

describe('spring motion', () => {
  it('settles at the target', () => {
    let st = { x: 0, v: 0 }
    for (let i = 0; i < 120; i++) st = stepSpring(st, 1, SPRINGS.move, 1 / 60)
    expect(st.x).toBeCloseTo(1, 3)
  })

  it('overshoots for move but not for press', () => {
    expect(Math.max(...springPoints(SPRINGS.move).points)).toBeGreaterThan(1.01)
    expect(Math.max(...springPoints(SPRINGS.press).points)).toBeLessThanOrEqual(1.001)
  })

  it('bakes into a valid CSS linear() that starts at 0 and ends at 1', () => {
    const { easing, duration } = springCss(SPRINGS.sheet)
    expect(easing.startsWith('linear(0, ')).toBe(true)
    expect(easing.endsWith(', 1)')).toBe(true)
    expect(duration).toBeGreaterThan(200)
    expect(duration).toBeLessThan(1500)
  })

  it('a critically damped spring never passes its target and arrives in about half a second', () => {
    const { points, duration } = springPoints(apple(0.4, 1))
    expect(Math.max(...points)).toBeLessThanOrEqual(1.0001)
    expect(duration).toBeLessThan(0.9) // seconds
    expect(apple(0.4, 0.8).damping).toBeLessThan(apple(0.4, 1).damping)
  })
})
