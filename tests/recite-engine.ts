// The real recognition engine for the tests that hear real audio (.github/workflows/recite.yml fetches the model).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { MODEL_REGISTRY, createEngine, loadReferenceIndex, ortBackend, type Engine } from '@tilawa/core'
import phrases from '@tilawa/core/assets/phrases-v1.json'
import { createEars, type Ears } from '../src/recite/ears'
import { LAYER, withLayer } from '../src/recite/vowel'

export const MODEL = 'node_modules/.cache/recite/model.onnx'

export async function loadEngine(): Promise<{ engine: Engine; ears: Ears }> {
  const ort = await import('onnxruntime-web/wasm')
  ort.env.wasm.wasmPaths = pathToFileURL(resolve('node_modules/onnxruntime-web/dist')).href + '/'
  ort.env.wasm.numThreads = 1
  const tier = MODEL_REGISTRY.tiers.find((t) => t.tier === 'lite')!
  const backend = await ortBackend(ort as never, withLayer(new Uint8Array(readFileSync(MODEL))), 'onnxruntime-web/wasm', { executionProviders: ['wasm'] })
  const reference = JSON.parse(readFileSync('node_modules/@tilawa/core/assets/ref-v3.json', 'utf8'))
  const run = backend.run.bind(backend)
  backend.run = async (feeds) => {
    const out = await run(feeds)
    // The lower layer the vowel listener reads: eight frames of 256.
    if (out[LAYER]?.data.length !== 8 * 256) throw new Error('The model does not give out its fourth layer')
    return out
  }
  const ears = createEars(backend, reference)
  return { ears, engine: createEngine({ reference: loadReferenceIndex(reference), phrases: phrases as never, model: { manifest: tier.manifest as never, backend: ears.backend, supported: tier.supported as never } }) }
}

export type Heard = { words: number; heard: number; wrong: string[]; missed: string[]; elsewhere: number; firstWordS: number | null; computeRatio: number }
/** A recording through the app's own follower, as fast as this machine can: what it heard of the words due, and what it called wrong. */
export async function hear(pcm: Float32Array, passage: { surah: number; from: number; to: number }, keys: string[], rate = 16000): Promise<Heard> {
  const { createFollower } = await import('../src/recite/follow')
  const real = await loadEngine()
  const ayah = (k: string) => Number(k.split(':')[1])
  const due = keys.filter((k) => ayah(k) >= passage.from && ayah(k) <= passage.to)
  const heard = new Set<string>()
  const wrong = new Map<string, string>()
  let at = 0
  let first: number | null = null
  let stray = 0
  const f = createFollower(
    real.engine,
    (e) => {
      if (e.type === 'heard' || (e.type === 'position' && e.key && e.state === 'locked')) {
        if (!due.includes(e.key!)) stray++
        first ??= at
        heard.add(e.key!)
      } else if (e.type === 'mistake') {
        if (e.status === 'confirmed') wrong.set(e.id, `${e.kind} ${e.key}`)
        else if (e.status === 'resolved' || e.status === 'uncertain') wrong.delete(e.id)
      }
    },
    20,
    real.ears,
  )
  await f.start({ surah: passage.surah, fromAyah: passage.from, toAyah: passage.to })
  const t0 = performance.now()
  // A second at a time, each finished before the next: nothing is dropped for being behind.
  for (let i = 0; i < pcm.length; i += rate) {
    for (let j = i; j < Math.min(i + rate, pcm.length); j += rate / 25) f.push(pcm.slice(j, j + rate / 25), rate)
    at = (i + rate) / rate
    await f.idle()
  }
  const took = (performance.now() - t0) / 1000
  await f.stop()
  return {
    words: due.length,
    heard: due.filter((k) => heard.has(k)).length,
    wrong: [...wrong.values()],
    missed: due.filter((k) => !heard.has(k)),
    elsewhere: stray,
    firstWordS: first,
    computeRatio: +(took / (pcm.length / rate)).toFixed(3),
  }
}
