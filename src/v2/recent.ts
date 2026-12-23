import { lsKey } from '../storage/ns'

/** The pages read lately, newest first, on this device only. */
export type Recent = { page: number; at: number }
const KEY = lsKey('v2-recent-pages')

/** Pure, for the test: reading on moves the newest entry along, so a sitting of twenty pages is one entry, not twenty. */
export function visit(list: Recent[], page: number, at: number): Recent[] {
  const rest = list.filter((x, i) => x.page !== page && !(i === 0 && Math.abs(x.page - page) <= 2))
  return [{ page, at }, ...rest].slice(0, 10)
}
export function recentPages(): Recent[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Recent[]
    return Array.isArray(v) ? v.filter((x) => x?.page >= 1 && x.page <= 604) : []
  } catch {
    return []
  }
}
export const notePage = (page: number) => localStorage.setItem(KEY, JSON.stringify(visit(recentPages(), page, Date.now())))
