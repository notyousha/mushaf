// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { grabRange } from '../src/v2/swipe'

vi.mock('../src/native/shell', () => ({ haptic: () => {} }))

it('moves the slider at the first drag, from wherever the finger lands', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  document.body.innerHTML = '<label><input type="range" min="0" max="100" value="10"></label>'
  const root = document.querySelector('label')!
  Object.defineProperty(root, 'clientWidth', { value: 200 })
  const at = (type: string, clientX: number) => Object.assign(new Event(type), { clientX, pointerId: 1, isPrimary: true, pointerType: 'touch' }) as unknown as PointerEvent
  const seen: string[] = []
  root.addEventListener('input', () => seen.push(root.querySelector('input')!.value))
  const [start, end] = [vi.fn(), vi.fn()]
  grabRange(at('pointerdown', 150), root, start, end)
  dispatchEvent(at('pointermove', 190))
  dispatchEvent(at('pointermove', 900))
  dispatchEvent(at('pointerup', 900))
  dispatchEvent(at('pointermove', 10))
  expect(seen).toEqual(['30', '100'])
  expect([start, end].map((f) => f.mock.calls.length)).toEqual([1, 1])
})
