// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { SettingsPage } from '../src/v2/screens/SettingsPage'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })

async function show(at?: string) {
  const box = document.body.appendChild(document.createElement('div'))
  const root = createRoot(box)
  await act(async () => root.render(<SettingsPage byId={new Map()} at={at} />))
  const said = { text: box.textContent ?? '', links: [...box.querySelectorAll('a')].map((a) => a.getAttribute('href')) }
  await act(async () => root.unmount())
  box.remove()
  return said
}

it('the first page of Settings leads to every section, and none of the old choices is lost', async () => {
  const first = await show()
  let all = first.text
  for (const k of ['look', 'reading', 'practice', 'sound', 'offline']) {
    expect(first.links).toContain(`#/2/settings/${k}`)
    all += (await show(k)).text
  }
  for (const x of ['Menus and buttons', 'Meaning of the Quran', 'Theme', 'Mushaf page', 'Reading cursor colour', 'Open on', 'Photos of the reciters', 'Script', 'Size of large ayahs', 'Daily goal', 'Keep recordings', 'Delete my recordings', 'Button and mistake sounds', 'Vibration', 'Report a problem', 'Privacy', 'Recording credits', 'Photo credits'])
    expect(all, x).toContain(x)
})

it('an unknown section shows the first page', async () => expect((await show('constructor')).text).toContain('Menus and buttons'))

it('My mistakes has the styles it uses', () => {
  const css = readFileSync('src/v2/me.css', 'utf8') + readFileSync('src/v2/shell.css', 'utf8')
  const used = readFileSync('src/v2/screens/Mistakes.tsx', 'utf8').match(/(?<=className=")mk-[\w-]+/g)!
  for (const c of new Set(used)) expect(css, c).toContain(`.${c}`)
})
