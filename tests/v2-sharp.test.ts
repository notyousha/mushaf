import { expect, it } from 'vitest'
import { sharpness } from '../src/v2/sharp'

const run = (s: ReturnType<typeof sharpness>, seconds: number, frame: number) => {
  for (let t = 0; t < seconds; t += frame) s.step(frame)
}

it('draws as finely as the screen shows, and does not mind a slow opening', () => {
  const s = sharpness(3)
  expect(s.at).toBe(3)
  run(s, 3, 0.05)
  run(s, 5, 1 / 60)
  expect(s.at).toBe(3)
})

it('goes down on a phone that cannot keep up, never under two', () => {
  const s = sharpness(3)
  run(s, 5, 1 / 60)
  run(s, 30, 0.05)
  expect(s.at).toBe(2)
  const plain = sharpness(1)
  run(plain, 30, 0.05)
  expect(plain.at).toBe(1)
})

it('comes back to full sharpness once it is smooth again', () => {
  const s = sharpness(3)
  run(s, 5, 1 / 60)
  run(s, 10, 0.05)
  expect(s.at).toBe(2)
  run(s, 5, 1 / 60)
  expect(s.at).toBe(3)
})

it('does not go up and down for ever on a phone that is smooth only at two', () => {
  const s = sharpness(3)
  let changes = 0
  let was = s.at
  for (let t = 0; t < 600; ) {
    const frame = s.at > 2 ? 0.04 : 1 / 60
    s.step(frame)
    t += frame
    if (s.at !== was) changes++
    was = s.at
  }
  expect(changes).toBeLessThan(35)
})
