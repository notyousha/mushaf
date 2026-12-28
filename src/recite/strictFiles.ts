import type { StrictFile } from './strictWorker'

/** What Strict mode downloads once, by size and hash; vite.config.ts puts the same files beside the app. */
export const STRICT_FILES: { model: StrictFile[]; bands: StrictFile; sounds: StrictFile } = {
  model: [
    { path: 'model-0', bytes: 60096192, sha256: 'f6fd9c00dab874872d0b0b8a12da446ba57a64f1a2d508346dd40ead4d9ecc39' },
    { path: 'model-1', bytes: 60096192, sha256: '3bfdf7b476cc757ab008d24875dc1829c7d958050cd39e334c14515de2c35e1e' },
  ],
  bands: { path: 'bands.tflite', bytes: 1187284, sha256: '22a1974947a1d46fb38a7d4193aa4765801f711504802456de7ae0a0544ccf2b' },
  // scripts/strict-sounds.mjs
  sounds: { path: 'sounds.json', bytes: 1443325, sha256: '4f55f4ae682f0a4dc6b3d9bd42d39a08cd753c872966e404974129c39fb6e971' },
}
