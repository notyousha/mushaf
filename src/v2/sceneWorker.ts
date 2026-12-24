// Builds the scenes not on show yet: each takes a third of a second or more, which on the page itself froze a tab's slide.
import type { Place } from './mark'
import { buildPlace } from './worlds'

const scope = self as unknown as { onmessage: (e: MessageEvent<{ places: Place[]; density: number; lanterns: boolean }>) => void; postMessage: (m: unknown, t: Transferable[]) => void }
scope.onmessage = (e) => {
  for (const place of e.data.places) {
    const built = buildPlace(place, e.data.density, e.data.lanterns)
    scope.postMessage({ place, built }, [built.data.buffer, built.solid.buffer])
  }
}
