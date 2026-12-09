# Al Mauiza Al Quran: Rebuild Brief for Claude Code

You are working with me (Yousha) on a major rebuild of my Quran app, **Al Mauiza Al Quran**. This file is the source of truth for the whole project. Read all of it before you do anything. Re-read the sections for the current phase at the start of every phase, and again whenever your context has been compacted.

If anything here conflicts with what you find in the code, tell me. The code is the truth about today. This brief is the truth about where we are going.

---

## 1. The outcome I want

Today the app is a Quran listening app. It works, but it looks and feels "coded": flat, template-like, with stiff or laggy animation. I want it to become a complete Quran companion built on four pillars, **Listen, Read, Recite, Memorise**, and I want it to look and feel like something a specialist studio was paid $10,000 or more to design and build.

My priorities, in order:

1. **Nothing that works today gets lost.** The studio recordings and the Haramain Taraweeh archive are what make this app different. They stay at the centre.
2. **Craft.** Real Liquid Glass, real motion design, beautiful Quranic typography. Every screen and every transition should feel deliberate.
3. **Honest features.** Anything involving AI either really works, with measured accuracy, or is clearly labelled as not ready. A wrong correction on someone's Quran recitation is worse than no correction.

Give the design work your full effort. I do not want the first version that looks acceptable. I want you to iterate until it looks like a product people admire.

---

## 2. The app today

This is what I believe is true. Verify all of it in your audit and correct me where I am wrong.

- **Name:** Al Mauiza Al Quran. Arabic wordmark: الموعظة. Some older notes use the spelling "Al-Maw'idha". That spelling is wrong. Never use it in the UI, the code, or the docs. Do not change the Play Store listing name or the package name unless I ask.
- **What it is:** a web app hosted on GitHub Pages at `https://notyousha.github.io/mushaf/`. Static hosting only: no backend, no accounts, no analytics, no ads, no third-party SDKs.
- **How it ships:** on Google Play as a Trusted Web Activity (package `io.github.notyousha.mushaf`) that loads the live site. Asset links are served from the origin root at `https://notyousha.github.io/.well-known/assetlinks.json`. There is a privacy policy page (`privacy.html`). Store listing text lives in `store/LISTING.md` and Android release steps in `store/ANDROID.md`.
- **Privacy position:** the Play listing declares no data collection.
- **Content:** the latest studio recordings from different shaykhs, and archived Taraweeh recordings from the two Haramain. Audio is streamed over the network.
- **Licensing constraint:** the bundled translations come from Tanzil under non-commercial terms, so the app must stay free.
- **Look today:** a warm cream light theme (theme colour `#f6f0e6`) with light and dark support. The app icon and calligraphic artwork are finished and I am happy with them. Keep them.

---

## 3. What must not break

Each of these has a reason. Treat them as constraints on every phase.

1. **The live site is production.** The Play app loads the deployed site directly, so anything pushed to the deployed branch reaches real users immediately. Work on a `rebuild` branch, preview locally, and never push to the deployed branch or change the Pages configuration without my explicit OK.
2. **App identity.** Keep the app URL and scope, the manifest identity, the asset links, and the privacy policy URL working. Breaking any of these breaks the Play app.
3. **Existing content and features.** Every recording a user can reach today must still be reachable. Do not remove, bury, or rename existing content to simplify the redesign. Do not invent recordings, shaykh names, dates, or any metadata. Where metadata is missing, show it as unknown.
4. **Existing user data.** If the app stores anything in the browser today (bookmarks, last position, settings), migrate it. Do not wipe it.
5. **Quran text integrity.** Quranic text comes only from verified sources and must be byte-exact. No model ever generates, completes, corrects, or paraphrases Quranic text, translations, or tafsir. Add an automated check that compares the bundled text against its source.
6. **The privacy promise.** Anything that changes it (microphone audio leaving the device, accounts, analytics, a backend) is my decision, not yours. If we go there, the privacy policy, the Play data safety form, and `store/LISTING.md` all need updating, and you should list exactly what changes.
7. **Licences.** Check the licence of every dataset, font, model, and audio source before using it, and confirm it is compatible with a free app that includes non-commercial Tanzil content. Keep a credits screen in the app and a log in `docs/rebuild/LICENCES.md`.
8. **No fakes.** No placeholder recordings presented as real. No simulated recognition results. No invented statistics. No random "waveforms" that do not reflect the audio. No buttons that do nothing. If something is not finished, hide it or label it clearly as in development.

---

## 4. How we work

**Phases with gates.** This is too big to do in one pass, and trying would give me shallow versions of everything. Work one phase at a time (roadmap in section 19). At the end of each phase, stop, show me the evidence, and wait for my go-ahead.

**State lives on disk.** Your context will fill up and be compacted many times. Keep everything important in `docs/rebuild/`:

- `AUDIT.md`: what exists today
- `GLASS_STUDY.md`: what you learned from my Liquid Glass references
- `RESEARCH.md`: techniques, data sources, and models you evaluated, with links
- `FEATURES.md`: the feature brainstorm, ranked
- `PLAN.md`: the phased plan with a definition of done for each phase
- `DECISIONS.md`: every notable decision and why, including defaults you chose without asking
- `PROGRESS.md`: what is done, what is in progress, what is next, known issues
- `LICENCES.md`: every third-party asset and its licence

Update `PROGRESS.md` before you stop for any reason. Also add a short section to `CLAUDE.md` that points to this brief, lists the constraints from section 3 in a few lines, and records the exact commands to run, test, and preview the app. Keep `CLAUDE.md` short.

**Use subagents and skills.** Use subagents in parallel for the audit and the research so your main context stays clean, and have them report conclusions rather than file dumps. Use any skills, plugins, or MCP tools you have that help, for example a frontend design skill and a browser or Playwright tool for screenshots. If installing something would help, tell me what and why. Before you tell me a phase is finished, have a fresh subagent that has not seen the work review it against the definition of done.

**Evidence, not claims.** For anything visual: run the app, take screenshots at phone sizes (360x800 and 412x915) in both themes, look at them yourself, and critique them against my references before showing me. For anything about performance: show me a measured trace. For anything about recognition accuracy: show me numbers on a test set. Tell me plainly what is still rough.

**Decisions.** For small choices, pick a sensible default, log it in `DECISIONS.md`, and keep going. For choices that are expensive to undo (changing framework or build system, adding a backend, changing URLs, choosing where speech recognition runs), stop and ask me, with the options and your recommendation. Batch your questions instead of asking one at a time.

**Git.** Commit at every working milestone with a clear message. Keep the app runnable at every commit.

**Scope discipline.** Do not rewrite the app in a new framework or add heavy dependencies because it is convenient. If the audit shows a migration is justified, make the case in `PLAN.md` and let me decide.

---

## 5. Phase 0: audit, study, research, brainstorm, plan

This is the only thing to do right now. Do not change any app code in this phase. Writing files under `docs/rebuild/` and updating `CLAUDE.md` is fine.

**A. Audit the app.** Read the whole codebase. Run it locally and use it the way a user would, at phone size. Document in `AUDIT.md`:

- architecture, file structure, build and deploy flow, how the TWA is configured
- where the recordings catalogue and the Quran text come from, and their data shapes
- how audio playback works today, and whether each audio host sends CORS headers (this decides whether real waveform analysis is possible)
- what is stored in the browser today
- every existing feature and screen, with screenshots
- a blunt design critique: exactly why it feels "coded" (spacing, type, colour, motion, feedback, loading states, touch targets)
- a performance baseline on a throttled mid-range profile
- for each part: preserve, improve, rebuild, or new

**B. Study my Liquid Glass references.** I have put sample videos and screenshots of Liquid Glass in my **Downloads** folder. Find them (recent video and image files, likely with "glass" or similar in the name), tell me which files you found, and ask me if you cannot find them. You cannot watch video directly, so extract frames with ffmpeg at a high frame rate around each interaction and study them frame by frame. Write `GLASS_STUDY.md` covering: how the background bends at the edges, where highlights sit and how they move, how elements respond to press and release, how shapes morph and merge, timing and spring behaviour, and how tint adapts to what is behind. Study the behaviour, not just the colours.

**C. Research.** Verify what is possible today rather than relying on memory, because all three of these areas have moved quickly:

- current techniques for Liquid Glass on the web (see section 8)
- Quran data sources (see section 17)
- speech recognition, forced alignment, and tajweed or pronunciation assessment models that could run for this app (see sections 12, 13, 16)

**D. Brainstorm features.** Start from sections 10 to 15, add your own ideas, and rank everything in `FEATURES.md` by value to a user, effort, and dependencies (works on static hosting, needs a model, needs a backend). Look at what the best Quran apps do well and where they fall short. I want ideas that build on what is unique here: the Haramain archive combined with reading, reciting, and memorising.

**E. Plan.** Write `PLAN.md`: phases, the order, what each phase delivers, its definition of done, and the risks.

**F. Questions.** End with a short list of the decisions you need from me.

Then stop and wait for me.

---

## 6. Product shape

Five destinations in a compact floating glass tab bar:

1. **Home**: discovery and listening
2. **Mushaf**: reading
3. **Recite**: follow-along recitation with mistake and tajweed feedback
4. **Hifz**: memorisation and revision studio
5. **Library**: favourites, downloads, playlists, history, bookmarks, notes

The mini player floats above the tab bar. Search is reachable from everywhere.

The pillars must connect, because that is what makes this one product instead of four. From any recording I can open the Mushaf at the ayah being recited. From any ayah I can play it from any reciter who has it, recite it myself, or add it to my hifz. From any hifz mistake I can hear a verified reference recitation of that word.

---

## 7. Design direction

**Feeling:** spiritual calm, precision, restraint. A modern, international-quality product, not a themed one. It should look expensive because of proportion, typography, depth, and movement, not because of effects.

**Colour:**

- Dark theme (primary): very deep charcoal and midnight tones, warm white text, muted grey secondary text, and one restrained champagne or pale gold accent used sparingly.
- Light theme: keep the warmth of the current cream (`#f6f0e6`) so it still feels like the same app, like good paper.
- Semantic colours for recitation feedback (section 12) and tajweed rules, chosen carefully and tested for contrast in both themes.

**Avoid:** bright green and gold gradients, mosque silhouettes, heavy geometric pattern wallpapers, clip-art style illustrations, glows on everything, emoji used as icons, oversized headings, cards inside cards, inconsistent radii and spacing, and anything that looks like a website squeezed into a phone or a generic dashboard.

**Typography:**

- Quran text is the most important visual element in the app. Use proper Mushaf fonts with correct diacritics, ligatures, and mark positioning. It must never look like ordinary Arabic body text.
- Use a separate Arabic font for interface text and a Latin interface font with some character. Do not default to whatever is most common.
- Define a real type scale. Nothing too small to read comfortably on a phone.

**System:** build a design system before building screens. Tokens for colour, type, spacing, radii, elevation, materials, motion curves and durations, and icon sizes. One icon set. Components for navigation, glass controls, player, artwork, shaykh profiles, Mushaf text, ayah actions, tajweed indicators, hifz controls, progress, sheets, search, dialogs, and loading, empty, and error states. Every screen is built from these.

**Accessibility:** contrast that passes, touch targets of at least 44px, never colour alone to carry meaning, adjustable Quran text size, reduced motion and reduced transparency support, correct right-to-left behaviour including page-turn direction.

---

## 8. Liquid Glass, done properly

This is the part I care about most visually, and the part most likely to go wrong.

**What I mean by real.** A blurred, translucent rounded rectangle with a white border is exactly what I am trying to get away from. Real Liquid Glass behaves like a physical lens:

- **Refraction:** content behind the glass bends at the edges, strongest at the rim and almost clear in the centre.
- **Specular highlights:** thin bright highlights along curved edges that shift as the element moves, as content scrolls beneath, and optionally with device tilt.
- **Adaptive tint:** the glass and its icons stay legible over both dark and light content.
- **Depth:** it floats above the content with a soft, believable shadow.
- **Liquid behaviour:** it compresses slightly on press and springs back on release. Shapes morph and merge. The mini player grows into the full player as one continuous surface. The selected-tab indicator is a lens that slides between tabs and magnifies what is under it.

**Where it goes.** Two layers, kept separate:

- The **content layer** is crisp and clean: Mushaf text, lists, artwork. No glass behind paragraphs, ayahs, or every card.
- The **glass layer** is navigation and controls: tab bar, mini player, player controls, microphone button, floating Mushaf toolbar, context menus, sheets, search, hifz controls, the hifz masks, and the recitation highlight lens.

**How to build it on the web.** Research the current state first. What I know:

- CSS blur alone cannot bend light. Real refraction on the web uses an SVG filter with `feDisplacementMap`, applied through `backdrop-filter: url(#filter)`, with the displacement map generated from the shape of the element.
- That path only renders in Chromium browsers. Safari and Firefox ignore SVG filters in `backdrop-filter`. This works in my favour: the Play app is a Trusted Web Activity, so my real users are on Chrome's engine.
- Build it as tiers so everyone gets a good result:
  - **Tier A (Chromium):** true refraction, specular rim, adaptive tint.
  - **Tier B (other browsers, weaker devices):** blur and saturation with a carefully crafted rim highlight and shadow. Same shapes, same motion.
  - **Tier C (reduced transparency, very weak devices):** solid tinted surfaces.
- Consider a WebGL approach only if it measurably looks or performs better.
- Build one small glass material system (tokens plus a reusable primitive) and use it everywhere. No one-off glass per screen.

**Performance budget.** Glass that drops frames is worse than no glass.

- Target a mid-range Android phone in Chrome at a steady 60 fps during scrolling and transitions, higher on high-refresh screens.
- Keep glass surfaces small and few (aim for three or fewer visible at once). Do not stack glass on glass.
- Animate `transform` and `opacity`. Do not animate blur radius or regenerate displacement maps every frame. Cache maps by size.
- Detect the right tier at runtime and step down if frames drop. Add a "Reduce transparency" setting and respect the system preference.
- Prove it with a performance trace under CPU throttling, then I will test on my real phone.

**Glass Lab.** In Phase 1, build a hidden lab page that shows every glass component over different backgrounds (a Mushaf page, artwork, dark, light, scrolling content) with toggles for each tier. I will review this on my phone before you use the material across the app.

---

## 9. Motion

Every interaction should feel smooth, physical, and intentional. Define a motion system, not a pile of individual animations.

- Spring-based and interruptible. A gesture can be reversed halfway and the UI follows the finger (dragging the mini player up to expand it, swiping a sheet down).
- Shared-element transitions between screens (artwork, titles, the player) so content moves instead of being swapped. Use the View Transitions API where it is supported.
- Immediate touch feedback: pressed states appear on pointer down, within a frame.
- Icons morph (play to pause), selection indicators glide, sheets enter with a realistic spring, lists load with restrained transitions instead of spinners where possible.
- Nothing loops forever unless it reflects real state, such as audio playing or the microphone listening.
- Durations and curves are tokens. Full reduced-motion alternatives.
- No layout thrash, no long tasks on the main thread during animation.

---

## 10. Listen

**Home.** It should feel like opening a premium audio app, not a dashboard. Wordmark, a minimal greeting, search, and settings at the top. Then: continue listening (shaykh, surah, recording, source, progress, resume), latest studio recordings (horizontal, consistent artwork ratios), the Haramain archives given real visual weight, and then personal sections that appear only when they have real content: continue reading, today's revision, favourite shaykhs, recently played.

**Haramain archive.** Two destinations: Masjid al-Haram in Makkah, and Al-Masjid an-Nabawi in Madinah. It should feel like browsing a curated historical collection.

- Browse by Ramadan year, then night, then imam. Also by imam, surah, and juz.
- Search, filter, sort. Favourites, downloads, recently played.
- A timeline view across years.
- Compare how different imams recited the same surah or the same night across years.
- Recordings with incomplete metadata are still browsable, grouped plainly as unknown.

**Player.** One of the best-looking parts of the app.

- Mini player: glass, floating above the tab bar. Artwork, shaykh, surah, play or pause, progress.
- Expanded player: the mini player morphs into it. Large artwork, shaykh, surah and current ayah, source, seek bar, previous and next, speed with pitch preserved, sleep timer (by time, end of surah, or end of recording), repeat, queue, favourite, download, share, and "open in Mushaf".
- Background playback with lock-screen and notification controls through the Media Session API. Remember the position of every recording.
- Waveform: use real audio data. Live analysis of cross-origin audio only works when the host sends CORS headers, so check each host. Where it is not possible, precompute peaks or use a refined scrubber instead. Never fake it.
- Offline downloads with a clear view of storage used.

---

## 11. Read (Mushaf)

- A fixed-page Mushaf that matches the printed Madani layout line for line, built from verified layout data and the proper fonts. Do not reflow a fixed page. Offer an Indo-Pak layout only if verified data for it exists.
- Modes: page, continuous scroll, word by word, translation-assisted, follow-along with audio, and a distraction-free focus mode.
- Tap an ayah for a glass context menu: play, repeat, play a range, bookmark, note, translation, tafsir from verified sources only, copy, share as a designed image card, recite from here, add to hifz.
- Jump to surah, juz, or page. Bookmarks can point at a word, ayah, page, or audio timestamp.
- Audio sync: highlight the current ayah and follow it, with auto-scroll that can be turned off. Highlight individual words only where verified word-level timestamps exist for that reciter. Never fabricate timestamps. For archive recordings without timing data, offer sync only if it can be derived reliably.
- Optional tajweed colour layer driven by verified rule annotations.
- Khatmah tracker for reading progress.

---

## 12. Recite: follow-along and mistake detection

The experience I want: I open the Mushaf, tap the microphone, and start reciting. The app follows me word by word in real time, like Tarteel does, and marks what I got wrong.

**What it should detect at word level:** where I am (surah, ayah, word), ideally without me selecting it first; skipped words; wrong or substituted words; extra or repeated words.

**The colour language.** Use this consistently across Recite and Hifz:

| State | Treatment |
| --- | --- |
| Correct | very subtle green, then settles back to normal text |
| Tajweed or pronunciation issue | yellow or amber |
| Wrong or substituted word | red |
| Skipped word | red, visually distinct from a wrong word (for example outlined) |
| Not sure what was heard | neutral grey, never an automatic error |

Add a non-colour cue to each state so it works for colour-blind users.

**The current-word highlight** is a small glass lens that glides from word to word with spring motion, like the highlights in my reference videos. One element moving by transform, not a filter on every word.

**Feedback etiquette.** Do not interrupt the reciter. Marks appear quietly. Tapping a marked word opens a small glass sheet: the expected word, what was heard if that is reliable, the type of mistake, a short explanation, and a button to hear a verified reciter say that word. Offer an optional strict mode that will not advance until the word is corrected. End each session with a clear summary and keep a history of recurring mistakes.

**Engineering direction.** The reference text is always known, so treat this as alignment and verification against a known text, not open dictation. That is what makes real-time tracking on a phone realistic. Use confidence thresholds, and prefer missing a mistake to accusing someone of one they did not make. Start with Hafs 'an 'Asim only, and make the riwayah an explicit setting in the architecture so others can be added later.

Also build **voice search** on the same engine: recite a few words and the app finds the ayah.

---

## 13. Tajweed

I want the app to detect tajweed mistakes: ghunnah, ikhfa, idgham, iqlab, izhar, qalqalah, the types of madd, the noon sakinah and tanween rules, the meem sakinah rules, heavy and light letters, and eventually makharij and sifat. A tajweed mistake is marked yellow, which is different from a wrong word marked red. Never confuse the two.

This is the hardest part of the whole project. Even the leading recitation app does not check tajweed yet. So build it in tiers, and ship each tier only when it is real:

- **Tier 1, tajweed map (no audio AI needed).** From verified rule annotations, every word knows which rules apply to it. This powers the colour-coded Mushaf, a tap-to-learn explanation of each rule, and a verified reference clip of that exact word. This can ship early and is valuable on its own.
- **Tier 2, timing checks.** Using alignment, measure things that are measurable, such as whether a madd or ghunnah was held long enough relative to the reciter's own pace. Only where alignment confidence is high.
- **Tier 3, articulation model.** A phoneme-level and sifat-level model for qalqalah, ikhfa, idgham, iqlab, heavy and light letters, and makharij. Evaluate existing open research models before proposing to train anything.

Rules for all tiers:

- Each rule ships only after it has been measured on a test set that contains real learner mistakes. Report precision per rule. A rule that does not pass stays in learn-only mode (Tier 1).
- Show a specific diagnosis only when the rule applies to that word and confidence is high. Word feedback as guidance ("the ghunnah may have been short"), not a verdict.
- You cannot train a reliable tajweed model inside a coding session without labelled recitation audio and GPU time. If training or fine-tuning is needed, write the plan in `docs/rebuild/TAJWEED_MODEL.md` (data, labels, compute, cost, evaluation) and build the app side against a clean interface so a model can be dropped in later. Do not simulate results in the meantime.
- Say clearly in the app that this supports learning and does not replace a qualified teacher.

---

## 14. Hifz Studio

A dedicated memorisation and revision environment. It should feel like a focused training studio. Most of it should work without the microphone through self-grading (reveal, then mark "knew it", "hesitated", or "missed"), and get better when recitation checking is available.

**Choose what to work on:** surah, juz, page, ayah range, a custom set of surahs or juz, or "everything I have memorised".

**Hiding.** Hide all ayahs, selected ayahs, individual words, a percentage of the text, everything except ayah numbers, everything except the first word or first letters of each ayah, or the endings only.

- The mask is glass. Frosted glass capsules sit over the hidden words and follow the exact line geometry of the Mushaf page, so the layout never shifts.
- Hidden means hidden. The text under the mask must be truly unreadable, not just softly blurred.
- Reveal is fluid: the glass thins and melts away with a short spring, word by word as I recite correctly or when I ask. Press and hold to peek.

**Modes:**

- **Listen and repeat:** an ayah plays a set number of times with pauses for me to repeat, then the range loops.
- **Hide and recite:** recite from memory while the app follows and reveals.
- **Progressive reveal:** next word or phrase on request, with first-letter hints.
- **Middle-ayah challenge (important to me):** I choose a custom surah, juz, or range. The app picks an ayah from the middle, not the beginning, shows or plays its opening words, and I continue from there. Difficulty levels (more or fewer opening words, audio only). Follow-up questions: what comes before it, which surah or page is it on. It favours my weak ayahs and avoids repeats within a session.
- **Complete the ayah** and **continue the recitation.**
- **Before and after:** given an ayah, recite the one before or after.
- **Mutashabihat drills:** similar ayahs side by side with the differences shown, then tested, using verified similar-ayah data.

**During a test with the microphone:** follow the recitation, catch missing, substituted, and repeated words using the colour language from section 12, and let me reveal the text whenever I am stuck.

**After a session:** accuracy, ayahs completed, wrong and skipped words, recurring mistakes, strong ayahs, and ayahs that need revision. Clear, not overwhelming, and the results animate in.

**Smart revision:**

- Spaced repetition per ayah, driven by actual performance, never by time spent. Struggle with an ayah and it comes back sooner. Recite a page cleanly several times and its interval grows.
- Buckets: new, recent, in revision, strong, weak.
- An automatically generated daily revision session, daily and weekly targets, a revision calendar, and a weak-ayah collection.
- A **memory map** of the whole Quran showing strength at a glance, by page and by surah.
- All progress is stored on the device, with export and import to a file since there are no accounts.

---

## 15. More ideas to evaluate

Seeds for your brainstorm. Rank them, improve them, add your own.

- **Qari shadowing:** hear a shaykh recite an ayah, repeat it straight after, compare.
- **Tonight in the Haramain (Ramadan mode):** pick a Taraweeh night, see the pages recited that night, listen to that night across different years, and rehearse the same portion in Hifz.
- **Reciter comparison:** the same ayah from several reciters, one tap apart.
- **Ayah of the day:** verified text, translation, and audio, beautifully presented.
- **Reflection notes** on ayahs and a **recitation journal** of sessions over time.
- **Playlists and queue** mixing studio and archive recordings.
- **Teacher sharing without accounts:** a teacher sends an assignment as a link, and a student exports a session report to send back.
- **Local profiles** for a family sharing one device.
- **Home screen shortcuts** to continue listening and start today's revision.
- **Subtle haptics** on Android for key moments, with a setting to turn them off.
- **Offline packs:** Mushaf data, selected recordings, and recognition models.

Anything that needs accounts or a server (cloud sync, teacher dashboards) goes in a "later, needs backend" list with what it would cost and what it would change in the privacy policy.

---

## 16. AI architecture and the privacy decision

Keep the pieces separate so each can be tested and replaced on its own: verified Quran text and indexing, audio capture, speech recognition, word alignment, pronunciation and tajweed assessment, hifz scoring, and progress storage.

**Where recognition runs is a decision for me, and I need data to make it.** The app is a static site that promises no data collection, so:

- **Option A, on device** (in the browser with WebGPU and a WebAssembly fallback): keeps the privacy promise and costs nothing to run. Risks: model download size, speed on mid-range phones, battery.
- **Option B, a server:** better accuracy and speed. Costs money, needs hosting, and changes the privacy policy and Play declarations.

In the recitation phase, prototype Option A first and give me measurements from a mid-range Android phone: download size, time to first recognised word, speed relative to real time, and accuracy on a test set of real recitations including beginners. Write up Option B alongside it with estimated cost. Then I will decide.

**Microphone rules:** ask for permission only when I tap to recite, show clearly whenever the microphone is live, stop instantly on tap, and do not keep recordings unless I choose to save one. Verify how microphone permission behaves inside the Trusted Web Activity and whether the Android side needs any change.

---

## 17. Data sources to evaluate

Verify that each still exists, what it contains, and its licence. Look for newer and better options too.

- **QUL, the Quranic Universal Library** (`https://qul.tarteel.ai`): Mushaf page layouts, Quran scripts and fonts including tajweed-annotated scripts, recitations with word-by-word timestamps, mutashabihat lists, translations, and morphology data.
- **Tanzil:** already used for translations. Non-commercial terms.
- **Speech recognition candidate:** `tarteel-ai/whisper-base-ar-quran` on Hugging Face (Apache-2.0, a fine-tune of Whisper base, roughly 290 MB before quantisation) and its tiny variant. Whisper is not a streaming model, so evaluate alignment-friendly alternatives as well.
- **Tajweed and pronunciation research:** "Automatic Pronunciation Error Detection and Correction of the Holy Quran's Learners Using Deep Learning" (arXiv 2509.00094), which models phonemes and articulation attributes with a Quran-specific phonetic script. Also the Qur'anic Mispronunciation Benchmark, QuranMB.v1 (arXiv 2506.07722). Check what each has released and under what licence.

---

## 18. Screens

Every one of these must belong to the same system. Do not design the home screen and assume the rest will follow.

Home, latest recordings, shaykh discovery, shaykh profile, Haramain selection, Makkah archive, Madinah archive, Ramadan year and night, recording details, expanded player, queue, search, search results, Mushaf, surah list, juz list, reading settings, translation view, ayah context menu, Recite studio, live feedback, tajweed explanation sheet, recitation results, Hifz home, range selection, hidden-verses mode, middle-ayah test, mutashabihat test, session results, revision planner, memory map and analytics, bookmarks, notes, downloads, favourites, settings, credits, and every loading, empty, error, and offline state.

---

## 19. Roadmap

Refine this in `PLAN.md`. One phase at a time, each ending with evidence and my approval.

| Phase | Delivers | Done when |
| --- | --- | --- |
| 0 | Audit, glass study, research, feature ranking, plan | I have approved the plan and answered your questions |
| 1 | Design system, glass material, motion system, navigation shell, Glass Lab | I have reviewed the Glass Lab on my phone and it holds 60 fps |
| 2 | Home, Haramain archive, recording details, player, queue, search | Every existing recording is reachable and playable, and background playback works |
| 3 | Mushaf reader, reading modes, audio sync, bookmarks, notes | Pages match the printed layout, the text integrity check passes |
| 4 | Hifz Studio without the microphone: hiding, all test modes with self-grading, spaced repetition, memory map | A full revision session works offline end to end |
| 5 | Recitation engine: follow-along, word-level mistakes, voice search | Measured accuracy on a real test set, and I have chosen where it runs |
| 6 | Tajweed tiers 1 to 3, as far as validation allows | Each shipped rule has measured precision, and unvalidated rules are learn-only |
| 7 | Hifz with the microphone, analytics, the extra features I pick from the brainstorm | Chosen features complete and consistent |
| 8 | Polish, performance, accessibility, offline, store listing and privacy updates | The quality bar in section 20 is met on a real mid-range phone |

Features that are not ready stay hidden behind a clearly labelled toggle until they are.

---

## 20. Quality bar

Before you tell me any phase is finished, check it against these, and tell me which ones it does not yet meet:

- Does it feel like a professionally commissioned product, on a real phone, in both themes?
- Does the glass bend light and respond like a material, or is it a CSS blur?
- Is every animation smooth, interruptible, and there for a reason?
- Is the Quranic text accurate and beautiful?
- Is the Haramain archive still at the heart of the product?
- Can I move between listening, reading, reciting, and memorising without friction?
- Is every AI feature honest about what it can and cannot do?
- Does every visible control do something?
- Is it fast on a mid-range Android phone?
- Would someone who has never seen the old version believe a studio built this?

---

## 21. Start here

Do Phase 0 now, exactly as described in section 5. Do not change app code yet. When you are done, give me a short summary, the paths of the documents you wrote, what you found in my Downloads references, and your questions.
