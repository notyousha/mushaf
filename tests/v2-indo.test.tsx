import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Indo } from '../src/v2/QfPage'

// Placeholder letters: only the sign and its space matter here.
it('sets the signs apart and keeps every letter', () => {
  for (const [g, apart] of [['ab \u0615', ' \u0615'], ['ab \u06DB\u06DA', ' \u06DB\u06DA'], ['ab \u06D8\uF651', ' \u06D8\uF651'], ['ab cd', null], ['ab', null]] as const) {
    const el = document.createElement('p')
    el.innerHTML = renderToStaticMarkup(<Indo g={g} />)
    expect(el.textContent).toBe(apart ? g.replace(' ', '\u00a0') : g)
    expect(el.querySelector('.ip-stop')?.textContent ?? null).toBe(apart && apart.replace(' ', '\u00a0'))
  }
})
