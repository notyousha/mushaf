import { fileURLToPath } from 'node:url'
/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

/**
 * On-device recitation files, served from our own origin (docs/rebuild/RECOGNITION_SPIKE.md).
 * The reference and the WASM runtime come from node_modules; the 25 MB model is
 * downloaded once from the engine's GitHub release, checked against its
 * published sha256, and cached under node_modules/.cache so it is never committed.
 * None of these are precached by the service worker; the recogniser keeps its own copy.
 */
const ORT = JSON.parse(readFileSync('node_modules/onnxruntime-web/package.json', 'utf8')).version as string
const LITERT = JSON.parse(readFileSync('node_modules/@litertjs/core/package.json', 'utf8')).version as string
const RECITE_MODEL = {
  url: 'https://github.com/yazinsai/tilawa/releases/download/models-v3/tilawa-v3-lite-c16-l256-int8-1.onnx',
  sha256: '532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a',
  path: 'recite/v3/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx',
}
async function reciteFiles(): Promise<[string, Uint8Array][]> {
  const cache = 'node_modules/.cache/recite/model.onnx'
  let model = existsSync(cache) ? readFileSync(cache) : null
  if (!model || createHash('sha256').update(model).digest('hex') !== RECITE_MODEL.sha256) {
    const r = await fetch(RECITE_MODEL.url)
    if (!r.ok) throw new Error(`recite model: HTTP ${r.status}`)
    model = Buffer.from(await r.arrayBuffer())
    if (createHash('sha256').update(model).digest('hex') !== RECITE_MODEL.sha256) throw new Error('recite model: sha256 mismatch')
    mkdirSync('node_modules/.cache/recite', { recursive: true })
    writeFileSync(cache, model)
  }
  const files: [string, string][] = [
    ['recite/v3/reference/ref-v3.json', 'node_modules/@tilawa/core/assets/ref-v3.json'],
    ['recite/v3/runtime/ort-wasm-simd-threaded.wasm', 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'],
    ['recite/v3/runtime/ort-wasm-simd-threaded.mjs', 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs'],
  ]
  return [[RECITE_MODEL.path, model], ...files.map(([name, from]): [string, Uint8Array] => [name, readFileSync(from)])]
}
/**
 * Strict mode (docs/rebuild/PROGRESS.md, 28 Dec 2026): the Muaalem model, pinned, in two parts as GitHub Pages takes no file over 100 MB;
 * and the runtime it needs, whose script gets an export so that a module worker can load it. Never precached.
 */
const STRICT = 'https://huggingface.co/obadx/muaalem-fastconformer-base-v1/resolve/6fe7b3ad531f202e5e0f828277fa24b67d061e08/'
const STRICT_HALF = 60_096_192
async function strictFiles(): Promise<[string, Uint8Array][]> {
  const get = async (name: string, from: string, sha256: string) => {
    const cache = `node_modules/.cache/recite/${name}`
    const right = (b: Uint8Array) => createHash('sha256').update(b).digest('hex') === sha256
    const had = existsSync(cache) ? readFileSync(cache) : null
    if (had && right(had)) return had
    const r = await fetch(STRICT + from)
    if (!r.ok) throw new Error(`strict model: HTTP ${r.status}`)
    const b = Buffer.from(await r.arrayBuffer())
    if (!right(b)) throw new Error('strict model: sha256 mismatch')
    mkdirSync('node_modules/.cache/recite', { recursive: true })
    writeFileSync(cache, b)
    return b
  }
  const model = await get('muaalem-int8.tflite', 'fastconformer_streaming_int8.tflite', '882353de75defb2fd9c28f671497da848ebd8bc0f124aa1639a09f489bca9677')
  const wasm = 'node_modules/@litertjs/core/wasm/'
  return [
    ['recite/strict/model-0', model.subarray(0, STRICT_HALF)],
    ['recite/strict/model-1', model.subarray(STRICT_HALF)],
    ['recite/strict/bands.tflite', await get('muaalem-bands.tflite', 'fastconformer_streaming_processor_f32.tflite', '22a1974947a1d46fb38a7d4193aa4765801f711504802456de7ae0a0544ccf2b')],
    ['recite/strict/sounds.json', readFileSync('data/strict-sounds.json')],
    ...['litert_wasm_internal', 'litert_wasm_compat_internal'].flatMap((n): [string, Uint8Array][] => [
      [`recite/strict/runtime/${n}.js`, Buffer.concat([readFileSync(`${wasm}${n}.js`), Buffer.from('\nexport default ModuleFactory\n')])],
      [`recite/strict/runtime/${n}.wasm`, readFileSync(`${wasm}${n}.wasm`)],
    ]),
  ]
}
type Req = { url?: string }
type Res = { setHeader: (k: string, v: string) => void; end: (b: Uint8Array) => void }
function reciteAssets() {
  const served = new Map<string, Promise<Map<string, Uint8Array>>>()
  return {
    name: 'recite-assets',
    // The dev server hands out the same files, so Recite and Hifz can be tried without a build.
    configureServer(server: { middlewares: { use: (f: (q: Req, r: Res, next: (e?: unknown) => void) => void) => void } }) {
      server.middlewares.use((q, r, next) => {
        const [, name, part] = /\/(recite\/(v3|strict)\/[^?]+)/.exec(q.url ?? '') ?? []
        if (!name) return next()
        const files = served.get(part) ?? (part === 'v3' ? reciteFiles() : strictFiles()).then((f) => new Map(f))
        served.set(part, files)
        files.then(
          (m) => {
            const b = m.get(name)
            if (!b) return next()
            r.setHeader('Content-Type', /\.m?js$/.test(name) ? 'text/javascript' : name.endsWith('.wasm') ? 'application/wasm' : name.endsWith('.json') ? 'application/json' : 'application/octet-stream')
            r.end(b)
          },
          (e) => (served.delete(part), next(e)),
        )
      })
    },
    async generateBundle(this: { emitFile: (f: { type: 'asset'; fileName: string; source: Uint8Array }) => void }) {
      for (const [fileName, source] of [...(await reciteFiles()), ...(await strictFiles())]) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}

// GitHub Pages serves a project site from /<repo>/, so every asset URL needs
// that prefix. Overridable for local dev and other hosts.
const base = process.env.BASE_PATH ?? '/mushaf/'
// Preview builds set VITE_STORAGE_NS (see src/storage/ns.ts); their runtime
// caches get the same prefix so they never evict the real app's entries.
const ns = process.env.VITE_STORAGE_NS || 'mushaf'
const cn = (name: string) => (ns === 'mushaf' ? name : `${ns}-${name}`)

/**
 * A visible build stamp.
 *
 * An installed PWA can go on serving a cached app for days, which makes "it
 * still does the old thing" impossible to tell apart from "the fix did not
 * work". Settings shows this, so the question can be settled in one glance.
 */
const BUILD = JSON.stringify(
  `${new Date().toISOString().slice(0, 16).replace('T', ' ')} ${(process.env.GITHUB_SHA ?? 'local').slice(0, 7)}`,
)

/**
 * The dev server only; builds and tests never see it. src/v2/jsx.ts reaches React's runtime by its file, which the dev
 * server hands over as CommonJS and the browser refuses. Here it gets the converted one, and the app's own files get
 * the same step as in a build (the menus' languages), since JSX in dev goes through jsx-dev-runtime instead.
 */
function devJsx() {
  const RUNTIME = '\0dev-jsx-runtime'
  const SAID = '\0dev-jsx-said'
  return {
    name: 'dev-jsx',
    enforce: 'pre' as const,
    apply: (_: unknown, env: { command: string }) => env.command === 'serve' && !process.env.VITEST,
    resolveId(id: string, importer?: string) {
      if (id.endsWith('node_modules/react/jsx-runtime.js') && importer?.includes('/src/v2/jsx.ts')) return RUNTIME
      if (id === 'react/jsx-dev-runtime' && importer?.includes('/src/')) return SAID
    },
    load(id: string) {
      if (id === RUNTIME)
        return `import { Fragment, jsxDEV } from 'react/jsx-dev-runtime'
export { Fragment }
export const jsx = (t, p, k) => jsxDEV(t, p, k, false)
export const jsxs = (t, p, k) => jsxDEV(t, p, k, true)`
      if (id === SAID)
        return `import { Fragment, jsxDEV as make } from 'react/jsx-dev-runtime'
import { told } from '/src/v2/jsx.ts'
export { Fragment }
export const jsxDEV = (t, p, ...rest) => make(t, told(t, p), ...rest)`
    },
  }
}

export default defineConfig({
  base,
  define: { __BUILD__: BUILD },
  worker: { format: 'es' },
  // Only the app itself: the other pages in the repo (scripts/panels) ask for packages that are not installed, which stops the dev server's scan.
  optimizeDeps: { entries: ['index.html'], include: ['onnxruntime-web/wasm', '@tilawa/core', '@litertjs/core'] },
  plugins: [
    react(),
    // The menus in Arabic and the other languages: src/v2/jsx.ts.
    { name: 'said', config: () => ({ resolve: { alias: [{ find: /^react\/jsx-runtime$/, replacement: fileURLToPath(new URL('./src/v2/jsx.ts', import.meta.url)) }] } }) },
    devJsx(),
    reciteAssets(),
    VitePWA({
      /*
       * 'prompt', not 'autoUpdate' — and the app is the thing prompted.
       *
       * Under 'autoUpdate' the generated client wires `activated` straight to
       * `window.location.reload()` and never reaches `onNeedRefresh` at all,
       * which is the branch src/pwa.ts's `reloadWhenIdle` hangs off. So the
       * careful "never reload mid-recitation" logic there was unreachable, and
       * every deploy hard-reloaded the app the next time it was looked at.
       * Inside a TWA that is not a flicker: there is no address bar and no
       * tab, so the recitation stopping and the player emptying reads as a
       * crash.
       *
       * 'prompt' parks the new worker in `waiting` and hands the decision to
       * us. skipWaiting is dropped below for the same reason: the new worker
       * must not take the page until the app says the moment is safe.
       */
      registerType: 'prompt',
      // Registered by src/pwa.ts instead, so the app can force a check and
      // reload rather than waiting for the browser to notice on its own.
      injectRegister: false,
      manifest: {
        // The preview installs beside the Play app, so it carries its own name.
        name: ns === 'mushaf' ? "Al Mau'iza · الموعظة" : "Al Mau'iza 2.0 · الموعظة",
        short_name: ns === 'mushaf' ? "Al Mau'iza" : "Al Mau'iza 2.0",
        /*
         * Pinned, rather than left to default to start_url.
         *
         * The identity of an installed app is its id, and letting it fall out
         * of start_url means that moving the app to a domain root — which is
         * what a Play listing needs, so that Digital Asset Links can be served
         * from the origin — would present as a different app to anything that
         * had already installed this one.
         */
        id: base,
        start_url: base,
        scope: base,
        display: 'standalone',
        // minimal-ui, never 'browser': a fall back to a tab would put an
        // address bar over an app that is meant to be a mushaf.
        display_override: ['standalone', 'minimal-ui'],
        /*
         * Arabic, stated.
         *
         * vite-plugin-pwa fills in lang: 'en' when this is absent, and the
         * built manifest then disagreed with <html lang="ar" dir="rtl"> and
         * with DEFAULT_LANG. Bubblewrap reads the manifest, not the document,
         * so the Android build would have inherited the wrong default.
         */
        lang: 'ar',
        dir: 'rtl',
        description:
          'مصحف مرتل: تلاوات كاملة بأصوات قرّاء الحرمين وغيرهم، مع المصحف المطبوع، تعمل دون اتصال. A murattal mushaf: complete recitations, the printed page, and offline listening.',
        categories: ['education', 'lifestyle'],
        // The printed mushaf is 604 portrait pages; landscape has nothing to
        // offer it. Bubblewrap writes this into the activity.
        orientation: 'portrait',
        background_color: '#050506',
        /*
         * The cream, and it does not follow the theme picker.
         *
         * theming.ts re-stamps <meta name="theme-color"> at runtime, which the
         * browser honours. An installed Android app reads theme_color from the
         * manifest once, at install, for its system bars — so a reader who
         * chooses Kiswah gets black cards under a cream status bar. Fixing that
         * needs the native side, not this file.
         */
        theme_color: '#f6f0e6',
        icons: [
          // 'any' stated rather than implied: an unlabelled icon is treated as
          // 'any' by browsers, but Bubblewrap reads this list to decide what to
          // put where and should not have to guess.
          {
            src: `${base}app-mau-iza-192.png`,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `${base}app-mau-iza-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            // The book set smaller here, so it survives Android's circle crop (scripts/make-mauiza-art.py).
            src: `${base}app-mau-iza-maskable-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell only. Audio lives in IndexedDB and must never enter the SW cache.
        // Fonts are precached now that they are ours: the mushaf must render
        // correctly offline, not fall back to a system face.
        // A pattern with no leading globstar matches the root of dist and
        // nothing below it, so '*.{webp,jpg}' precaches the portraits while
        // leaving the 604 Ad-Duri pages under /duri/ alone. That distinction is
        // the whole reason the comment further down says webp cannot go in this
        // list: written with a globstar it would pull 79 MB into the install.
        //
        // Precached rather than left to the runtime cache because a portrait
        // nobody has looked at was never fetched — every face is a CSS
        // background image, so nothing requests it until its grid paints. A
        // reader who had only opened the home screen and then went offline
        // found six faces and fifteen empty rings on 'See all', which reads as
        // a broken app rather than as a cache miss.
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}', '*.{webp,jpg}', 'page-thumbs.bin'],
        // The mushaf layout (the text of all 604 pages) is precached: the Quran must open with no internet even
        // if the reader never opened it while connected. Word timings and the other editions stay lazy: they are
        // fetched when used and cached at runtime.
        globIgnores: [
          // Strict mode's own runtime: only for those who turn it on.
          'recite/strict/**',
          // Shown only where WebGL is missing; fetched there, kept by the image cache below.
          'scene-*.webp',
          // The alternate editions' layouts, for the same reason: 2.6 MB
          // each, and a reader opens one. Precaching them would put the
          // IndoPak mushaf on the phone of somebody reading the Madani.
          '**/layout-*.js',
          '**/timings-*.js',
          '**/forks-*.js',
          // Installer artwork. The OS fetches these when the app is added to
          // a home screen; the running app never asks for them, so precaching
          // costs a quarter of a megabyte for nothing.
          // These were named icon-*.png until the wordmark replaced the girih
          // star, so the exclusion had quietly stopped matching anything and
          // the four mark-* files were being precached after all.
          '**/mark-*.png',
          // The Cairo mark (Dec 2026) under new names, so iOS and Safari's cache cannot serve the old one.
          '**/app-cairo-*.png',
          // The book-and-ribbon mark (22 Dec 2026).
          '**/app-mau-iza-*.png',
        ],
        runtimeCaching: [
          {
            // Seek tables (src/player/exact.ts): one is fetched with each surah saved.
            urlPattern: /\/seek\/[\w-]+\/\d+\.bin$/,
            handler: 'CacheFirst',
            options: { cacheName: cn('seek'), expiration: { maxEntries: 700 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // The printed pages' own fonts: kept for good, as the Quran Foundation's terms allow whoever holds a Developer
            // Console account (the owner does, since 24 December 2026) and credits them.
            urlPattern: /^https:\/\/verses\.quran\.foundation\/fonts\/quran\//,
            handler: 'CacheFirst',
            options: { cacheName: cn('qf-fonts'), cacheableResponse: { statuses: [200] } },
          },
          {
            // Where the words stand on those pages: a week at most by the same terms, and renewed whenever a page is opened
            // online (and all of them every third day, src/v2/keepPrint.ts).
            urlPattern: /^https:\/\/api\.qurancdn\.com\/api\/qdc\/verses\/by_page\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: cn('qf-week'), expiration: { maxEntries: 1500, maxAgeSeconds: 7 * 86400 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // Tafsir from the Quran Foundation, whose terms allow keeping it a week at most.
            urlPattern: /^https:\/\/api\.qurancdn\.com\/api\/qdc\/tafsirs\//,
            handler: 'CacheFirst',
            options: { cacheName: cn('tafsir-week'), expiration: { maxEntries: 200, maxAgeSeconds: 6 * 86400 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // Tafsir from QuranEnc.com: shown at once from the phone and refreshed behind, as they ask for the latest version.
            urlPattern: /^https:\/\/quranenc\.com\/api\/v1\/translation\/sura\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: cn('tafsir'), expiration: { maxEntries: 240 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // What runs the recitation model: Recite has to open with no internet once the model is on the phone.
            urlPattern: /\/recite\/(v3|strict)\/runtime\//,
            handler: 'CacheFirst',
            options: { cacheName: cn(`recite-runtime-${ORT}-${LITERT}`), cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: /\/assets\/(mushaf-layout|layout|timings|forks)-[\w-]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: cn('mushaf-data'),
              // A timings file per reciter saved for offline listening, besides the layouts.
              expiration: { maxEntries: 80 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            /**
             * The reciters' portraits.
             *
             * They cannot go in globPatterns: adding webp there would sweep in
             * the 604 printed mushaf pages below, which are 79 MB. Matched here
             * instead — root-level images only, never the /duri/ pages — so a
             * face that has been seen once survives going offline, which for an
             * app built around offline listening it ought to.
             */
            urlPattern: ({ url }) =>
              /\/[^/]+\.(webp|jpg|jpeg)$/.test(url.pathname) && !url.pathname.includes('/duri/'),
            handler: 'CacheFirst',
            options: {
              cacheName: cn('reciter-photos'),
              /*
               * 220: 34 root-level images, and since the Haramain pages (Dec 2026) the 74 imam and muadhin
               * photos under /haramain/, which this pattern also matches. It was 120, against the 34.
               *
               * The ceiling only grows — four reciters were added in a single
               * commit recently — and when it crosses the limit the symptom is
               * portraits vanishing offline in least-recently-used order, on
               * devices nobody can inspect, with no error raised anywhere.
               */
              expiration: { maxEntries: 220, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            /**
             * The translations.
             *
             * Six files, five and a half megabytes between them, and a reader
             * needs one. Precaching all of them would put the Urdu, Hindi,
             * French and the Arabic tafsir on the phone of someone who reads
             * English — so they are fetched on first use and kept, which
             * makes the one you actually read work offline at the cost of the
             * one you actually read.
             *
             * The tajweed rules ride the same rule: 1.3 MB, and only the
             * reader who chooses the tajweed mushaf ever asks for it.
             */
            urlPattern: /\/(trans\/[\w-]+|tajweed)\.json$/,
            handler: 'CacheFirst',
            options: {
              cacheName: cn('translations'),
              expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Printed pages of the Ad-Duri mushaf. All 604 weigh 79 MB, far
            // too much to precache, but a page the reader has actually opened
            // should still be there on a train with no signal. Kept to a few
            // hundred so a whole juz of reading survives offline without the
            // cache growing without bound.
            urlPattern: /\/duri\/\d{3}\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: cn('duri-pages'),
              expiration: { maxEntries: 320, maxAgeSeconds: 60 * 60 * 24 * 180 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        /*
         * The waiting worker takes over when the app asks it to, not on its
         * own. `src/pwa.ts` sends it SKIP_WAITING at the first moment nothing
         * is playing and nothing is downloading, and reloads on the same beat.
         * Setting skipWaiting here instead took the page mid-surah.
         *
         * clientsClaim stays: it decides what happens once activation has
         * been agreed, which is that the new worker serves this page rather
         * than only the next one — the thing that made updates look as though
         * they had never shipped.
         */
        clientsClaim: true,
        cleanupOutdatedCaches: true,

      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    globals: true,
    /*
     * A git worktree checked out under .claude/ is a second, complete copy of
     * this repo, tests and all -- so vitest's default glob found every suite
     * twice and reported eighty files where there are forty. Worse, the copy
     * fails or passes on its own branch's code, which makes a run of this one
     * unreadable.
     */
    exclude: ['**/node_modules/**', '**/dist/**', '**/.claude/**'],
  },
})
