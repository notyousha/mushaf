/**
 * What plays after this surah, in order. `asked` plays first; after the last of it the order of the Mushaf goes on from there
 * (Shell.tsx `neighbour`), so that is what the list must show.
 */
export function upNext(released: number[], current: number, asked: number[]): number[] {
  const from = released.indexOf(asked.at(-1) ?? current)
  return [...asked, ...(from < 0 ? [] : released.slice(from + 1))]
}

/** The shortest `asked` that plays this order. */
export function askedFor(released: number[], current: number, order: number[]): number[] {
  for (let k = 0; k < order.length; k++) {
    const asked = order.slice(0, k)
    const plays = upNext(released, current, asked)
    if (plays.length === order.length && plays.every((n, i) => n === order[i])) return asked
  }
  return order
}

export const moved = <T,>(list: T[], from: number, to: number): T[] => {
  const out = list.slice()
  out.splice(to, 0, ...out.splice(from, 1))
  return out
}

export function shuffled(list: number[], random = Math.random): number[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
