import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// A comment left open takes the rules after it along, and no build says so: the frosted list of surahs was lost that way.
it('leaves no comment open in the styles', () => {
  const open = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.css'))
    .flatMap((f) => [...readFileSync(`src/${f}`, 'utf8').matchAll(/\/\*[^]*?\*\//g)].filter((m) => m[0].indexOf('/*', 2) > 0 && !m[0].includes('/*.')).map((m) => `${f}: ${m[0].slice(0, 80)}`))
  expect(open).toEqual([])
})
