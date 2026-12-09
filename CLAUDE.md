# Al Mauiza Al Quran (repo `mushaf`)

A static React + Vite web app on GitHub Pages (`notyousha.github.io/mushaf/`), shipped on Google Play as a Trusted Web Activity (package `com.almauiza.quran`). A full rebuild is under way on branch `rebuild`.

**Read `docs/rebuild/BRIEF.md` first; it is the source of truth.** State lives in `docs/rebuild/`: `PROGRESS.md` (where we are), `PLAN.md`, `DECISIONS.md`, `AUDIT.md`, `GLASS_STUDY.md`, `RESEARCH.md`, `FEATURES.md`, `LICENCES.md`. Update `PROGRESS.md` before stopping.

## Constraints (details in BRIEF.md section 3)

- Pushing to `master` deploys to every Play user. Never push `master` or change Pages settings without the owner's OK.
- Keep `start_url`, `scope` (`/mushaf/`), manifest id, asset links and `privacy.html` working.
- Never drop or rename stored user data; reciter ids are storage keys. Migrate IndexedDB `mushaf` by bumping its version.
- Quran text only from pinned verified sources, byte-exact; no model ever writes Quranic text.
- No fakes: no placeholder recordings, simulated results, random waveforms or dead buttons.
- Privacy changes (mic audio off device, accounts, analytics, new backend) are the owner's decision.
- Check every licence first; log it in `docs/rebuild/LICENCES.md`. Tanzil content means the app stays free.
- Phases end with evidence and the owner's go-ahead.

## Commands

The laptop has about 6 GB of RAM. Do not run `tsc`, the full test suite or `npm run build` locally; CI does (`.github/workflows/check.yml`). No Chrome or Playwright under 1.5 GB free.

- Dev server: `npm run dev -- --port 5177` (base `/mushaf/`; the audio Worker's CORS allows only port 5177 locally)
- One test file: `npx vitest run tests/<file>.test.ts --pool=forks --poolOptions.forks.singleFork`
- Preview build: in CI, not locally (`build` runs `tsc -b`). The equivalent command is `MSYS_NO_PATHCONV=1 BASE_PATH=/mushaf-preview/ npm run build`; its `dist` goes to the `gh-pages` branch of the separate `NotYousha/mushaf-preview` repo. Preview publishing is pending the owner's decision (`docs/rebuild/PROGRESS.md`, question 3).
- Editing the inline boot script in `index.html` changes its CSP hash; `tests/themeboot.test.ts` checks it. Keep `index.html` LF-only (`.gitattributes`).
