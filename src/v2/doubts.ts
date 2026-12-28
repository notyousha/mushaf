/** The letter Strict mode's ear heard and the one due, for the words it doubted since the app was opened. In memory only. */
const MOST = 60
const kept = new Map<string, { heard: string; due: string }>()

export function keepDoubt(key: string, { heard, due }: { heard: string; due: string }) {
  kept.delete(key)
  if (!heard) return
  kept.set(key, { heard, due })
  if (kept.size > MOST) kept.delete(kept.keys().next().value!)
}
/** The first of these words that has one. */
export const doubtOf = (keys: string[]) => {
  const k = keys.find((x) => kept.has(x))
  return k ? kept.get(k) : undefined
}
/** No mistake after all, or mended. A word ("2:255:3") or a whole ayah ("2:255"). */
export function dropDoubts(of: string[]) {
  for (const k of [...kept.keys()]) if (of.includes(k) || of.includes(k.slice(0, k.lastIndexOf(':')))) kept.delete(k)
}
