# Audit of the app as it is today

Branch `rebuild` at `e056540` (same as deployed `origin/master`). Read-only audit, 9 December 2026. Nothing was built or run; screenshots and traces are for the lead (placeholders at the end). Live checks were plain `curl`.

Line numbers are for this commit.

---

## 0. The findings that matter most

1. **Mushaf and Hifz are already built but switched off in production.** `READING_TABS = false` (`src/App.tsx:161`) hides the Mushaf page view, the Ad-Duri page images, the Hifz board and the Fork Drill. The code compiles and is tested (`tests/held-back.test.ts`), but no user can reach it.
2. **Six components are dead code.** `Waveform`, `ImportPanel`, `VerifyPanel`, `LockScreenPanel`, `FacePanel` and `ImamPanel` are not imported anywhere outside their own files. `Waveform.tsx:10-20` draws seeded random bars, so it is a fake waveform, but it never renders.
3. **Every audio host sends `Access-Control-Allow-Origin`.** Real waveform analysis is possible for all of them, but `<audio>` is created without `crossOrigin` on purpose (`src/player/engine.ts:44-45,100`), so Web Audio cannot read it today. See section 3.
4. **There is a backend of sorts.** A Cloudflare Worker (`worker/src/index.js`) proxies about 1,589 of the 10,419 reachable surah files, and the privacy page already says Cloudflare logs IP and URL (`public/privacy.html:139-151`).
5. **The Play package is `com.almauiza.quran`**, not `io.github.notyousha.mushaf` (`store/twa-manifest.json:2`, `store/ANDROID.md:105-111`, and the live assetlinks file).
6. **The Haramain archive is modelled per Ramadan year, not per night.** Each year is one 114-surah "mushaf" stitched from Taraweeh and Tahajjud. There is no night field anywhere. Imam per surah is known for only 2 of 57 years.
7. **App.tsx re-renders the whole app about 4 times a second while audio plays.** `timeupdate` calls `setTime` on the root component (`src/App.tsx:628,635`), and that component holds 49 `useState` hooks and every screen.
8. **There is no Quran text integrity test.** The displayed text is quran.com's `text_uthmani` (inside `data/mushaf-layout.json`), not Tanzil, and nothing compares it with a source.

---

## 1. Architecture

### Entry points

- `index.html` at the repo root is the app itself. There is no landing page and no `app/index.html` on this branch. (The `every-surface` branch moves the app to `/app/` and adds a "front door" landing page; that is why `.gitattributes:16` already names `app/index.html`.)
- `index.html:46-63` is a meta CSP. `index.html:104-166` is an inline boot script that stamps theme, mode, language and `dir` before first paint from localStorage. Its SHA-256 is pinned in `script-src`.
- `index.html:95-100` preloads six portraits for the home grid.
- `src/main.tsx` mounts `App`. `src/pwa.ts` registers the service worker and reloads only when nothing is playing or downloading (`src/pwa.ts:48-113`).
- Stray files: `alexa.html` (147 KB, a gzip blob) is tracked at the root and is junk. `yt.html` and `contact_en.html` are untracked.

### `src/App.tsx` (3,235 lines)

One component, `App` (`src/App.tsx:189`), owns almost everything.

- **State:** 49 `useState` hooks. Catalogue and reciter (`:190-191`), downloads and partials (`:192-198`), verdicts and favourites (`:200-201`), playback (`current`, `playing`, `mode`, `time`, `duration`, `repeat`, `shuffle`, `speedIdx`, `sleepAt`; `:202-214`), navigation (`tab`, `cameFrom`; `:220-242`), search, quota, error, busy, language, dialogs, Haramain year picker, faces, queue state, cast, Talqeen, player sheet state, theme, mode, onboarding, edition, Mushaf page state, translation id (`:976-1061`).
- **Screens are a `Tab` union**, not routes: `'home' | 'quran' | 'library' | 'text' | 'translation' | 'hifz' | 'more'` (`:139`). Each is a `{tab === 'x' && ...}` block inside one scroll container (`:2124-2733`). `quran` is the surah list of the selected reciter, `library` is the full roster plus Haramain years, favourites and downloads, `more` is settings.
- **Dock:** Home, Quran, Translation, More (`:1948-1987`). Text (Mushaf) and Hifz are added only when `READING_TABS` is true. Library has no dock entry; it is reached from Home's "See all" (`:2151`).
- **No URL routing.** The URL never changes with the screen, so there are no deep links.
- **Back stack:** `src/ui/backstack.ts` pushes a `history` entry for every open surface and closes the top one on `popstate`. App registers 8 of them (`src/App.tsx:1138-1145`): leaving a non-home tab, drill-in back, player sheet, confirm dialog, year picker, Mushaf picker, Mushaf index, Talqeen. Android back therefore works, but only through this stack.
- **Drill-in:** `drillTo(from, next)` stores `cameFrom` so the surah list can show a back arrow (`:242-261`).
- **Tab changes** go through `withTransition` (`:228`), which calls `document.startViewTransition` when present (`src/ui/transition.ts`). It is a root cross-fade, not a shared-element transition.
- **Player:** a full-screen sheet (`:2735-3153`) with a collapsed "now capsule" in the Dock (`src/ui/Dock.tsx`). Opening plays a CSS keyframe (`glass.css:897`), closing plays another (`motion.css:756`). There is no drag gesture.

### Build config (`vite.config.ts`)

- `base` is `/mushaf/`, overridable by `BASE_PATH` (`:7`). A build stamp (time plus commit SHA) is injected and shown in Settings (`:17-19`).
- PWA: `registerType: 'prompt'`, `injectRegister: false`, no `skipWaiting`, `clientsClaim: true` (`:24-43,262-275`).
- Manifest: name `Al-Mau'iza` plus the Arabic `الموعظة` (joined by a dash in the code), short name `Al-Mau'iza`, `id`, `start_url` and `scope` all `/mushaf/`, `lang: 'ar'`, `dir: 'rtl'`, portrait, `theme_color` and `background_color` `#f6f0e6` (`:44-130`). Live manifest matches.
- Precache: all JS, CSS, HTML, PNG, SVG, WOFF2 and root-level WebP/JPG (`:142`). Excluded: Mushaf layout, alternate layouts, timings, forks chunks and the install icons (`:146-161`).
- Runtime caches (all CacheFirst): `mushaf-data` (lazy JSON chunks, 8 entries), `reciter-photos` (120 entries, 1 year), `translations` (translations and `tajweed.json`, 12 entries), `duri-pages` (320 entries, 180 days) (`:163-247`). Audio is never in the SW cache; it lives in IndexedDB.
- CSP (`index.html:50-62`): `default-src 'self'`, one script hash, `style-src 'unsafe-inline'`, `font-src 'self'`, media and connect limited to the Worker, `archive.org`, `*.archive.org`, `download.quranicaudio.com`, `server8.mp3quran.net`, `cdn.mp3quran.net`. No third-party origins otherwise.

### Deploy (`.github/workflows`)

- `deploy.yml`: on every push to `master`: `npm ci`, `tsc --noEmit`, `vitest run`, `vite build`, upload `dist`, deploy to Pages.
- `refresh.yml`: **every Monday 04:00 UTC it runs `scripts/refresh-catalog.mjs`, commits `data/catalog.json` to `master` if Al-Dosari gained surahs, and triggers a deploy.** This is an automated writer to production. During the rebuild it will keep changing `data/catalog.json` on `master`, so expect conflicts there.
- `check.yml`: tsc, tests and build on pushes to `reading-surfaces` only. **It does not run for `rebuild`**, and the laptop cannot run these checks, so the rebuild branch needs its own CI trigger.
- `package.json` script `catalog` points at `scripts/build-catalog.mjs`, which does not exist. The real generator is `scripts/refresh-catalog.mjs`.

### TWA

- `store/twa-manifest.json`: `packageId` **`com.almauiza.quran`**, host `notyousha.github.io`, `startUrl` `/mushaf/`, `fullScopeUrl` `https://notyousha.github.io/mushaf/`, theme `#f6f0e6`, dark `#17120c`, notifications off, `fallbackType: customtabs`, version code `26082701`.
- Live `https://notyousha.github.io/.well-known/assetlinks.json` names `com.almauiza.quran` with two SHA-256 fingerprints (upload key and Play signing key). It lives in the user-site repo, not this one.
- `store/ANDROID.md:105-126` records that the id was `io.github.notyousha.mushaf` until 28 August 2026, when the Play Console turned out to be bound to `com.almauiza.quran`.
- `public/privacy.html` is live at `/mushaf/privacy.html` (HTTP 200).
- The installed app takes its system bar colour from the manifest once, so non-cream themes get a cream status bar (`vite.config.ts:92-101`).

### The Cloudflare Worker (`worker/`)

- `mushaf-audio.mushaftarteel.workers.dev`, free plan, no bindings (`worker/wrangler.toml`). Not deployed by CI; deployed by hand.
- It resolves and streams audio for hosts that send no CORS, use expiring signed URLs, or are blocked on some networks: Burhaji from midad.com (`/b`), Saudi Center mushafs (`/d`, `/t`, `/j`, `/bu`, `/sd`), several archive.org items (`/af`, `/az`, and others), and `/haram/{year}` and `/nabawi/{year}` (`worker/src/index.js:1-60,922-1080`).
- It adds CORS for `https://notyousha.github.io` and two localhost origins, exposes `Content-Range`, `ETag` and `Last-Modified`, passes `Range`, `If-Range`, `If-None-Match` through, and sets `Cache-Control: public, max-age=86400` (`:722-741,1206-1250`). It caches URL resolutions in the Cache API.
- **Logging:** the code has no `console.log`, no analytics and no storage of requests. Cloudflare itself keeps standard request data (IP, URL); the privacy page discloses this (`public/privacy.html:139-151`).
- **Against the brief:** "no backend" is not strictly true. The Worker is a stateless proxy, owned by the developer, that every Haramain-1446-Nabawi and 14 catalogue reciters depend on. If it goes down, about 15% of files stop playing.

---

## 2. Data

### Recordings catalogue

Two sources merged at load time (`src/catalog/load.ts`):

**A. `data/catalog.json` (717 KB, generated 2026-08-18, refreshed weekly by CI)**

- 35 reciters, 3,921 surah entries, 3,909 `verified: true`, 12 false.
- Shape (`src/catalog/types.ts`): `Reciter { id, name, nameEn, fullName, mushaf, mushafEn?, riwayah?, riwayahEn?, tag?, note?, photo, frames?, source, released, total, surahs: CatalogEntry[] }`; `CatalogEntry { surah, url, fallbackUrl, bytes, verified, voice?, ... }`.
- Every `fallbackUrl` is `null`, although the engine has a fallback path (`engine.ts:281`).
- One riwayah other than Hafs: `juhany` reads Ad-Duri (`riwayahEn` set). Incomplete reciters: Al-Juhany Duri 112, Ash-Shamsan 62, Ayyub 110, Husary Muallim 113, Abdul Basit Mujawwad 113, Al-Ajmy 111, Al-Qatami 109, Al-Jileel 113.
- Not all are "latest studio recordings": Al-Minshawi, Abdul Basit and Al-Husary are classic recordings.
- Home screen picks six by id in `src/catalog/home.ts` (also hard-coded as preloads in `index.html:95-100`).

**B. Haramain Taraweeh, `data/mosque-years.json` (85 KB, generated 2026-08-24) via `src/catalog/mosques.ts`**

- Source: archive.org items `Mecca{year}` and `Nabawi{year}`, uploaded by a third party.
- Makkah: 31 years (1414 to 1447 AH). Madinah: 26 years (1416 to 1447 AH). 57 collections, 6,498 surah files, every one `verified: false` (`mosques.ts`, `toReciter`).
- Row shape: `{ year, ce, imams: string[], bytes: number[114], secs: number[114] }`. Each year becomes a synthetic `Reciter` with id `haram-{year}` or `nabawi-{year}`, `group: 'makkah'|'madinah'`, 114 surahs.
- **There is no night.** A year is a compiled mushaf (Taraweeh plus Tahajjud), one MP3 per surah. Al-Baqarah spans many nights and several imams inside one file.
- Imam: `data/imams.json` holds 29 imams (name AR/EN, `serves`, photo). Each year row lists who led that Ramadan. **Per-surah attribution exists only for `makkah-1447` and `makkah-1446`** (`data/voices.json`, 228 surah attributions). Intra-surah changeover timestamps exist for 65 surahs in those two years (`data/segments.json`, 28 plus 37). For the other 55 years only "who led that Ramadan" is known.
- Excluded years with reasons are recorded in the file (Makkah 3, Madinah 6), for example "holds the Makkah recording".
- Missing metadata: night, date, rak'ah, prayer (Taraweeh vs Tahajjud), imam per surah for 55 years, recording quality, any provenance beyond the uploader.

Totals reachable today: **92 "reciters" (35 plus 57 year-collections), 10,419 surah files**, plus one bundled MP3 (`public/audio/burhaji-097.mp3`, provenance unrecorded per `NOTICES.md:255-258`).

### Quran text, layout, fonts, tajweed, translations

| Data | File | Size | Shape | Source |
| --- | --- | --- | --- | --- |
| Page layout and displayed text | `data/mushaf-layout.json` | 2.6 MB | `{version, pages: Line[][]}`, `Line {n, w: [text, "s:a:w"?][]}`; 604 pages, 8,820 lines, 77,429 words | quran.com API v4 `text_uthmani` with KFGQPC line numbers (`scripts/build-mushaf-layout.mjs:24-49`) |
| Uthmani text (build input only) | `data/quran-text.json` | 1.37 MB | `{surah: string[]}`, 6,236 ayahs | Tanzil Uthmani. **Starts with a BOM (U+FEFF) before 1:1.** Never shipped (`src/mushaf/data.ts:287`) |
| QPC 1421 glyph layout | `data/layout-qpc-v2-1421.json` | 1.6 MB | glyph code points, 604 pages | Built for an unshipped edition; not used at runtime |
| Divisions | `data/divisions.json` | 22 KB | juz, hizb, rub, page maps | quran.com, cross-checked with Tanzil (CC BY 3.0) |
| Tajweed | `public/tajweed.json` | 1.3 MB | `{"s:a:w": [rule, start, end][]}`, 49,782 words, 17 rule codes | quran.com `uthmani_tajweed`, projected onto our words, build refuses below 99.5% anchor accuracy (`NOTICES.md:294-310`) |
| Translations | `public/trans/*.json` | 8.1 MB total | `{surah: string[]}` | Tanzil: en-sahih, ur-jalandhry, hi-hindi, fr-hamidullah, ar-muyassar (tafsir) |
| Forks (similar phrases) | `data/forks.json` | 305 KB | `{n, text, at: {s,a,w,next}[]}` | Derived from Tanzil text by `scripts/build-forks.mjs` |
| Ad-Duri page images | `public/duri/001-604.webp` | 78 MB | raster pages | Provenance **unresolved and unprovable** (`NOTICES.md:40-60`); deployed but unreachable (held-back tab) |

- `data/translations.json` lists 5 translations; `NOTICES.md:262-268` still says six including Itani. The notice is stale.
- Fonts (`public/fonts/`, 832 KB): Amiri, **Amiri Quran (the Quran text face)**, Aref Ruqaa, IBM Plex Sans Arabic (400/500/600), Noto Nastaliq Urdu, all OFL. KFGQPC fonts were shipped and removed; `data/fonts.json` keeps their provenance. Amiri Quran is a generic Naskh Quran face; it does not reproduce the Madani print.
- Editions offered (`src/mushaf/editions.ts`): "Hafs, classic Medina, 1405" and the same with tajweed colours. Others listed as unavailable with reasons.

### Integrity checks

None compares bundled Quran text with a source. `tests/data.test.ts` checks catalogue shape and portraits, `tests/editions.test.ts` checks tajweed data shape. A byte-exact check against a pinned upstream copy is new work.

---

## 3. Audio

### Playback

- `PlayerEngine` (`src/player/engine.ts`) wraps one `HTMLAudioElement` (`:100`). No Web Audio graph, no `crossOrigin` (deliberate, `:44-45`).
- A saved surah plays from an IndexedDB blob via `URL.createObjectURL` (`:277,341`); otherwise it streams.
- `preservesPitch = true` (`:481`); speeds 1, 1.25, 1.5, 2, 0.5, 0.75 (`App.tsx:178`).
- Position is saved to IndexedDB on `timeupdate` (throttled) and on pause (`engine.ts:119-129`). **Only one last position is kept**, not one per recording (`src/db/prefs.ts:3-17`).
- Remote Playback (cast) is supported when the browser offers it (`engine.ts:501-521`).
- `mediaSession.ts`: metadata with artwork (precached `nowplaying-*.png`), play, pause, seek, previous and next track handlers, `setPositionState`, and a debug log in localStorage (`mediaSession.ts:46-83`).
- `playQueue.ts`: next and previous surah with repeat and shuffle, and `nextVoiceChange` (jump to the next imam in a Taraweeh year).
- `talqeen.ts`: "Talqeen Mode". The reciter reads a printed line, then the same line replays **muted** for exactly its length so the listener can repeat it. Needs line timings, so it works only for timed reciters (`App.tsx:2903-2916`). Reachable today from the player.
- Sleep timer: off, 15, 30, 60 minutes, end of surah (`App.tsx:180-182,3139-3149`). No "end of recording" or "end of ayah" option.

### Waveform

`src/ui/Waveform.tsx` builds 72 bars from a seeded random generator and a sine envelope (`:10-20`). It is fake, and it is not rendered anywhere. The live player uses a plain track and knob (`App.tsx:3015-3042`). There is no real waveform data in the repo.

### Timings

`src/mushaf/data.ts:88-175`:

| Recording | Granularity used | Surahs | Source |
| --- | --- | --- | --- |
| `burhaji-nabawi` | word | 114 | Quranic Universal Audio, CC BY 4.0 |
| `budair` | ayah | 113 | QUL recitation 43, matched to 0.00 s per surah |
| `juhany-hafs` | ayah | 113 | QUL recitation 162, matched to 0.00 s |
| `dosari` | ayah (file holds word times) | 38 (juz 30) | Own wav2vec2 CTC forced alignment (`scripts/align/`); word p90 0.5 to 1.0 s, so only ayah is shown |

No Taraweeh year has ayah or word timings. `scripts/align/` (Python, wav2vec2 CTC, resumable, with `evaluate.py`) is the only route and runs at about real time on a CPU.

### Audio hosts and CORS

One real file per host, taken from the catalogue. Checked with `curl -sIL`, with and without `Origin: https://notyousha.github.io` and `Range: bytes=0-1023`.

| Host | Files | ACAO | Range (206) | Accept-Ranges | ETag | Expose-Headers | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `mushaf-audio.mushaftarteel.workers.dev` (e.g. `/d/1.mp3`, `/nabawi/1446/1.mp3`) | 1,589 | `https://notyousha.github.io` (also sent with no Origin) | yes | yes | yes | Content-Range, ETag, Last-Modified | Our proxy; localhost:5177 also allowed |
| `archive.org/download/...` (catalogue items and `Mecca{y}`/`Nabawi{y}`) | 7,016 | `*` on the 302 and on the node | yes | on 302 and 200, not on the 206 | yes | none | Redirects to `dnNNN.ca.archive.org`; `allow-credentials: true` |
| `download.quranicaudio.com` | 1,363 | `*` | yes | on 200 only | **no** (Last-Modified only) | not Content-Range or ETag | BunnyCDN |
| `server8.mp3quran.net` | 114 | `*` | yes | yes | yes | Content-Length, Content-Range, ETag, Accept-Ranges | 301 to `cdn.mp3quran.net/audio/muhammad-luhaidan/` |
| `cdn.mp3quran.net` | 336 | `*` | yes | yes | yes | same as above | Cloudflare |
| `public/audio/burhaji-097.mp3` | 1 | same origin | n/a | n/a | n/a | n/a | Bundled |

Conclusion: every host allows cross-origin reads, so `crossOrigin="anonymous"` plus Web Audio analysis, or fetch-and-decode for precomputed peaks, is possible everywhere. The engine's comment that `crossOrigin` "fails silently across archive.org's redirect chain" (`engine.ts:44-45`) should be re-tested on a device before relying on live analysis; precomputed peaks avoid the question.

---

## 4. Browser storage (what a migration must preserve)

### IndexedDB: database `mushaf`, version 4 (`src/db/index.ts`)

| Store | Key | Value | Purpose |
| --- | --- | --- | --- |
| `audio` | `"{reciterId}:{surah}"` (legacy: bare surah number for Al-Dosari) | `{buffer, type, bytes, sourceId, storedAt}` | Completed downloads (older path) |
| `downloads` | `"{reciterId}:{surah}"` | `Manifest {key, reciterId, surah, url, type, totalBytes, bytesWritten, chunkSize, etag, lastModified, chunks, state, updatedAt}` | Resumable chunked downloads (`src/db/downloads.ts`) |
| `chunks` | `"{key}:{index}"` | `{buf: ArrayBuffer}` | Download chunks, assembled into a blob on play |
| `prefs` | string | any | Settings, see below |
| `stumbles` | `"{s:a:w}:{at}"` | `{key, surah, page, at}` | "I lost it here" taps from the player (`src/db/practice.ts`) |
| `pages` | page number | `{page, addedAt, lastReviewed, stumbles, streak, peeks?, peekMs?}` | Hifz review records |
| `faces` | imam id | `{buffer?, type, storedAt, frames?, zoom?, x?, y?}` | User-added portraits and framings (adding UI is dead code) |

`prefs` keys in use: `lastPosition` `{reciterId, surah, seconds}`, `reciterId`, `favourites` (`"{reciterId}:{surah}"[]`), `lang`, `theme`, `appearance`, `playerMin`, `onboarded`, `mushafEdition`, `mushafFullPage`, `mushafZoom`, `pageBookmarks` (number[]), `translationId`, `verdicts` (`Record<"{id}:{surah}", 'ok'|'wrong'>`), `purgedSuspectAudio`, `wirdPlan`, `wirdPagesRead`.

### localStorage

| Key | Value | Purpose |
| --- | --- | --- |
| `mushaf:theme` | theme id | Synchronous copy for the boot script |
| `mushaf:mode` | `light`/`dark`/`system` | Same |
| `mushaf:lang` | `ar`/`en`/`ur`/`hi`/`fr` | Same |
| `mushaf:glass` | `off` or absent | Glass kill switch (`src/ui/glass.ts:62-96`); no UI sets it |
| `mushaf:tview-size` | JSON number | Translation text size |
| `mushaf.remotelog` | JSON array | Media Session debug log |

### sessionStorage and caches

- `mushaf:launched` in sessionStorage: splash already shown this session (`src/ui/Splash.tsx:20`).
- Cache Storage: Workbox precache plus `mushaf-data`, `reciter-photos`, `translations`, `duri-pages`.

Migration notes: keep the database name and bump the version rather than recreate; downloads are large (a full reciter is up to about 2.9 GB) and must never be dropped; reciter ids (`dosari`, `haram-1447`, and so on) are keys inside favourites, downloads and positions, so they must not be renamed.

---

## 5. Features and screens

Reachable in production:

| Screen or feature | What it does | State |
| --- | --- | --- |
| Splash | Logo animation, held about 1.65 s, once per session (`Splash.tsx`) | Complete; slows cold start |
| Onboarding | Three questions: language, theme and mode, Mushaf edition (`Onboarding.tsx`); re-openable from Settings | Complete |
| Home | Brand header, continue card (resume where you were), six reciter faces, "See all", search button (`HomePanel.tsx`) | Complete, small |
| Quran (surah list) | 114 surahs for the chosen reciter, play, download, size, verified marks, search including references like `2:255` or `kahf 10` with play-from-ayah if timed (`SurahList.tsx`, `App.tsx:2160-2204`) | Complete |
| Library | Every reciter as a face grid with filter, two mosque cards that unfold a year list with imam faces and sizes (`ReciterPanel.tsx`, `App.tsx:2206-2345`), favourites, storage meter, downloads list with delete, download all, Juz 'Amma, pause and cancel | Complete; long, mixed page |
| Player sheet | Surah name, reciter, imam on now (Taraweeh), riwayah, office title, Talqeen, cast, favourite; transport (prev, -10 s, play, +10 s, next); scrubber; next-imam, shuffle, repeat, speed, stumble, sleep (`App.tsx:2735-3153`) | Complete; no queue view, no share, no "open in Mushaf" |
| Collapsed player | Capsule in the Dock | Complete |
| Translation tab | Ayah-by-ayah text from the layout plus chosen translation, follows the playing ayah when timed, tap to seek, text size (`TranslationView.tsx`) | Complete |
| More (settings) | Onboarding again, language (5), theme picker (8 themes x light/dark/system), photo credit, build stamp, force update (`App.tsx:2637-2731`) | Complete |
| Downloads | Chunked, resumable, ETag or Last-Modified validated, paused when offline, storage persistence request (`src/download/`, `src/storage/quota.ts`) | Complete |
| Media Session, lock screen | Metadata, artwork, handlers | Complete |
| i18n | ar, en, ur, hi, fr, with direction and native numerals (`src/i18n/`) | Complete |

Built but held back by `READING_TABS = false`:

| Feature | What it does |
| --- | --- |
| Mushaf view (`MushafView.tsx`, `MushafPage.tsx`) | 604-page, 15-line Madani layout rendered as live text in Amiri Quran, page pager, word highlight from timings, tajweed colouring, zoom, full screen, page bookmarks, index by surah and juz, edition picker |
| The veil (`MushafView.tsx:143-151,205-300`) | Hifz hiding with 4 levels: `off`, `faded`, `firsts` (first letters), `blank`, keeping layout geometry; press and hold to peek, peeks recorded per page |
| Stumble taps | Tap a word to record "I lost it here" into `stumbles` |
| `PagedMushaf.tsx` | Ad-Duri image pages for Al-Juhany |
| `HifzBoard.tsx` | 604-page heat map from stumbles, peeks and streaks; pages tiered sabaq, sabqi, manzil; "due today"; wird plans of 7 days, 30 days or Ramadan with progress |
| `ForkDrill.tsx` | Mutashabihat drill by audio: plays the shared phrase and cuts off where branches part, you supply the next word; ranks forks by your stumbles |

Dead code (never rendered): `Waveform` (fake), `ImportPanel` (import your own MP3s, matched by filename), `VerifyPanel` (mark a surah as right or wrong audio), `LockScreenPanel`, `FacePanel` (add your own imam portraits), `ImamPanel` (browse the archive by imam, using `src/catalog/byImam.ts`).

### What the existing hifz, tajweed and voice code actually does

The brief assumes these do not exist. They exist, in limited and honest forms, with no speech recognition anywhere:

- `src/hifz/schedule.ts`: a pure, tested scheduler. Tiers by age (same day = sabaq, within 7 days = sabqi, older = manzil), `dueScore`, `nextDue`, `review(rec, stumbles)` that resets or grows a streak, and wird plans. It is per page, self-reported, and not spaced repetition per ayah.
- `src/db/practice.ts`: stumbles and per-page records. Its header says there is deliberately no recitation checking (`:5-9`).
- `src/hifz/forks.ts` plus `data/forks.json`: shared-phrase forks and the drill builder.
- `src/mushaf/tajweed.ts`: loads `tajweed.json` and splits each word into coloured runs. This is a colour layer only (Tier 1 in the brief's terms, without explanations or detection).
- `src/catalog/voice.ts`: **not voice recognition.** It picks the artist label for the lock screen (the imam for a Taraweeh surah).
- `src/player/talqeen.ts`: listen-and-repeat by printed line with a muted replay as the gap. No microphone.
- Mic, speech recognition, alignment in the browser, mistake detection: none.

---

## 6. Glass and motion

### How the glass is built

- **CSS `backdrop-filter`** with blur, saturate, brightness and contrast driven by custom properties (`src/ui/glass.css:215-240,400-415`), classes `.lg`, `.lg-bar`, `.lg-chip`. Applied to the Dock, the now capsule, toast, dialog, the Mushaf top and bottom bars. The player sheet and the search field have had their blur removed for performance (`glass.css:1290-1315`).
- **WebGL rim** (`src/ui/lensGL.ts`): a rounded-rect SDF shader that paints a rim highlight with a slight red/blue fringe and a shade on one side, on a canvas under each `[data-glass]` element (search fields, Dock, player controls) and as the sliding Dock tab lens (420 ms, `lensGL.ts:161`). **It does not sample or bend the content behind.** There is no refraction.
- **No SVG `feDisplacementMap` anywhere.** The port from the ICNL site deliberately left it out (`glass.ts:5-7`).
- **Specular movement** (`src/ui/glass.ts`): one pointer listener and device tilt write `--lg-lx`/`--lg-ly` per surface, rAF-coalesced, IntersectionObserver-gated.
- Fallbacks: no backdrop support goes opaque (`glass.css:1126`), `prefers-reduced-transparency` sets blur to 0 (`glass.css:1144`), `lg-off` class kills it. There is no UI to switch glass off.

Verdict: tier B quality (blur plus a drawn rim), presented as Liquid Glass. It is the "blurred rounded rectangle with a bright border" the brief wants to leave behind, with a better rim.

### Motion system

- Tokens: `--t-fast` 140 ms, `--t-base` 220 ms, `--t-slow` 320 ms, `--ease-out`, `--ease-in`, `--ease-spring` (a cubic-bezier overshoot) (`src/ui/motion.css:12-21`). No real springs, no `linear()` springs, no JS physics.
- 18 `@keyframes` (15 in `motion.css`). Sheet in and out, dialog, toast, panel, rise, face, splash.
- View Transitions: root cross-fade only (`motion.css:823-831`), no named shared elements.
- Not interruptible: the player sheet is keyframes; no drag-to-dismiss or drag-to-expand. The Dock lens is the only gesture-like motion.
- Reduced motion: 22 media queries across the CSS.

### Why it feels "coded": numbers from the CSS

Counted over `src/ui/*.css` (8,438 lines, of which `theme.css` is 5,248):

- **Type:** 212 `font-size` declarations, **28 distinct values**. Tokens exist (`--text-xs` 0.8rem to `--text-xl` 1.95rem, `theme.css:144-148`) and cover 179 of 212; the rest are ad hoc (`0.72rem`, `0.78rem`, `0.85rem`, `0.9rem`, `1.05rem`, `1.15rem` and more). Plus 36 `font:` shorthands. `--text-xs` (12.8 px) is the most used size (106 times), and 0.72rem is 11.5 px: too small on a phone.
- **Radii:** 121 `border-radius` declarations, **29 distinct values**. Six radius tokens exist (`theme.css:87-96`), but `999px` is written by hand 13 times next to `var(--radius-pill)` 13 times, plus `2px`, `4px`, `10px`, `0.7rem`, `0.9rem` and others.
- **Spacing:** 506 padding, margin and gap declarations, **193 distinct values**; only 41 use the `--space-*` tokens. 33 distinct gap values.
- **Colour:** 346 distinct hex colours across 8 themes x 2 modes.
- **Motion:** 41 `transition` declarations, only 11 use duration tokens; 20 transition or animation declarations use literal ms or s; 4 distinct literal `cubic-bezier`s outside the tokens.
- **Layers:** 14 distinct `z-index` values; 37 media queries.
- **Touch targets under 44 px:** `.ctrl.small` (the whole aux row: shuffle, repeat, speed, stumble, sleep, next imam) min-width 2.2rem = 35 px (`theme.css:940`); toast close 30 px (`:1266`); back arrow 40 px (`:4552`); `.head-save` and `.build-update` with 0.3 to 0.4rem padding; Dock tabs 0.4rem padding. `.round` (44 px) and `.ctrl.big` (67 px) are fine.
- **States:** 60 `:active` rules exist, so pressed states are present on many controls, but transitions are mostly 140 to 220 ms after pointer up rather than on pointer down. No spinner anywhere: busy play shows a literal `…` (`App.tsx:2992`). 10 "empty" paragraphs, plain text. No skeleton loaders except 10 shimmer references in CSS.
- **Inline styles in App:** headings like `style={{ marginTop: '1.6rem' }}` (`App.tsx:2367,2397`).
- **Structure:** one 3,235-line component, CSS split by history (`theme.css`, `home.css`, `desktop.css`) rather than by component, and about 1,650 comment lines across the three main CSS files. Layout and look are tuned case by case, which shows as inconsistent rhythm.
- **Performance:** whole-app re-render on each `timeupdate` (see section 0).

---

## 7. Tests and CI

- 54 test files, about 507 cases (vitest, jsdom, fake-indexeddb). They cover catalogue shape, mosques, segments, timings granularity, downloads and resume, queue, media session handlers, lock screen, back stack, Dock, themes and boot script, i18n and numerals, Talqeen, schedule, practice, forks, editions, tajweed data, CSP hosts, a11y source checks, held-back flag.
- Many tests read source files as text and assert on them (for example `tests/a11y.test.ts:40-51`, `tests/held-back.test.ts`). A rewrite will break them wholesale; treat them as a checklist of behaviours, not as tests to keep green.
- **Fragile:** the CSP script hash. `tests/themeboot.test.ts` recomputes the SHA-256 of the inline boot script and compares it with the CSP; `.gitattributes:16-17` pins `index.html` (and `app/index.html`) to LF so Windows checkouts hash the same bytes. Any edit to the inline script needs the hash updated.
- `tests/csp-hosts.test.ts` asserts every catalogue host is allowed by the CSP. Adding a host means editing `index.html`, which changes nothing in the hash but must be kept in step.
- `vite.config.ts:289` excludes `.claude/**` so worktree copies of the tests are not run twice.
- CI as in section 1. No test or check covers Quran text bytes.

---

## 8. Other branches and earlier plans

| Branch | Unmerged | What it holds |
| --- | --- | --- |
| `every-surface` | 21 commits, 79 behind (26 Aug) | "One app, six surfaces": moves the app to `/app/` with a landing page, desktop three-pane layout, tablet, TV layout with remote focus, a watch wird counter, CarPlay and iOS shell in uncompiled Swift, keyboard support, native bridge. Rebase, not merge |
| `onboarding` | 0 | Fully merged |
| `mushaf-reader` | 0 | Fully merged; the comment at `App.tsx:158-159` points to it as the state of the reader with the KFGQPC face |
| `deploy-prep` | 1 commit, 57 behind | "Al-Buayjan and Baleela are complete; drop the Buayjan stand-in" (catalogue data) |
| `push-sudais-segments` | 2 commits, 70 behind | Imam styling and names; delete-downloads fix (likely superseded) |
| `reading-surfaces` | 0 ahead, 1 behind | Merged as PR #1 |

Worktrees: `C:/Users/yoush/mushaf/.claude/worktrees/every-surface`, `C:/Users/yoush/mushaf-onboarding`, `C:/Users/yoush/mushaf-work` (old master, 942514f).

Earlier plans:

- `docs/roadmap.md`: phases 0 to 4 "done": fixes, practice primitives (stumbles), memorisation system (HifzBoard, schedule), Fork Drill. Phase 1 "more synced voices" blocked on data. A section on the Ad-Duri riwayah. A "deliberately not building" list.
- `docs/PLAN-200.md` (for `reading-surfaces`): 12 "tonight" items (CI on branch, drop Clear Quran, 14 new reciters, skip splash on TWA, playRange interval leak, memoised rows, one text-size control, queue fixes, offline fail-fast, sleep timer at ayah, **move the playback clock out of App**), 20 "next", a "later" list, new reciters. It resolved glass tiers as device-capability heuristics with a manual override, and a backup export via share sheet. `docs/ideas-210.json` holds the 210 ideas behind it.
- `docs/native-ios.md`: Capacitor wrapper vs SwiftUI rewrite for real system Liquid Glass.
- `docs/superpowers/specs/2026-08-27-mushaf-reading-design.md`: the reader design.

Overlap with the brief: the clock refactor, glass tiers, sleep-timer options, backup export, mutashabihat drill, hifz hiding and wird plans are all already planned or built.

---

## 9. Verdicts

| Part | Verdict | Reason |
| --- | --- | --- |
| Catalogue (data and scripts) | Preserve | Careful, verified data with recorded exclusions; ids are user-data keys. Add a night/imam layer where sources allow, mark unknowns |
| Player engine | Improve | Solid `<audio>` engine with saved-blob playback; needs per-recording positions, queue, real waveform path, clock moved out of App |
| Media Session | Preserve | Complete and tested |
| Downloads | Preserve | Resumable, validated, quota-aware; reskin only |
| Mushaf renderer | Improve | Real 604-page layout and word keys exist; font is Amiri Quran, not a Madani face; held back for device polish |
| Translation view | Improve | Works and follows audio; needs the new type and layout system |
| Hifz (board, veil, schedule, forks) | Improve | Real foundations, but per page and self-reported; brief wants per ayah, more modes, glass masks |
| Glass | Rebuild | Blur plus drawn rim, no refraction; needs one material with real tiers |
| Motion | Rebuild | Token stub, keyframes, no springs, no gestures, no shared elements |
| Theming | Improve | 8 themes x 2 modes with contrast scripts; brief wants a tighter palette and dark-first |
| i18n | Preserve | 5 languages, RTL, numerals, tested |
| Onboarding | Improve | Works; restyle and shorten |
| Service worker | Preserve | Careful update logic for TWA; keep `prompt` and the idle reload |
| Worker proxy | Preserve | Needed for 15% of files; keep routes stable, it is part of the privacy story |
| App shell (App.tsx, navigation) | Rebuild | 3,235-line root with 49 `useState` hooks and no routing |
| Recite (mic, recognition) | New | Nothing exists |
| Tajweed explanations and detection | New | Only a colour layer exists |

---

## 10. Where the brief is wrong about today

1. **Name.** The code and store say `Al-Mau'iza` (`src/brand.ts:13`, `vite.config.ts:48-49`, `index.html` title, `store/LISTING.md:14`, `store/twa-manifest.json:4-5`), with "Al Quran" as a subtitle (`src/i18n/en.ts:10`). "Al Mauiza Al Quran" appears nowhere. The spelling the brief rules out also appears nowhere outside the brief.
2. **Package.** It is `com.almauiza.quran`, not `io.github.notyousha.mushaf` (`store/twa-manifest.json:2`, live assetlinks, `store/ANDROID.md:105-111`).
3. **No backend.** A developer-run Cloudflare Worker proxies about 1,589 files (`worker/`), and Cloudflare keeps request logs (disclosed in `public/privacy.html:139-151`). No analytics, ads or SDKs is true and is enforced by the CSP.
4. **Look today.** `#f6f0e6` is the manifest and TWA colour, but the default theme is `isha` ("Marble and night", prefers dark) (`src/ui/theming.ts:131`). The cream is the `mushaf` theme, one of eight. The installed app's status bar stays cream whatever theme is chosen.
5. **Haramain archive.** There are no nights. Recordings are per Ramadan year, one file per surah, compiled from Taraweeh and Tahajjud; imam per surah is known for 2 of 57 years. Browsing "by year, then night, then imam" needs data that does not exist in the repo.
6. **Content.** Not only the latest studio recordings: classic recordings (Al-Minshawi, Abdul Basit, Al-Husary) are in the catalogue, and one reciter is in the Ad-Duri riwayah.
7. **Licensing.** Tanzil is not the only constraint. `NOTICES.md` lists unresolved items: 32 imam and reciter portraits with no recorded licence (shipped by decision, `:161-199`), the Ad-Duri page images with unprovable provenance (`:40-60`), the bundled `burhaji-097.mp3`, and quran.com terms for the layout. Amiri fonts need copyright lines in `OFL.txt`.
8. **Hifz, tajweed and voice "do not exist yet".** Hifz board, veil, schedule, Fork Drill, Talqeen and a tajweed colour layer exist (section 5). Only speech recognition is missing.
9. **Quran text source.** The displayed text is quran.com `text_uthmani`, not Tanzil; Tanzil's text is a build input. A byte-exact check must name which source it pins.
10. **"Waveform".** There is no waveform in the live UI; the only one is a fake, unused component.
11. **Text integrity check.** None exists today (the brief asks for one; it is new work).

---

## Screenshots

**Not taken fresh in Phase 0.** Free memory on the laptop stayed between 170 and 480 MB all session, and the standing rule is no Chrome under 1.5 GB free (it crashed the machine on 15 November). So this section uses the phone captures already in the repo, `store/raw/*.jpeg` (412 px wide phone, 28 August, dark theme). They predate the November reading-surfaces merge, so the Dock lens, 14 extra reciters and the newer glass rim are not in them. Fresh captures at 360x800 and 412x915 in both themes are the first task of Phase 1, taken against a local preview when memory allows, otherwise against the deployed preview with curl-timed checks.

What the captures show, beyond the numbers in section 6:

| Screen | Problem |
| --- | --- |
| Home (`store/raw/home.jpeg`) | The Latin wordmark is a large bold serif, the Arabic wordmark is a small grey line under it: the Arabic name, the one with the finished calligraphy, is the weakest thing in the header. "Continue Reading" is a listening resume (surah plus a timestamp), so the label is wrong. The resume card is a photo of a Mushaf faded into a box with a grey gradient button. The reciter grid is three huge circular portraits per row with ring borders, and names such as "Sh. Dr. Muhammad Burhaji" wrap to three lines. The mini player and the Dock both sit on top of reciter names, with no fade or inset, so text is cut through. |
| Player (`store/raw/player.jpeg`) | A sheet over a blurred list rather than a player: a small portrait, then eleven circular icon buttons in three rows of different sizes. The play button has a double ring. The word "streaming" sits under the scrubber as plain text. The flag (stumble) icon has no label and its meaning is not guessable. No artwork, no queue, no sense of which recording or which year this is. |
| Translation (`store/raw/translation.jpeg`) | The full brand header (about 200 px) repeats at the top of a reading screen. Ayah numbers appear twice: a boxed "1:1" chip and the ayah marker. The translation picker is an outlined pill floating alone. Reading text itself is a good size. |
| All | Every surface is a dark rounded box with a 1 px border on a near-black page: cards inside a card-shaped page, which is the "template" look. Portraits are the only colour. |

## Performance baseline

**Not measured in Phase 0**, for the same memory reason. What is known from code and earlier traces:

- The root component re-renders about four times a second during playback (section 0, item 7). This is the first thing to fix in Phase 1, and it will be measured before and after.
- The November glass work measured scroll frame time under 4x CPU throttle at p50 16.7 ms on master after removing per-frame blur toggling and the snapshot step (memory note, not re-measured).
- Cold start includes a 1.65 s splash on first launch per session.

Phase 1 opens with a throttled trace (Chrome DevTools, 4x CPU, mid-tier mobile network) of: cold start to first contentful paint, home scroll, opening and closing the player, and five minutes of playback. That trace is the baseline every later phase is compared against.
