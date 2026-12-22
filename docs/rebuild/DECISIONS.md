# Decisions

Newest last. "Default" means I chose it without asking because it is cheap to undo; anything expensive to undo is in the open questions at the end of Phase 0 instead.

| Date | Decision | Why | Undo cost |
| --- | --- | --- | --- |
| 2026-12-09 | `rebuild` branch created from deployed `origin/master` (`e056540`), not from `reading-surfaces` | The brief says the live site is the truth about today. `reading-surfaces` is already merged into it. | None |
| 2026-12-09 | The brief is kept verbatim as `docs/rebuild/BRIEF.md` | It is the source of truth and must survive context compaction | None |
| 2026-12-09 | Reference frames from the nextayah video and the Tarteel screenshots are kept in `docs/rebuild/glass-frames/` but excluded from git | They are screenshots of other companies' apps and the repo is public | None |
| 2026-12-09 | Phase 0 screenshots and trace deferred to the start of Phase 1 | Free memory stayed under 500 MB all session; the standing rule is no Chrome under 1.5 GB (it crashed the laptop on 15 Nov) | None |
| 2026-12-09 | Proposed, **not decided** (URLs are yours to decide, brief section 4): hash routes (`#/mushaf/604`) for the new app shell. See PROGRESS.md question 5 | Keeps `start_url` and `scope` byte-identical, so the Play app and its asset links are untouched; GitHub Pages needs no 404 trick | Low now, higher once people share links |
| 2026-12-09 | Default: **no animation or router library**; a small spring solver plus CSS `linear()` springs | The brief asks for no heavy dependencies; `linear()` is supported in current Chrome, Safari and Firefox | Low |
| 2026-12-09 | Default: preview builds use their own storage namespace | Preview and live app share IndexedDB on `notyousha.github.io`; a schema upgrade on preview would break the live app on the same phone | None |
| 2026-12-09 | Default: real waveforms only for downloaded recordings (decoded on the device); a refined scrubber when streaming | Precomputing peaks for 10,419 files means tens of GB of transfer; live analysis needs `crossOrigin` on the audio element, which the engine avoids for archive.org redirects (to be re-tested) | Low |
| 2026-12-09 | Default: Haramain archive is browsed by year and surah; "by night" is out until a per-night source exists | There is no night data; inventing it breaks the brief's no-fakes rule | None |
| 2026-12-09 | Recommendation (not yet decided): prototype on-device recognition with Tilawa v3 | Streaming, word events with an uncertain state, 25 MB, CC BY 4.0 weights, MIT code; telemetry must be switched off | Decided by you in Phase 5 |
| 2026-12-09 | Recommendation (not yet decided): HisnLabs tajweed-v2 for tajweed Tiers 2 and 3 | Apache-2.0, 23 MB, evaluated on real learners; per ayah, not live | Decided in Phase 6 |
| 2026-12-09 | **Owner:** test phone is the iPhone | Owner's answer. iPhone browsers are all WebKit, so the owner sees Tier B (blur and rim); Tier A refraction is checked in Chrome on desktop or Android | None |
| 2026-12-09 | **Owner:** push `rebuild` freely; CI checks every push | Owner's answer ("you can push anything"). `master` is still never pushed without an explicit OK, because it deploys to every Play user | None |
| 2026-12-09 | **Owner:** preview lives at `notyousha.github.io/mushaf-preview/`, built from `rebuild` by a workflow in that repo every 15 minutes (or on demand), with its own storage namespace `mushaf-preview` | Owner's answer to question 3. The workflow builds the public `rebuild` branch, so no token is shared between repos | Low |
| 2026-12-09 | **Owner:** on screen "Al Mauiza" with "Al Quran" beneath | Owner's answer to question 6 | Low |
| 2026-12-09 | Hash routes adopted for hidden pages (`#/lab`, `#/lab/mic`) | Question 5 left to my recommendation; keeps `start_url` and `scope` unchanged | Low |
| 2026-12-09 | ~~UI Latin font is the system face~~ Superseded the same day: Instrument Sans and Instrument Serif, as in the prototype | The owner asked for the app to match the prototype exactly; both are OFL and self-hosted (about 74 KB) | Low |
| 2026-12-09 | Recitation marks are the colour of the word only: red mistake, amber tajweed, grey unsure. No underlines, circles or boxes | Owner's direction after the prototype: marks around a word collide with the harakat of the lines above and below | None |
| 2026-12-09 | The reading bubble sits behind the word and is sized from the word's ink (canvas text metrics); hidden mode has no glass on words, they fade in | Owner's direction, matching the nextayah and Tarteel references | None |
| 2026-12-09 | **Owner:** the 2.0 screens match the prototype one to one | Owner's direction after seeing Home on the iPhone. The prototype's sources are kept in `docs/rebuild/prototype/` as the reference | None |
| 2026-12-09 | **Owner:** glass motion follows Apple's. Tab lens uses damping ratio 1, response 0.4 s, driven per frame so it can be grabbed mid-flight | Owner's direction ("same as Apple animation"); values from Apple's WWDC 2018 *Designing Fluid Interfaces* | None |
| 2026-12-09 | Where the prototype showed recognition that does not exist yet, the screen keeps the design and states the limit briefly instead of faking it | Brief section 3, no fakes | None |
| 2026-12-09 | **Owner:** finding reciters. Library tabs Makkah, Madinah, Studio; a page per Ramadan and per person; one search for names, years, mosques and surahs. Reciter photos everywhere, with a Settings switch to hide them | Owner chose structure C and photos in lists and pages (spec `docs/superpowers/specs/2026-12-09-finding-reciters-design.md`) | Low |

## 9 Dec 2026: Madinah 1441 (2020) restored from a second archive

Nabawi1441 holds the Makkah recording, so Madinah 2020 was withheld. The item `trtel-alquran-tarawih-1441` (trtel.vip, a Madinah-only archive on archive.org) is the real one: every file's tag names Madinah imams, one long surah matches Mecca1441 to the second (a true duplicate matches about 79), and Al-Baqarah is the largest file. It is 64 kbps against 128 elsewhere. Served through the Worker's `ITEM_OVERRIDES` like Madinah 1446. Needs a Worker deploy before it plays.

Not done, for the owner: Makkah 1443 stays withheld. Mecca1443 matches the Madinah 1443 recording to the second on surahs 14, 27, 29 and 38, so it is a mixed item, and no other complete Makkah 1443 copy was found (the per-imam items are split by night, not by surah). The same trtel archive also matches Mecca1421 and Mecca1422 to the second on about 79 surahs each, which suggests the Makkah 1421 and 1422 years we ship may be the Madinah recording; this needs checking against a third source before anything changes. trtel also has Madinah 1415, 1423, 1437 and 1443, which could fill those gaps after the same checks.

## Makkah 1443 (Ramadan 2022) restored, Madinah 1441 actually played from its own item (10 Dec 2026)

- Makkah 1443 ships from `MakkahTaraweeh1443` (haramain.com's archive of Haramain prayers, added 13 May 2022), not `Mecca1443`, which a listener reported and which matches Madinah 1443 on four surahs. The new item: 114 surahs named 001..114, Al-Baqarah the largest, passes the build's pace check, no surah within 1 s of Nabawi1443 or of any published year (three short surahs only coincide with Mecca1443). Streamed straight from archive.org (`ITEMS` in `src/catalog/mosques.ts`). Owner asked for it on 10 Dec; still worth one listen.
- Madinah 1441's data came from the trtel item since 9 Dec, but the app still built `Nabawi1441` URLs (the Makkah audio). It now goes through the Worker, whose ITEM_OVERRIDES already serves the trtel item (checked: 206, 39,954,815 bytes for Al-Baqarah).
- The Worker's `haram` skip list no longer names 1443: `/haram/1443/{n}.mp3` serves MakkahTaraweeh1443 through `ITEM_OVERRIDES` (deployed 10 Dec). The app still streams that year directly from archive.org.
- YouTube was not used: ripping it breaks YouTube's terms, and the app needs plain MP3 files on Range-capable hosts.

## 21 Dec 2026: the owner's seven picks and the 100 ideas

Chosen from the prototypes: Home opens as an open sky; the scene arrives ring by ring; the studio scene is an open mushaf on its stand; the Taraweeh archive is rings, one a year; Continue is the surah's name filling up; prayer times are five arches; the panels are one large and four small. All 100 ideas were ticked: state in IDEAS.md.

- Studio recordings are a third choice beside Makkah and Madinah on Home. It is stored apart (`v2-home-studio`), so the shared mosque setting is unchanged.
- The scene hears the recitation by fetching and measuring 20 seconds of the playing file at a time (`listen.ts`), not by routing the player through Web Audio. Data Saver turns it off. Files that cannot be read leave the scene calm; nothing is made up.
- 22 Dec, the owner's request: the studio scene is now the Makkah Gate, the open Quran on its stand over the Jeddah road, in place of the plain mushaf on a stand. The voice's reaction at night was too white; it is dimmer and keeps its colour.
- Cairo is for Arabic names and headings only. Quran text and its ayah numbers keep their faces.

## 22 Dec 2026: reading, reciting, exam and settings, at the owner's request

- The page has one row above and, in Recite and Hifz, one row below; nothing lies over the text. The tab bar stays in reading (owner, 10 Dec) and is gone in Recite and Hifz, where it covered the controls.
- "Large ayahs" is a second way to read every mode: type of 26 to 48 px that wraps, with a meaning under each ayah if one is chosen. The printed page stays the default.
- The exam (3, 5, 10 or 20 questions) is taken on its own page: a random ayah, recited on from there, marked, then the next.
- The recitation judge scores the model's own sound probabilities against the ayah (`RECITE_JUDGE.md`). It prefers silence to a false mark: it finds most skipped words and only some wrong vowels.
- Menus come in English, Arabic, Urdu, French and Hindi for the tabs, reader, exam and settings. The rest is still English, and the layout stays left to right. The Arabic, Urdu, French and Hindi were written by Claude and need a speaker's check.
- Screenshots are also taken on a Mac in CI: Linux WebKit misplaces some Quran marks and ignores the tajweed palettes; the Mac shows both correctly.
