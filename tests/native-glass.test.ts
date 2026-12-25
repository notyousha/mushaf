// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { islandOf, pieceOf } from '../src/native/glass'

vi.mock('../src/native/shell', () => ({ isNativeShell: () => true, send: () => {} }))

it("reads a control's words as the shell draws them", () => {
  document.body.innerHTML = '<button aria-label="Yaseen, page 440. Go to another surah" class="on"><span><b>Yaseen</b><small>Juz 22</small></span><i class="roll"><span data-n="4"></span><span data-n="4"></span><span data-n="0"></span></i></button><button disabled>Read</button>'
  const [a, b] = [...document.querySelectorAll('button')]
  expect(pieceOf(a)).toMatchObject({ title: 'Yaseen', sub: 'Juz 22', end: '440', on: true, off: false })
  expect(pieceOf(b)).toMatchObject({ title: 'Read', on: false, off: true, label: 'Read' })
})

it("keeps Home's bars away while the welcome is open", () => {
  document.body.innerHTML = '<div class="h-actions"><button>Search</button></div><div class="hi"></div>'
  expect(islandOf(document.querySelector<HTMLElement>('.h-actions')!)).toBe('away')
  document.querySelector('.hi')!.remove()
  expect(islandOf(document.querySelector<HTMLElement>('.h-actions')!)).not.toBe('away')
})
