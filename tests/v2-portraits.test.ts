import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import people from '../data/haramain.json'
import { imamFile } from '../src/v2/salah'

it('every imam and muadhin has the portrait the app asks for', () => {
  const files = [
    ...Object.keys(people.imams).flatMap((id) => [imamFile(id), imamFile(id, true)]),
    ...Object.keys(people.muadhins).map((id) => `haramain/muadhins/${id}-3.webp`),
  ]
  expect(files.filter((f) => !existsSync(`public/${f}`))).toEqual([])
})
