import { expect, it } from 'vitest'
import { visit, type Recent } from '../src/v2/recent'

it('keeps a sitting as one recent page, each page once, ten at most', () => {
  let list: Recent[] = []
  for (const p of [10, 11, 12]) list = visit(list, p, p)
  expect(list.map((x) => x.page)).toEqual([12])
  list = visit(visit(list, 562, 20), 12, 30)
  expect(list.map((x) => x.page)).toEqual([12, 562])
  for (let p = 20; p < 400; p += 20) list = visit(list, p, p)
  expect(list).toHaveLength(10)
})
