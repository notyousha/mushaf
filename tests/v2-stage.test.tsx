// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { AyahStage, ayahAt, wordAt } from '../src/v2/AyahStage'
import { settled } from '../src/v2/follow'
import type { Again } from '../src/v2/again'
import { Playback } from '../src/v2/Playback'
import type { Player } from '../src/v2/screens/common'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
Element.prototype.scrollTo ??= () => {}
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
let ms = 0
const player = (x: Partial<Player> = {}) => ({ clock: () => ms / 1000, playing: false, rate: 1, loop: false, sleep: null, setLoop: vi.fn(), setRate: vi.fn(), setSleep: vi.fn(), ...x }) as unknown as Player
const verses: [number, number[]][] = [[1, [100, 400, 900]], [2, [1500, 2000]]]
const words = [['a', 'b', 'c'], ['d', 'e']]
let box: HTMLElement
const show = async (el: JSX.Element) => {
  box = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(box).render(el))
}
beforeEach(() => void (document.body.innerHTML = ''))

it('finds the ayah and the word being said, and no word where they are not timed one for one', () => {
  expect([ayahAt(verses, 50), ayahAt(verses, 1499), ayahAt(verses, 1500)]).toEqual([0, 1, 2])
  expect([wordAt([100, 400, 900], 3, 50), wordAt([100, 400, 900], 3, 400), wordAt([100, 400, 900], 3, 5000)]).toEqual([-1, 1, 2])
  expect([wordAt([100], 3, 400), wordAt([100, 400], 3, 400), wordAt(undefined, 3, 400)]).toEqual([-1, -1, -1])
})

it('takes a recording opened a little early to be at the place asked for', () => {
  expect([settled(1100, 1266), settled(1300, 1266), settled(300, 1266), settled(300, -1)]).toEqual([1266, 1300, 300, 300])
})

it('lights the word being said, and a tap on a word plays from it', async () => {
  ms = 450
  const seek = vi.fn()
  await show(<AyahStage player={player()} verses={verses} byWord words={words} onSeek={seek} />)
  const spans = [...box.querySelectorAll<HTMLElement>('.cur [data-w]')]
  expect(spans.map((s) => s.dataset.is)).toEqual(['read', 'on', 'soon'])
  // The words keep their spaces, as they are copied and read aloud.
  expect(box.querySelector('.cur')!.textContent).toBe('a b c')
  spans[2].click()
  expect(seek).toHaveBeenCalledWith(expect.closeTo(0.92))
  box.querySelector<HTMLElement>('.next')!.click()
  expect(seek).toHaveBeenLastCalledWith(expect.closeTo(1.52))
})

it('has the first ayah there, waiting, before it is recited', async () => {
  ms = 20
  await show(<AyahStage player={player()} verses={verses} byWord words={words} onSeek={() => {}} />)
  expect([...box.querySelectorAll<HTMLElement>('.cur [data-w]')].map((s) => s.dataset.is)).toEqual(['soon', 'soon', 'soon'])
})

it('goes on to the next ayah where a scroll gives a promise, as in new Chrome', async () => {
  const was = Element.prototype.scrollTo
  Element.prototype.scrollTo = (() => Promise.resolve()) as never
  vi.useFakeTimers()
  ms = 450
  await show(<AyahStage player={player()} verses={verses} byWord words={words} onSeek={() => {}} />)
  ms = 2100
  await act(async () => void vi.advanceTimersByTime(300))
  vi.useRealTimers()
  Element.prototype.scrollTo = was
  expect(box.querySelector('.cur')?.textContent).toBe('d e')
})

it('lights no word where only the ayahs are timed', async () => {
  ms = 450
  const seek = vi.fn()
  await show(<AyahStage player={player()} verses={[[1, [100]], [2, [1500]]]} byWord={false} words={words} onSeek={seek} />)
  const spans = [...box.querySelectorAll<HTMLElement>('.cur [data-w]')]
  expect(spans.every((s) => !s.dataset.is)).toBe(true)
  spans[2].click()
  expect(seek).toHaveBeenCalledWith(expect.closeTo(0.12))
})

it('repeats one ayah or several, and sets the speed outright', async () => {
  const p = player()
  const again = vi.fn<(a: Again | null) => void>()
  await show(<Playback player={p} ayahs={7} ayah={3} again={null} setAgain={again} meaning={false} setMeaning={() => {}} onClose={() => {}} />)
  const press = (name: string) => act(async () => [...document.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent === name)!.click())
  await press('1.5×')
  expect(p.setRate).toHaveBeenCalledWith(1.5)
  await press('This ayah')
  expect(again).toHaveBeenLastCalledWith({ from: 3, to: 3, times: 3, done: 0 })
  await press('Ayahs')
  expect(again).toHaveBeenLastCalledWith({ from: 3, to: 5, times: 3, done: 0 })
})
