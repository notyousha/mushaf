import { describe, expect, it } from 'vitest'
import { gradientOf } from '../src/v2/liquid/glass-lens'

const ctx = () => {
  const made: { at: number[]; stops: [number, string][] }[] = []
  const c = {
    createLinearGradient: (...at: number[]) => {
      const g = { at, stops: [] as [number, string][], addColorStop: (o: number, s: string) => void g.stops.push([o, s]) }
      made.push(g)
      return g
    },
  }
  return { c: c as unknown as CanvasRenderingContext2D, made }
}

/** The Me tab's circle went missing for as long as the lens moved: its copy knew plain colours only. */
describe('the face under the lens', () => {
  it('has the circle of a reader with a name', () => {
    const { c, made } = ctx()
    expect(gradientOf(c, 'linear-gradient(155deg, rgb(176, 132, 54), rgb(122, 87, 25) 80%)', 0, 0, 34, 34)).toBeTruthy()
    expect(made[0].stops).toEqual([[0, 'rgb(176, 132, 54)'], [0.8, 'rgb(122, 87, 25)']])
  })
  it('and of one without, from top to bottom', () => {
    const { c, made } = ctx()
    gradientOf(c, 'linear-gradient(rgb(151, 146, 138), rgb(107, 102, 95))', 10, 0, 34, 34)
    expect(made[0].at.map((n) => Math.round(n) + 0)).toEqual([27, 0, 27, 34])
  })
  it('leaves everything else alone', () => {
    expect(gradientOf(ctx().c, 'none', 0, 0, 34, 34)).toBeNull()
    expect(gradientOf(ctx().c, 'url("x.png")', 0, 0, 34, 34)).toBeNull()
  })
})
