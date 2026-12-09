# Features, ranked

Phase 0, 9 December 2026. Built from the brief (sections 10 to 15), the audit, the research, the two reference apps, and my own ideas. Ranked by value to a user, then effort.

**Key.** Value: 1 (nice) to 5 (reason to install). Effort: S (days), M (one to two weeks), L (weeks), XL (a phase of its own). Needs: **Static** works on GitHub Pages as it is; **Model** needs an on-device model; **Data** needs data we do not have yet; **Backend** needs a server and changes the privacy promise. **Exists** marks what the audit found already built (often switched off).

## What the best Quran apps get right, and where they stop

| App | Does well | Falls short |
| --- | --- | --- |
| Tarteel | Live word following, hidden verses that keep page geometry, random tests, mistake counts | Tajweed checking is not offered. Busy dashboard, streak guilt, premium upsell. Flat Material look. Generic reciter list, no historical recordings. |
| nextayah (the reference video) | Real iOS Liquid Glass, calm Mushaf, a beautiful recite moment, skeleton loading | Leaderboards and XP; violet-pink gradients; no archive; iOS only |
| quran.com | Printed-page fidelity (per-page glyph fonts), word-by-word, many translations and tafsir, word timings | A website first; no hifz, no recitation |
| Every one of them | | Nobody has the Haramain archive. Nobody lets you hear how Makkah recited a surah in 1414 and in 1447 side by side, then open that surah to memorise it. |

That last row is the opening. Al Mauiza has 57 Ramadan collections across 34 years. The features ranked highest below are the ones that join that archive to reading and memorising.

## Tier 1: build first (foundations and the reasons to install)

| # | Feature | Value | Effort | Needs | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | **Design system, glass material, motion system** | 5 | L | Static | Everything else is built from it. Phase 1. |
| 2 | **New app shell**: real routes (deep links), playback clock out of the root, one screen per module | 5 | M | Static | Fixes the whole-app re-render during playback. Enables shortcuts, shared links, teacher links. |
| 3 | **Premium player**: mini player morphs into full player, drag to expand and dismiss, queue, per-recording resume, sleep by time or surah or recording, share, open in Mushaf | 5 | L | Static | Player engine, Media Session and downloads are preserved, reskinned and extended. |
| 4 | **Haramain archive, rebuilt**: Makkah and Madinah destinations, timeline of years, imam faces per year, filters, recently played, downloads | 5 | M | Static | Data exists per year and surah. "By night" does not (see Tier 4). |
| 5 | **Haramain Time Machine**: pick a surah, hear it across every year that has it, with the imam where known, one tap apart | 5 | M | Static | My top new idea. Uses data we already ship (57 years x 114 surahs). No other app can do it. |
| 6 | **Mushaf reader, switched on and rebuilt**: page mode, continuous, translation-assisted, focus mode, jump to surah/juz/page, ayah context menu, bookmarks, notes | 5 | L | Static, **Exists** | 604-page layout, tajweed layer, bookmarks and index already exist behind `READING_TABS`. |
| 7 | **Printed-page typography** (QPC V2 per-page glyph fonts, Unicode layer underneath for search, selection, screen readers) | 5 | M | Static | Biggest single lever on "the Quran text is beautiful". Needs a spike and your decision (question 4). |
| 8 | **Hifz Studio without the microphone**: glass word masks on the real page geometry, peek next word or ayah, hold to peek, self-grade (knew it, hesitated, missed) | 5 | L | Static, **Exists** | Veil (4 levels) and peek tracking exist. Rebuilt as glass capsules. |
| 9 | **Middle-ayah challenge**: choose a surah, juz, range or "all I have memorised"; get an ayah from the middle; continue; follow-ups (what comes before, which page) | 5 | M | Static | Asked for by name. Tarteel's headline "test randomly from anywhere" shows demand. Favours weak ayahs. |
| 10 | **Per-ayah spaced repetition** with a daily revision session, buckets (new, recent, revision, strong, weak), memory map | 5 | M | Static, **Exists** | Today's scheduler is per page and age-based. Migrate page records rather than drop them. |
| 11 | **Text integrity check** in CI, byte-exact against a pinned source | 5 | S | Static | Required by the brief; cheap; protects everything. |
| 12 | **Progress export and import** to a file | 4 | S | Static | No accounts, so this is the only backup. |

## Tier 2: next (high value, depends on Tier 1)

| # | Feature | Value | Effort | Needs | Notes |
| --- | --- | --- | --- | --- | --- |
| 13 | **Recite: live word following** with the colour language (correct, amber, red, outlined red, grey) and the gliding glass bead | 5 | L | Model (Tilawa, 25 MB, on device) | Phase 5, after you choose where it runs. Hafs only. |
| 14 | **Hide and recite** (hifz with the microphone): masks melt as you recite correctly | 5 | M | Model | Same engine as 13. |
| 15 | **Voice search**: recite a few words, land on the ayah | 4 | M | Model | Same engine. Ambiguous on repeated ayahs; shows a short list then. |
| 16 | **Tajweed map (Tier 1)**: colour layer, tap a word to learn the rule, hear a verified reciter say that word | 4 | M | Static, **Exists** (colours) | Word clips only where word timings exist (Burhaji, CC BY 4.0). |
| 17 | **Mutashabihat drills**: similar ayahs side by side with differences marked, then tested | 4 | M | Static, **Exists** (Fork Drill) | Existing forks data plus QUL mutashabihat once its licence is checked. |
| 18 | **Before and after**, **complete the ayah**, **continue the recitation** | 4 | S each | Static | Same engine as 9. |
| 19 | **Listen and repeat** (ayah plays N times with gaps, range loops) | 4 | S | Static, **Exists** (Talqeen, by line) | Needs ayah timings, so timed reciters only (4 today). |
| 20 | **Session results** that animate in: accuracy, ayahs done, weak spots | 4 | S | Static | Self-graded until the microphone is in. |
| 21 | **Real waveform** for downloaded recordings (decoded on the device), refined scrubber when streaming | 3 | S | Static | Every host sends CORS, but precomputing peaks for 10,419 files is tens of GB of transfer. On-device for saved files is honest and free. |
| 22 | **Ayah share card** (designed image, verified text, reference) | 3 | S | Static | |
| 23 | **Unified search**: surah, reciter, year, imam, ayah reference, Arabic phrase | 4 | M | Static | Arabic phrase search uses the Unicode layer. |

## Tier 3: polish and delight

| # | Feature | Value | Effort | Needs | Notes |
| --- | --- | --- | --- | --- | --- |
| 24 | **Tajweed timing checks (Tier 2)**: madd and ghunnah length against your own pace | 4 | M | Model (HisnLabs tajweed-v2, 23 MB) | Ships rule by rule, only above the precision bar. |
| 25 | **Tajweed articulation (Tier 3)**: qalqalah, ikhfa, idgham, iqlab, heavy and light letters | 4 | L | Model | Same model. Learn-only for any rule that does not pass. |
| 26 | **Qari shadowing**: hear an ayah, repeat it, compare | 4 | M | Model + timings | |
| 27 | **Reciter comparison per ayah** | 3 | S | Timings | Four timed reciters today; grows with alignment work. |
| 28 | **Ayah of the day** | 3 | S | Static | Deterministic by date, verified text, optional audio. |
| 29 | **Khatmah tracker** | 3 | S | Static, **Exists** (wird plans) | |
| 30 | **Home screen shortcuts** (continue listening, today's revision) | 3 | S | Static | Manifest shortcuts; Android long-press. |
| 31 | **Haptics** at key moments, with a setting | 2 | S | Static | Android only; iPhone Safari has no web vibration. |
| 32 | **Reflection notes and recitation journal** | 3 | S | Static | |
| 33 | **Teacher link**: an assignment encoded in a URL; the student sends back an exported report | 3 | M | Static | No accounts needed. |
| 34 | **Local profiles** for a family on one device | 3 | M | Static | |
| 35 | **Ramadan mode**: a nightly Taraweeh listening plan, khatm progress, rehearse tonight's portion | 4 | M | Static, partly Data | The honest version uses surah-level data; per-night mapping waits on Tier 4. |
| 36 | **Offline packs**: Mushaf fonts and data, chosen recordings, recognition models | 3 | M | Static | Downloads system already handles large files. |

## Tier 4: needs data or a decision first

| # | Feature | Blocker |
| --- | --- | --- |
| 37 | **Browse the archive by night** | No night data exists. Each year is a compiled mushaf, one file per surah. Needs a new source with per-night recordings, checked and licensed. |
| 38 | **Imam per surah for all years** | Known for 2 of 57 years. Could be derived by voice matching, but that is a model making claims about who is reciting; only with human review. |
| 39 | **Follow-along for Haramain recordings** | No timings exist anywhere. Offline alignment (Tilawa in Node, or MFA with `mfa-quran-hafs`) is a spike; only ships where validated against hand-checked boundaries. |
| 40 | **IndoPak Mushaf** | Font permission (quranwbw), and 610 pages makes page numbers edition-scoped. |
| 41 | **The Clear Quran translation** | Furqaan Institute licence. |
| 42 | **Native iPhone app with Apple's own Liquid Glass** | A Mac (or cloud Mac) and an Apple developer account ($99/yr). Plan already written in `docs/native-ios.md`. |

## Later, needs a backend

| Feature | What it would cost | What changes in privacy |
| --- | --- | --- |
| Cloud sync of progress | A small database and accounts; free tiers exist but need upkeep | Accounts, stored progress, a new privacy policy and Play data safety form |
| Teacher dashboard (live, many students) | Same plus storage for recordings | Voice recordings stored on a server |
| Server-side recognition (Option B) | GPU or CPU inference; roughly tens to hundreds of dollars a month depending on use | Microphone audio leaves the device |

## Things I recommend not building

- Leaderboards, XP, streak flames, sad faces for missed days. They fight the calm the brief asks for.
- A random-number "waveform" (there is one in the code; it will be deleted).
- Any feature that labels a Haramain recording with a night, date or imam we cannot prove.
