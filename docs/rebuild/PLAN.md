# Rebuild plan

Phase 0, 9 December 2026. Refines the roadmap in `BRIEF.md` section 19 using what the audit found. Every phase ends with evidence and your go-ahead. Nothing reaches `master` (and so the Play app) until you say so.

## Where the work happens

- Branch `rebuild`, created from the deployed commit `e056540`. Local only until you approve pushing it.
- **Preview for your phone (proposed, your decision, PROGRESS.md question 3):** `notyousha.github.io/mushaf-preview/` (the separate preview repo used in November). It is outside the Play app's scope, so installed users never see it. The brief says preview locally; this laptop cannot run a build, so a hosted preview is the practical route.
- **One hazard with that preview, and the fix.** Browser storage belongs to the whole `notyousha.github.io` site, not to a path. So the preview and the real app share the same IndexedDB database and localStorage in your browser. A preview that upgrades the database would break the live app on that phone (an older page cannot open a newer database). Fix: preview builds use their own database name and storage prefix (`mushaf-preview`), set at build time. This lands in the first Phase 1 commit, before anything is deployed to the preview.
- **CI:** `check.yml` today runs only for `reading-surfaces`. Phase 1 adds `rebuild`, because this laptop cannot run the type checker, the test suite or the build without freezing.
- The weekly catalogue refresh will keep committing `data/catalog.json` to `master`. `rebuild` is rebased onto it at the end of each phase.

## Principles that hold in every phase

1. Preserve every recording, setting, download and progress record. Migrate, never wipe. Reciter ids are storage keys and are never renamed.
2. Quran text, translations and tafsir only from pinned, verified sources, checked byte for byte in CI.
3. No fake data, fake waveforms, simulated recognition or dead buttons. Unfinished features are hidden behind a labelled developer toggle.
4. Glass on the control layer only, three surfaces at most, content stays flat.
5. Performance is measured, not asserted. Every phase reports a throttled trace against the Phase 1 baseline.
6. The existing tests that read source files as text will break during the rewrite. They are treated as a checklist of behaviours, and each behaviour gets a real test in the new structure before its old test is deleted.

## Phase 1: foundations

**Delivers**

- Fresh screenshots of today's app at 360x800 and 412x915, both modes, and the baseline performance trace.
- Preview storage isolation, CI for `rebuild`, and the Quran text integrity check (pins quran.com `text_uthmani` as shipped, cross-checks against Tanzil Uthmani after stripping the stray byte-order mark, fails CI on any byte change).
- **Design system:** tokens for colour (dark-first night palette plus the cream paper theme), type scale (about seven steps, nothing under 14 px for reading text), spacing (4 px base, about eight steps), radii (four), elevation, materials, motion durations and springs, icon sizes. One icon set. Fonts: UI Latin and UI Arabic chosen and licence-checked.
- **Glass material:** one primitive (`<Glass>`) with tiers A (Chromium refraction at the rim), B (blur with directional rim), C (solid), chosen at runtime, stepping down if frames drop, with a Reduce transparency setting. Moving lenses use the content-refraction technique (works in every browser).
- **Motion system:** a small spring solver for gestures plus spring curves baked into CSS `linear()` for everything else. Interruptible, reduced-motion alternatives, press feedback on pointer down.
- **App shell:** URL routes (hash based, so the Play app's scope and start URL do not change), playback clock moved out of the root component, Dock with the sliding lens, mini player that morphs, search reachable everywhere.
- **Glass Lab:** a hidden page (`#/lab`) showing every glass component over a Mushaf page, artwork, dark, light and scrolling content, with tier toggles and a live frame-time readout.
- **Microphone probe:** a hidden page (`#/lab/mic`) that asks for the microphone and shows a live level meter. Testing it inside the installed Play app means it must be on `master`, so it ships only with your OK (PROGRESS.md question 4); otherwise it is tested in Chrome on the preview.

**Done when**

- You have reviewed the Glass Lab on your test phone and it holds 60 fps while scrolling and during transitions (trace attached).
- The integrity check runs in CI and fails on a deliberately altered byte.
- The live app is unchanged.

**Risks**

- Displacement glass may be too slow on a mid-range phone. Mitigation: it is limited to resting bars, never animated, maps cached by size, automatic step-down to Tier B.
- If your test phone is an iPhone, Tier A cannot be seen on it at all (Safari ignores it). See question 1.

## Phase 2: Listen

**Delivers:** new Home (continue listening, latest studio recordings, Haramain archives with real weight, personal sections only when they have content), Haramain archive (Makkah and Madinah, year timeline, imam faces, filters, sort, recently played, downloads), **Haramain Time Machine** (one surah across all years), reciter profile, recording details, the premium player (mini to full morph by drag, queue, per-recording resume, sleep by time, surah or recording, share, open in Mushaf), real waveform for saved recordings, unified search (surah, reciter, year, imam, reference), downloads and storage view.

**Done when:** every one of the 10,419 reachable surah files is still reachable and playable (checked by a script over the catalogue, plus manual spot checks across all hosts), background playback and lock-screen controls work on your phone, existing favourites, downloads and last position survive the upgrade, and the trace is no worse than baseline.

**Risks:** "by night" browsing is not possible with the data we have (FEATURES 37); archive screens group by year and surah, with imam shown only where known and "unknown" elsewhere.

## Phase 3: Read

**Delivers:** the Mushaf switched on and rebuilt: page mode matching the printed Madani layout line for line, continuous mode, translation-assisted, word by word, focus mode, follow-along for timed reciters, ayah context menu (play, repeat, range, bookmark, note, translation, copy, share card, recite from here, add to hifz), jump to surah, juz or page, bookmarks to word, ayah, page or timestamp, tajweed colour layer with tap-to-learn, khatmah tracker.

**Typography spike first** (one or two days): render the same five pages in Amiri Quran (today) and in QPC V2 per-page glyph fonts (with a Unicode layer underneath for search, selection and screen readers), screenshot both against the printed page, check licence terms, page-break differences and download size. You choose (question 4).

**Done when:** a page-by-page check shows all 604 pages match the printed line breaks, the integrity check passes, bookmarks from today survive, word highlighting runs only where verified timings exist.

**Risks:** QPC V2 fonts must not be modified or subset (KFGQPC terms), must not be swept into the service worker precache, and their total size is not yet known (the spike measures it); they would load per page. If V2 page breaks differ from the 1405 layout, page-keyed hifz records need a mapping.

## Phase 4: Memorise (no microphone)

**Delivers:** Hifz Studio: range selection (surah, juz, page, ayah range, custom set, all memorised), glass word masks on the real page geometry (all, selected ayahs, words, percentage, all but ayah numbers, first word or letters, endings), peek next word or ayah, hold to peek, self-grading, modes (listen and repeat, progressive reveal, **middle-ayah challenge**, complete the ayah, continue, before and after, mutashabihat drills), per-ayah spaced repetition with buckets, daily revision session, memory map, session results, export and import.

**Done when:** a complete revision session works offline end to end in the installed app, existing page records and stumbles are migrated into per-ayah records, and the masks hide text completely (checked by screenshot at full zoom).

**Risks:** per-ayah scheduling needs migrated history to be useful on day one, and today's records are per page; a page record seeds all its ayahs at the same strength. Self-grading is honest but subjective, so the memory map labels itself "self-graded" until the microphone is in. Glass masks over a full page are many small surfaces: they use the content-refraction technique (no backdrop sampling) and are measured in the trace.

## Phase 5: Recite

**Delivers:** live word following with the colour language and the gliding glass bead, mistake marks with the tap-for-detail sheet, strict mode, session summary and mistake history, voice search. Starts with an on-device prototype using Tilawa v3 (self-hosted, telemetry off).

**Evidence before you decide where it runs:** model download size and time, time to first locked word, real-time factor, and accuracy (false accusations and catch rate) on a labelled test set of real recitations at several levels, measured on your phone. Option B (server) written up alongside with costs.

**Done when:** you have chosen A or B with those numbers in front of you, and the shipped behaviour matches the measured accuracy (uncertain words grey, never red).

**Risks:** Tilawa's accuracy is self-reported and Hafs only; fast recitation and children are unsupported; a 25 MB download on first use; battery and heat on mid-range phones; microphone behaviour inside the TWA is unconfirmed. A third-party API (for example one from Tarteel, if it exists) would send audio off the device and is your decision.

## Phase 6: Tajweed

**Delivers:** Tier 1 tajweed map with explanations and word clips (Burhaji word timings), then Tier 2 timing checks and Tier 3 articulation using HisnLabs tajweed-v2, rule by rule.

**Done when:** each shipped rule has measured precision on a test set with real learner mistakes, every rule below the bar is learn-only, and the in-app note says this supports learning and does not replace a teacher. A training plan (`TAJWEED_MODEL.md`) is written only if the open model fails validation.

**Risks:** the open tajweed model flags 4 to 9% of correct words (self-reported), so some rules may never pass the bar; a learner test set with tajweed labels needs a qualified teacher's time; QDAT's licence is unchecked.

## Phase 7: Memorise with the microphone, and chosen extras

**Delivers:** hide and recite with masks that melt as you recite, mic-checked tests in every hifz mode, analytics, plus whichever Tier 2 and 3 features you pick from `FEATURES.md`.

**Done when:** the chosen features are complete and consistent with the rest of the app, and every mic-checked mode shows uncertain words as grey, never as mistakes.

**Risks:** scope creep from the extras list; each extra is agreed before it starts.

## Phase 8: Polish and release

**Delivers:** full accessibility pass (contrast, 44 px targets, screen reader, reduced motion and transparency, RTL including page-turn direction), offline audit, performance pass on a real mid-range phone, store listing, privacy policy and data safety updates (listing exactly what changed, if anything), credits screen and `LICENCES.md` complete, release notes. Merge to `master` only with your explicit OK.

**Done when:** the quality bar in brief section 20 is met on a real mid-range phone, with each unmet item listed.

**Risks:** merging a long-lived branch into a `master` that the weekly catalogue job keeps changing; the first release after a rewrite reaching every Play user at once. Mitigation: a final rebase, a smoke test of every screen on the preview, and a rollback commit ready.

## Optional Phase 9: native iPhone shell

Capacitor wrapper with a SwiftUI tab bar and player accessory for Apple's own Liquid Glass, per `docs/native-ios.md`. Needs a Mac or a cloud Mac build, and an Apple developer account for anything beyond 7-day sideloading.

**Done when:** the app installs on your iPhone with the system tab bar and player accessory, and everything else runs unchanged inside it.

**Risks:** cost ($99 a year), App Store review of a web-wrapped app, and a second release channel to maintain.

## Cross-cutting risks

| Risk | Mitigation |
| --- | --- |
| The laptop (about 6 GB, often under 500 MB free) cannot run the type checker, full tests, builds or Chrome safely | CI does all checks; screenshots and traces only when at least 1.5 GB is free; one background agent at a time; you may be asked to close Brave or Zoom before a render step |
| Rewriting `App.tsx` breaks source-reading tests wholesale | Behaviour checklist, replaced test by test |
| Preview and live app share storage on `notyousha.github.io` | Separate database name for preview builds, first commit |
| Weekly catalogue commits to `master` | Rebase each phase; catalogue file is data only |
| Model licences and self-reported accuracy | Licences logged before use; every number re-measured on our own test set |
| Timings are scarce (4 reciters) | Features that need timings are scoped to timed reciters; alignment spikes are separate and validated |
| Safari and iPhone users get Tier B glass | Same shapes and motion; the native shell (Phase 9) is the route to Apple's real material |
