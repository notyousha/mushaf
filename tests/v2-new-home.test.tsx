import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { islandOf } from '../src/native/glass'
import { ListenPill } from '../src/v2/ListenPill'
import juzNames from '../data/juz-names.json'
import quran from '../data/quran-text.json'
import { bookmarks, toggleBookmark } from '../src/v2/bookmarks'
import { ayahOn, saidOn } from '../src/v2/screens/Home'
import { monthsOf } from '../src/v2/screens/Me'
import { between, SlideBox } from '../src/v2/SlideBox'
import { dragX, spring } from '../src/v2/spring'
import { rowY, YearScroll } from '../src/v2/screens/YearScroll'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => (document.body.innerHTML = ''))
const draw = (what: React.ReactNode) => {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  act(() => root.render(what))
  return { host, root }
}

it('names the first ayah that begins on the page, or the one that fills it', () => {
  const w = (k?: string) => ({ k, g: 'x', t: 'x' })
  expect(ayahOn([w('18:56:9'), w(), w('18:57:1'), w('18:57:2')])).toMatchObject({ s: 18, a: 57, words: { length: 2 } })
  expect(ayahOn([w('2:282:40'), w('2:282:41')])).toMatchObject({ s: 2, a: 282 })
  expect(ayahOn([w('18:56:9'), w('18:57:1'), w('18:58:1')], '18:58')).toMatchObject({ s: 18, a: 58, words: { length: 1 } })
  expect(ayahOn([w('18:57:1')], '18:99')).toMatchObject({ a: 57 })
  expect(ayahOn([])).toBeNull()
})

it('keeps a calendar from the first day read, a year at most, with this month last', () => {
  const now = new Date(2026, 11, 28)
  const m = monthsOf(['2026-10-03', '2026-12-01', '2026-12-28'], now)
  expect(m.map((x) => x.key)).toEqual(['2026-10', '2026-11', '2026-12'])
  expect([[...m[0].read], [...m[2].read], m[2].today, m[0].today]).toEqual([[3], [1, 28], 28, 0])
  expect(monthsOf([], now)).toHaveLength(2)
  expect(monthsOf(['2020-01-01'], now)).toHaveLength(12)
})

it('mixes the colours of the two items it stands between', () => {
  expect(between([[0, 0, 0], [100, 50, 10]], 0.5)).toBe('rgb(50,25,5)')
  expect(between([[0, 0, 0], [100, 50, 10]], 1)).toBe('rgb(100,50,10)')
})

it('has a spring that comes to rest where it was sent', () => {
  const s = spring(0, 0.36, 0.86)
  s.to = 3
  for (let i = 0; i < 200; i++) s.step(1 / 60)
  expect([s.x, s.rests()]).toEqual([3, true])
})

it('opens the item its slider is on', async () => {
  const items = [0, 1, 2].map((n) => ({ key: n, colour: '#112233', name: `No ${n}`, body: n, href: `#/${n}` }))
  const { host, root } = draw(<SlideBox items={items} start={1} label="Surah" />)
  expect(host.querySelector('a')!.getAttribute('href')).toBe('#/1')
  const input = host.querySelector('input')!
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '2')
  await act(async () => {
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 1200))
  })
  expect(host.querySelector('a')!.getAttribute('href')).toBe('#/2')
  act(() => root.unmount())
})

it('asks once for each press of the pill, and names itself to the shell as one', () => {
  const ask = vi.fn()
  const { host, root } = draw(<ListenPill on={false} onToggle={ask} />)
  // jsdom gives no opacity where none is set, which reads as a bar on its way out.
  host.style.opacity = '1'
  const pill = host.querySelector<HTMLElement>('.listen-pill')!
  act(() => pill.click())
  expect(ask).toHaveBeenCalledTimes(1)
  pill.getBoundingClientRect = () => ({ left: 100, top: 600, width: 140, height: 48, bottom: 648, right: 240, x: 100, y: 600 }) as DOMRect
  document.elementFromPoint = () => pill
  expect(islandOf(pill)).toMatchObject({ kind: 'pill', pieces: [{ on: false, label: 'Start listening' }] })
  act(() => root.render(<ListenPill on onToggle={ask} />))
  expect(islandOf(pill)).toMatchObject({ kind: 'pill', pieces: [{ on: true, label: 'Stop listening' }] })
  act(() => root.unmount())
})

it('scrolls the Ramadans of a mosque, and springs to one that is asked for', async () => {
  expect([rowY(-1, 226), rowY(0, 226), rowY(1, 226), rowY(3, 226)]).toEqual([-60, 0, 226, 346])
  Object.assign(globalThis, { matchMedia: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }) })
  const player = { now: { reciter: { id: 'haram-1446' }, view: { url: '' } }, playing: true, clock: () => 0 } as never
  const { host, root } = draw(<YearScroll place="makkah" has={() => true} player={player} />)
  const roll = host.querySelector<HTMLElement>('.ya-roll')!
  const slider = host.querySelector<HTMLElement>('[role=slider]')!
  const newest = Number(slider.getAttribute('aria-valuetext')!.match(/\d+/)![0])
  expect(host.querySelector('.ya-lit')!.textContent).toBe('1446')
  expect(host.querySelectorAll('.ya-of li').length).toBeGreaterThan(3)
  await act(async () => {
    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    roll.dispatchEvent(new Event('scroll'))
    await new Promise((r) => setTimeout(r, 200))
  })
  expect([roll.scrollTop, slider.getAttribute('aria-valuetext')]).toEqual([84, `Ramadan ${newest - 1}`])
  act(() => root.unmount())
})

it('names each juz in words that stand together in the pinned text', () => {
  expect(juzNames).toHaveLength(30)
  for (const { ref, name } of juzNames) {
    const [s, a] = ref.split(':')
    expect(` ${(quran as Record<string, string[]>)[s][Number(a) - 1]} `).toContain(` ${name} `)
  }
})

it('keeps a mark on an ayah apart from one on its page', () => {
  localStorage.clear()
  toggleBookmark(300)
  toggleBookmark(300, '18:60')
  toggleBookmark(300, '18:62')
  toggleBookmark(300)
  expect(bookmarks().map((b) => b.ayah)).toEqual(['18:62', '18:60'])
  toggleBookmark(300, '18:62')
  expect(bookmarks().map((b) => b.ayah)).toEqual(['18:60'])
})

it('takes a slanted scroll for no swipe, nor one the page took over', () => {
  const el = document.body.appendChild(document.createElement('div'))
  el.setPointerCapture = vi.fn()
  const start = vi.fn()
  const end = vi.fn()
  const off = dragX(el, { start, move: () => {}, end })
  const at = (type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: 1, isPrimary: true }))
  at('pointerdown', 200, 400)
  at('pointermove', 180, 340)
  at('pointerup', 150, 200)
  expect(start).not.toHaveBeenCalled()
  at('pointerdown', 200, 400)
  at('pointermove', 150, 395)
  at('pointercancel', 150, 380)
  expect(end).toHaveBeenLastCalledWith(expect.objectContaining({ dx: 0, vx: 0 }))
  at('pointerdown', 200, 400)
  at('pointermove', 100, 395)
  at('pointerup', 100, 395)
  expect(end).toHaveBeenLastCalledWith(expect.objectContaining({ dx: -100 }))
  off()
})

it('gives the shell the number its glass stands on, and only to a shell that has such glass', () => {
  const items = [67, 18].map((n) => ({ key: n, tick: n, colour: '#112233', name: `No ${n}`, body: n }))
  const { host, root } = draw(<SlideBox items={items} start={1} tape={48} label="Surah" />)
  const knob = host.querySelector<HTMLElement>('u.mid')!
  knob.getBoundingClientRect = () => ({ left: 170, top: 600, width: 44, height: 44, bottom: 644, right: 214, x: 170, y: 600 }) as DOMRect
  document.elementFromPoint = () => host.querySelector('s')
  for (let p = knob.parentElement!; p !== document.body; p = p.parentElement!) p.style.opacity = '1'
  expect(islandOf(knob)).toBeNull()
  window.MushafNative = { lens: true }
  expect(islandOf(knob)).toMatchObject({ kind: 'lens', pieces: [{ title: '18' }] })
  delete window.MushafNative
  act(() => root.unmount())
})

it('gives the number that ends an ayah to that ayah', () => {
  const said = saidOn([{ k: '18:57:20', g: 'a', t: '' }, { g: '57', t: '' }, { k: '18:58:1', g: 'b', t: '' }])
  expect(said.map((x) => x.ref)).toEqual(['18:57', '18:57', '18:58'])
})
