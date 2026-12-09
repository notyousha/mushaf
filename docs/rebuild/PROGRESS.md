# Progress

## Now

Phase 1 (foundations), started 9 December 2026 on the owner's go-ahead. The owner answered questions 1, 2, 3 and 6 (see DECISIONS.md); the rest follow my recommendations.

### Done in Phase 1 so far

- Preview storage isolation (`src/storage/ns.ts`); production names unchanged and tested.
- Quran text integrity test (`tests/quran-integrity.test.ts`): SHA-256 pins on every Quran and translation file, ayah-by-ayah cross-check against Tanzil (4 known alef variants listed exactly).
- CI on every `rebuild` push (`check.yml`). Preview auto-built from `rebuild` by `notyousha/mushaf-preview` `.github/workflows/build.yml`.
- Design tokens, spring motion, Glass in tiers A/B/C, reading page with ink-fitted bubble and hidden mode, listening pill: all on the hidden Glass Lab, `https://notyousha.github.io/mushaf-preview/#/lab`.
- Microphone test, `#/lab/mic`.

### Still to do in Phase 1

- Fresh screenshots and the baseline performance trace (this laptop cannot run Chrome; do it in CI with a headless browser).
- App shell: routes, Dock with the sliding lens, mini player, search everywhere.
- Owner review of the Glass Lab and the mic test on the iPhone.

### Incident, 9 December

The GitHub account was renamed (NotYousha to theequationexpert) at about 21:26 UTC, which took `notyousha.github.io/mushaf/` (the Play app) offline. The owner renamed it back (now `notyousha`) and the site returned the same build (`e056540`). Lesson: the account name is part of the Play app's URL.

## Done in Phase 0

- `AUDIT.md`: architecture, data, audio hosts and CORS, storage, every screen, existing hifz and tajweed code, glass and motion critique with numbers, verdicts, and eleven places the brief is wrong about today.
- `GLASS_STUDY.md`: frame-by-frame study of the nextayah video, plus the three Tarteel screenshots.
- `RESEARCH.md`: web glass techniques, recognition and tajweed models, data sources, microphone in the TWA.
- `FEATURES.md`: 42 features ranked, plus a backend-later list and a do-not-build list.
- `PLAN.md`: phases 1 to 8 (and an optional native iPhone phase) with definitions of done and risks.
- `DECISIONS.md`, `LICENCES.md`, repo `CLAUDE.md`.
- Branch `rebuild` created locally from `e056540`. Not pushed.

## Not done, and why

- Fresh screenshots and the performance baseline: free memory stayed under 500 MB. First task of Phase 1.
- No model or glass technique has been run on a phone yet.

## Next

Phase 1 (foundations), once you approve the plan and answer the questions below.

## Questions for you (Phase 0, section 5F)

Each has my recommendation first.

1. **Which phone will you test on?** Your screenshots are from an iPhone. Real refraction (Tier A) only renders in Chrome-based browsers, so on an iPhone you would see Tier B. Recommendation: an Android phone with Chrome for the Glass Lab, plus your iPhone for Tier B.
2. **Pushing `rebuild` to GitHub.** The laptop cannot run checks, so CI has to. The repo is public, so the docs become public too (reference frames stay local). Recommendation: yes, push `rebuild` and add it to `check.yml`. It never deploys.
3. **Where previews live.** Options: (a) `notyousha.github.io/mushaf-preview/` with isolated storage, as in November; (b) a separate origin such as Cloudflare Pages, so storage can never collide; (c) local only. Recommendation: (a), with the isolation landing first.
4. **Microphone probe in the real Play app.** Testing the microphone inside the installed TWA means a hidden `#/lab/mic` page on `master`. It asks for the microphone only when you tap a button on that page. Recommendation: allow it in Phase 1, hidden, no link from anywhere.
5. **URL routes.** Hash routes (`#/mushaf/604`) keep the app URL, scope and Play setup unchanged and give deep links. Recommendation: yes.
6. **Name on screen.** Today the app shows "Al-Mau'iza". Recommendation: show "Al Mauiza" with "Al Quran" beneath, and the Arabic calligraphy mark as the main wordmark. Store listing and package unchanged.
7. **Themes.** Today: 8 themes x light, dark and system. The brief asks for restraint. Recommendation: Night (default), Paper (the cream), and one Sepia; anyone on a retired theme moves to the nearest one automatically.
8. **Mushaf typography.** Recommendation: approve a short spike comparing Amiri Quran (today) with the King Fahd Complex QPC V2 per-page fonts (the printed look Tarteel and quran.com use). You decide from side-by-side screenshots.
9. **Haramain by night.** No night data exists. Recommendation: browse by year and surah, show the imam where known and "unknown" otherwise; look for a per-night source as separate research.
10. **Unprovable assets.** The Ad-Duri page images (78 MB, unreachable today) and one bundled MP3 have no recorded source. Recommendation: leave them out of the rebuild until a source is found.
11. **Recognition.** Recommendation: prototype on the device first (Tilawa, audio never leaves the phone). If you have a Tarteel API key or its terms, send them and I will compare both in Phase 5.

## Known issues found (not fixed, by design in Phase 0)

- The whole app re-renders about four times a second during playback.
- `npm run catalog` points at a script that does not exist.
- `check.yml` does not run for `rebuild`.
- No Quran text integrity check exists.
- Player secondary buttons are 35 px, under the 44 px minimum.
