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
