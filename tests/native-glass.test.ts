// @vitest-environment jsdom
import { afterAll, expect, it, vi } from 'vitest'
import { glassNow, glassOfReader, glassWhenDrawn, installNativeGlass, islandOf, pieceOf, titleOff } from '../src/native/glass'

const log = vi.hoisted(() => [] as [string, unknown][])
vi.mock('../src/native/shell', () => ({ isNativeShell: () => true, send: (k: string, v: unknown) => void log.push([k, v]) }))

// The glass goes on looking for half a second after a change: closed before that, the file failed the whole run now and then.
afterAll(async () => {
  document.body.innerHTML = ''
  await new Promise((r) => setTimeout(r, 800))
})

it("reads a control's words as the shell draws them", () => {
  document.body.innerHTML = '<button aria-label="Yaseen, page 440. Go to another surah" class="on"><span><b>Yaseen</b><small>Juz 22</small></span><i class="roll"><span data-n="4"></span><span data-n="4"></span><span data-n="0"></span></i></button><button disabled>Read</button>'
  const [a, b] = [...document.querySelectorAll('button')]
  expect(pieceOf(a)).toMatchObject({ title: 'Yaseen', sub: 'Juz 22', end: '440', on: true, off: false })
  expect(pieceOf(b)).toMatchObject({ title: 'Read', on: false, off: true, label: 'Read' })
})

it('leaves a switch among the settings to the web, so it is never exchanged on screen', () => {
  document.body.innerHTML = '<div class="sh-seg2" data-glass-host=""><button>Light</button><button>Dark</button></div>'
  const el = document.querySelector<HTMLElement>('.sh-seg2')!
  el.getBoundingClientRect = () => ({ left: 20, top: 300, bottom: 348, right: 370, width: 350, height: 48, x: 20, y: 300 }) as DOMRect
  expect(islandOf(el)).toBeNull()
})

it("keeps Home's bars away while the welcome is open", () => {
  document.body.innerHTML = '<div class="h-actions"><button>Search</button></div><div class="hi"></div>'
  expect(islandOf(document.querySelector<HTMLElement>('.h-actions')!)).toBe('away')
  document.querySelector('.hi')!.remove()
  expect(islandOf(document.querySelector<HTMLElement>('.h-actions')!)).not.toBe('away')
})

it("tells the shell the reader's bar stands on the screen, so the tab bar can become it", () => {
  document.body.innerHTML = '<div class="pg rd" style="opacity:1"><div class="rd-g rd-tools"><button>Recite</button></div></div><div class="sh-g"><button>Play</button></div>'
  document.elementFromPoint = () => null
  const at = () => ({ left: 90, top: 800, bottom: 848, right: 330, width: 240, height: 48, x: 90, y: 800 }) as DOMRect
  const [bar, other] = [document.querySelector<HTMLElement>('.rd-tools')!, document.querySelector<HTMLElement>('.sh-g')!]
  bar.getBoundingClientRect = other.getBoundingClientRect = at
  expect(islandOf(bar)).toMatchObject({ kind: 'bar', fixed: true, y: 800 })
  expect(islandOf(other)).toMatchObject({ fixed: false })
  // Not before its screen has come in.
  document.documentElement.dataset.nav = 'up'
  expect(islandOf(bar)).toBe('away')
  // From another tab it is told at once: held back, the tab bar lay over the page until the slide was over.
  document.documentElement.dataset.nav = 'right'
  expect(islandOf(bar)).toMatchObject({ kind: 'bar', fixed: true, y: 800 })
  expect(islandOf(other)).toBe('away')
  // The last screen's scroll, put back for a moment as the slide ends, does not carry them off.
  bar.getBoundingClientRect = () => ({ ...at(), top: 300, bottom: 348, y: 300 })
  Object.assign(window, { scrollY: 500 })
  expect(islandOf(bar)).toMatchObject({ fixed: true, y: 800 })
  Object.assign(window, { scrollY: 0 })
  bar.getBoundingClientRect = at
  document.documentElement.dataset.nav = 'up'
  // Until then the web draws it, where the shell can take its place at once; an older one goes on waiting.
  const slides = window as unknown as { MushafNative?: object }
  expect(islandOf(other)).toBe('away')
  slides.MushafNative = { slides: true }
  expect(islandOf(other)).toBe(null)
  // A screen uncovered by the one that leaves: its glass would lie on that one.
  document.documentElement.dataset.nav = 'pop'
  expect(islandOf(other)).toBe('away')
  delete slides.MushafNative
  delete document.documentElement.dataset.nav
  expect(islandOf(other)).toMatchObject({ y: 800, swap: true })
})

it("takes Home's bars away under a sheet that is slow to rise", async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  const w = window as unknown as { MushafNative?: object }
  w.MushafNative = { glass: true }
  document.body.innerHTML = '<div class="h-actions"><button>Search</button></div>'
  const bar = document.querySelector<HTMLElement>('.h-actions')!
  bar.getBoundingClientRect = () => ({ left: 200, top: 80, bottom: 120, right: 340, width: 140, height: 40, x: 200, y: 80 }) as DOMRect
  let over: Element = bar
  document.elementFromPoint = () => over
  installNativeGlass()
  await vi.advanceTimersByTimeAsync(700)
  const bars = () => (log.filter(([k]) => k === 'islands').at(-1)?.[1] as unknown[]).length
  expect(bars()).toBe(1)
  document.body.insertAdjacentHTML('beforeend', '<div class="sh-scrim"><div class="sh-sheet"><button>Done</button></div></div>')
  over = document.querySelector('.sh-scrim')!
  await vi.advanceTimersByTimeAsync(900)
  expect(bars()).toBe(1) // dimmed, not gone: the sheet is still below it
  over = document.querySelector('.sh-sheet')!
  await vi.advanceTimersByTimeAsync(400)
  expect(bars()).toBe(0)
  vi.useRealTimers()
})

it("brings the reader's bar back after a turn of the screen that is slow to settle", async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  document.body.innerHTML = '<p>page</p><div class="h-actions"><button>Search</button></div>'
  const bar = document.querySelector<HTMLElement>('.h-actions')!
  bar.getBoundingClientRect = () => ({ left: 200, top: 80, bottom: 120, right: 340, width: 140, height: 40, x: 200, y: 80 }) as DOMRect
  let over: Element = bar
  document.elementFromPoint = () => over
  await vi.advanceTimersByTimeAsync(700)
  const bars = () => (log.filter(([k]) => k === 'islands').at(-1)?.[1] as unknown[]).length
  expect(bars()).toBe(1)
  over = document.querySelector('p')!
  dispatchEvent(new Event('resize'))
  await vi.advanceTimersByTimeAsync(900)
  expect(bars()).toBe(0)
  // Nothing in the page changes any more: only another look can find it.
  over = bar
  await vi.advanceTimersByTimeAsync(400)
  expect(bars()).toBe(1)
  vi.useRealTimers()
})

it("holds the next screen's glass until that screen has been drawn", async () => {
  Object.assign(window, { MushafNative: { ready: true, glass: true } })
  document.body.innerHTML = '<div class="h-actions"><button>Search</button></div>'
  const el = document.querySelector<HTMLElement>('.h-actions')!
  el.getBoundingClientRect = () => ({ left: 20, top: 300, bottom: 348, right: 370, width: 350, height: 48, x: 20, y: 300 }) as DOMRect
  document.elementFromPoint = () => null
  log.length = 0
  glassWhenDrawn()
  expect(log.filter(([k]) => k === 'islands')).toHaveLength(0)
  await vi.waitFor(() => expect(log.filter(([k]) => k === 'islands')).toHaveLength(1))
})

it("tells the reader's bars at once, whatever was being waited for", () => {
  Object.assign(window, { MushafNative: { ready: true, glass: true } })
  document.body.innerHTML = '<div class="rd" style="opacity:1"><div class="h-actions"><button>Recite</button></div></div>'
  const el = document.querySelector<HTMLElement>('.h-actions')!
  el.getBoundingClientRect = () => ({ left: 20, top: 700, bottom: 748, right: 370, width: 350, height: 48, x: 20, y: 700 }) as DOMRect
  document.elementFromPoint = () => null
  log.length = 0
  glassWhenDrawn()
  glassOfReader()
  expect(log.filter(([k]) => k === 'islands')).toHaveLength(1)
})

it("lets the reader's title go before Home is drawn", async () => {
  Object.assign(window, { MushafNative: { ready: true, glass: true } })
  document.body.innerHTML = '<div class="rd" style="opacity:1"><div class="h-actions" id="top"><button>Al-Baqara</button></div><div class="h-actions" id="foot"><button>Home</button></div></div>'
  for (const [id, top] of [['top', 60], ['foot', innerHeight - 60]] as const)
    document.getElementById(id)!.getBoundingClientRect = () => ({ left: 20, top, bottom: top + 48, right: 370, width: 350, height: 48, x: 20, y: top }) as DOMRect
  document.elementFromPoint = () => null
  glassNow()
  log.length = 0
  titleOff()
  const told = log.filter(([k]) => k === 'islands')
  expect(told).toHaveLength(1)
  expect((told[0][1] as { y: number }[]).map((i) => i.y)).toEqual([innerHeight - 60])
})

it('sends an icon mirrored on itself once, not turned back again', () => {
  const sent: string[] = []
  vi.stubGlobal('Image', class { set src(v: string) { sent.push(decodeURIComponent(v)) } })
  document.body.innerHTML = '<button aria-label="Next"><svg style="transform: matrix(-1, 0, 0, 1, 0, 0)" viewBox="0 0 24 24"><path d="M6 5h2v14H6z"/></svg></button>'
  document.querySelector('svg')!.getBoundingClientRect = () => ({ width: 30, height: 30 }) as DOMRect
  pieceOf(document.querySelector('button')!)
  vi.unstubAllGlobals()
  expect(sent).toHaveLength(1)
  expect(sent[0]).not.toContain('matrix')
})

it("tells the bar's last place when a fold settles after the page has gone quiet", async () => {
  // The test before may have left a real timer waiting, which no false clock would ever ring.
  await new Promise((r) => setTimeout(r, 800))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  document.body.innerHTML = '<div class="h-actions"><button>Search</button></div>'
  const bar = document.querySelector<HTMLElement>('.h-actions')!
  let top = 865
  bar.getBoundingClientRect = () => ({ left: 200, top, bottom: top + 48, right: 340, width: 140, height: 48, x: 200, y: top }) as DOMRect
  document.elementFromPoint = () => null
  const y = () => (log.filter(([k]) => k === 'islands').at(-1)?.[1] as { y: number }[])[0].y
  await vi.advanceTimersByTimeAsync(4000)
  dispatchEvent(new Event('resize'))
  await vi.advanceTimersByTimeAsync(900)
  expect(y()).toBe(865)
  top = 583
  await vi.advanceTimersByTimeAsync(400)
  expect(y()).toBe(583)
  await vi.advanceTimersByTimeAsync(4000)
  vi.useRealTimers()
})
