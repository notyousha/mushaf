import { body, buildWorld } from './sceneGeometry'
import { buildMark, markBody, type Place } from './mark'

export type Built = { data: Float32Array; count: number; solid: Float32Array }

export function buildPlace(w: Place, density: number, lanterns: boolean, finished?: ReadonlySet<number>): Built {
  const { data, count } = w === 'mz' ? buildMark(density) : buildWorld(w, density, finished, lanterns && (w === 'mk' || w === 'md'))
  return { data, count, solid: new Float32Array(w === 'mz' ? markBody() : body[w]()) }
}

const kept = new Map<string, Built>()
const keyOf = (w: Place, density: number, lanterns: boolean) => `${w} ${density} ${lanterns}`

/** Built once for as long as the app is open. The sky of finished surahs changes, so it is always built anew. */
export function placeBuilt(w: Place, density: number, lanterns: boolean, finished?: ReadonlySet<number>): Built {
  if (w === 'sk') return buildPlace(w, density, lanterns, finished)
  const key = keyOf(w, density, lanterns)
  const built = kept.get(key) ?? buildPlace(w, density, lanterns)
  kept.set(key, built)
  return built
}

let asked = false
/** Has the others built off the page, for the tabs still to be opened. */
export function buildAhead(places: Place[], density: number, lanterns: boolean) {
  const missing = places.filter((w) => !kept.has(keyOf(w, density, lanterns)))
  if (asked || !missing.length || typeof Worker === 'undefined') return
  asked = true
  const worker = new Worker(new URL('./sceneWorker.ts', import.meta.url), { type: 'module' })
  let left = missing.length
  worker.onmessage = (e: MessageEvent<{ place: Place; built: Built }>) => {
    const key = keyOf(e.data.place, density, lanterns)
    if (!kept.has(key)) kept.set(key, e.data.built)
    if (!--left) worker.terminate()
  }
  // Without it each is built as it is opened, as before.
  worker.onerror = () => worker.terminate()
  worker.postMessage({ places: missing, density, lanterns })
}
