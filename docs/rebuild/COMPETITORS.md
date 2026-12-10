# Quran apps teardown for Al Mauiza Al Quran

9 December 2026. Public sources only: store listings, help centres, blogs, feature-request boards, open-source repos and model cards. No binaries were opened, no logins or paywalls crossed, no browser launched. Store "What's New" dates shown without a year are 2026 unless marked.

Evidence labels: **listing** (developer marketing copy, unverified), **help** (official support article), **board** (public feature-request board with vote counts), **repo** (open-source code or model card, self-reported numbers), **review** (store review). I could not watch YouTube demos (no browser), so nothing here rests on a video. Reddit refuses automated fetches, so Reddit is absent; store reviews and Tarteel's public board stand in for it.

Context checked first: our repo already runs Tilawa v3 lite in a Web Worker (`src/recite/worker.ts`) and `docs/rebuild/FEATURES.md` already ranks a feature list. This report tries not to repeat that file. Where a competitor confirms or contradicts something in it, I say so.

---

## Part 1. App by app

### Tarteel (Tarteel Inc.): the market leader for voice

- **What it is.** The best-known AI recitation app. 4.7 from 11K US ratings; "15+ million users" (listing).
- **Price.** Free tier, then Premium. US listing shows $19.99/month and $239.99/year (older $12.99 and $99 tiers still listed). Eurozone €22.99/€249.99. A free-access route exists for people who cannot afford it (help: "I can't afford the Premium Subscription").
- **Free vs paid.** Free: recitation follow-along, listening, voice search. Premium: live memorisation mistake detection, peeking and hidden verses, goals and analytics, mistake history (listing).
- **How voice following works.** Server-side. Their help centre says Testing Mode "is recognized live on our servers" and does not work offline; a dropped connection pauses the test (help). The speech model is "primarily based off of Nvidia's NeMo CitriNet", modified (help, Developers). NVIDIA's case study quotes the CEO on a 4% WER after fine-tuning Riva on A100/V100 GPUs. The 2022 mistake-detection post claims "realtime" recognition with "<200ms latency" (blog, 4 Jan 2022). In 2020 they "moved our speech algorithms to the cloud, enabling near real-time accuracy" (blog, 27 Mar 2020). The slowness article blames weak connections, says "some internet providers and VPNs may also block ports that use our service" (which points to a persistent streaming connection rather than file uploads) and admits very fast recitation can outrun the model (help).
- **How fast it feels.** Mixed. Store reviews: "whenever I try to recite it just freezes" (Minyminayay, 13 Sep); app jumping to Surat Luqman while reciting Yunus (Tlili1, 9 Sep); "it does not detect certain words, even when you're reciting it correctly" (twofain, 16 Oct). Third-party review summaries mention a "very annoying delay" with the text falling behind, and a developer reply apologising for "the delay with recitation tracking". Others praise it for following the imam in Taraweeh.
- **Hifz tools.**
  - Hide verses: one tap blanks every verse but keeps ayah markers in place, so page geometry survives; correct recitation fills the page back in (help).
  - Mistake colours: during a session a mistake shows as red text. On the page afterwards, a **mistake heatmap** shades words red, orange, yellow, green by how often you miss them, using your last 12 sessions with recency weighting; a word fades one step per correct session and then clears. Tapping a word opens its history: total recitations, correct/missed counts, a confidence level, and "how many more correct recitations are needed to remove the highlight" (help).
  - "Don't progress until mistake is fixed" toggle (help).
  - Testing Mode (Aug 2026): you get the opening words and continue; default 2 lines, Premium 2 to 15; single arrow reveals the next word, double arrow the rest of the ayah, double-tap reveals a word, and **every reveal counts as a mistake**; the eye icon hides surah name and verse number until you recite past them; card turns green or red with a sound at the end; 30 s silence auto-pauses (help). Spot Testing on iPad (5.83.6).
  - Spaced repetition and spot testing: in beta since 17 Aug 2026 (board, 4.5k votes).
- **Reading UI.** Madani and IndoPak scripts ("Adaptive Mushaf"), translation on the page in Adaptive Mode. Users ask for landscape two-page mode, pinch zoom, and IndoPak 15/16-line.
- **Audio.** "New reciter download experience" (5.83.6, Dec). Reciter list is generic; nothing historical.
- **Design.** Functional, Material-ish, busy dashboard with goals, badges, leaderboards.
- **What users want most (their public board, top by votes).** Tajweed mistake detection 5.4k (in progress); spaced repetition and spot testing 4.5k (in progress); **offline recitation 4.0k** (under review); Warsh 3.3k; landscape/dual page 3.3k; **reduce the price 3.1k**; lifetime payment 2.5k; web/desktop version 1.2k; multiple riwayat 1.2k; **pause briefly before error detection 950**. Separately: **"Imam mode", correct me in the reciter's voice instead of a beep**, 498 votes, many merged duplicates through Nov 2026, no staff reply. "Brief green highlight after correcting a mistake" 279 votes: they shipped a squiggly underline instead and commenters say it is "hard to see" and corrected words "often stay red".

### Next Ayah (Khalis Chalabi, id6758942011)

- Reading, revision and memorisation; tajweed colours; random ayah for revision where you name it before seeing what follows.
- Premium $3.99/month or $24.99/year adds "vocal analysis": you recite the next verse and get missing/added/mispronounced word feedback with a precision score (1.6, 28 Oct). No statement on device vs server.
- One rating. Small, new, similar idea to our Challenge.

### Nextayah: Recite Beautifully (MKTAB LTD, id6714477289): the design benchmark

- Pro $3.99/month, $34.99/year. 4.8 from 20 ratings.
- Record an ayah, get word-level feedback, compare "accuracy, rhythm, and melody" with a reference reciter; maqam visualiser (Pro); word-by-word meanings with word audio; listening games; recite together with friends (online, turn-taking); leaderboards; goals with friend sharing.
- Changelog arc worth reading: "Adaptive recitation glow, dynamic recording (VAD)" (Dec 2025); "Apple Neural Engine + Larger AI Model" (1.1.7, Feb), which implies on-device inference; rebuilt for iOS 26 with Liquid Glass (2.0.0, 15 Jul); "live word-by-word Mushaf following, live tajweed, Madd and Ghunna coaching" (2.7.0, 10 Oct); iPhone Duo, "faster app" (2.7.5, 12 Nov).
- Reviews: "Feels like a real mushaf!" (28 Nov); recognition "sometimes fails and highlighting jumps to other words", asks for "smoother and more accurate" highlighting (26 Nov); heavy battery use (24 Nov, developer promises a fix).
- Lesson: on-device on the Neural Engine is fast, but a jumpy highlight and battery drain are what users notice.

### Recite Quran - اتلو القران (Abdeljawad Almiladi, id6806614841): closest to our privacy stance

- **Completely free**: "no adverts, no subscriptions, no in-app purchases"; privacy label "Data Not Collected".
- On-device and offline: "Your voice never leaves your device."
- Real-time word tracking: green correct, red skipped or misread; **yellow for madd/ghunnah/shaddah timing off, showing expected vs recited duration in milliseconds**; voice ayah search; hide mode where words appear only when recited correctly; auto-scroll at recitation pace.
- 1.1.2 (17 Oct): Husary audio with word highlighting and single-word listening.
- 1.3.1 (5 Nov): **Recitation circles ("Maglis") for up to 4 people, synchronised Mushaf pages, word-by-word tracking, voice call by 5-digit room code, no accounts, peer-to-peer.**
- One rating. The colour scheme and mechanics match the open-source `recite_quran` Flutter package and the QuranLab TajweedFormer stack (see Part 3); I could not confirm that this app uses them.

### Khushu: Recitation Tracker (Aaqib Mohammed Habib)

- Free, no IAPs, "All audio processing happens on-device", Data Not Collected.
- Purpose: follow along during prayer to keep focus.
- Changelog: "the highlighted word now stays precisely in view, even on long verses like Ayat al-Kursi"; "Faster launch with background model loading"; FlashList for smooth scrolling; lazy-load nearby surahs; saved scroll position; "Flow mode".
- One rating. Two lessons: preload the model before the user taps the mic, and never let the live word leave the viewport.

### Ayah: Quran Scroll (Mutahr Enterprises, id6827782255)

- Free core; Ayah Plus $4.99/month, $29.99/year for recitation coaching, personalised review, offline audio.
- Vertical swipe feed of ayahs with Arabic, translation and audio; switch to a page view; word-by-word with highlight (1.0.2, 1 Dec); learning journeys and quizzes; reading plans and streaks; friends, reading groups, shared goals; prayer times with Live Activities; **"Daily Focus" that uses Screen Time to pause chosen apps until the daily goal is done**.
- 5.0 from 10 ratings: "30 day reading plan is my favorite".
- A web PWA cannot use Screen Time, so Daily Focus is out of reach for us.

### Quran by Quran.com (Quran Foundation)

- Free, no ads, 4.9 from 16K ratings. iOS engine is open source (QuranEngine, Apache-2.0; data usually CC BY-NC-ND).
- Several Madani editions, experimental IndoPak 15-line, tajweed mushaf; reciters with speed 0.25x to 2x, repeat counts, configurable pauses; word and verse highlights; offline downloads; Quran ID sync (3.1.x, Dec).
- Reviews: a hafiz praises it as "distraction-free" and values the old Madina layout for revision; complaint that an update changed the Arabic to "a standard, bold tight print", with a request for a font choice.
- Web (2026): Study Mode with word-by-word tools, tap any Arabic word for actions, Reading History calendar, up to 3 named reading bookmarks, streak and goal reminders, Quran in a Year. No memorisation features and no voice following in the app; voice search exists only on QuranReflect (Jun 2026).

### Quranly (Quranly Ltd)

- $4.99/month, $29.99/year, lifetime $79.99/$199.99, 3-day trial; "I can't afford it" free route; 4.7 from 1.7K.
- Habit app: tracks verses, pages, time and a **hasanat counter**; "pause streak"; a "break the egg" timer that turns sessions into mini-games; buddy invite; leaderboard.
- Reviews: hasanat counter is "motivating me to read more than ever"; but also "I want to recite Quran to get rewards from Allah, not maintain a streak" (Jan 2025, unsubscribed). The design teardown on ScreensDesign criticises its 20-step onboarding with permission prompts before any value.
- Supports our decision to skip streak flames and leaderboards; if we track consistency at all, it needs a pause and no guilt.

### Muslim Pro (Bitsmedia)

- All-in-one prayer app; Quran is one tab. Premium $12.99/month or $34.99/year; 4.7 from 602K.
- Mentions "dedicated tools for memorization", no AI recitation.
- Reviews: "there are so many ads I barely can use the app anymore" (2025, 1 star); reports of inappropriate ads in an Islamic app. Free and ad-free is a real differentiator against it.

### Ayah - Quran App (Abdullah Bajaber, id706037876)

- Free; "Ayah Membership" $1.99/$12.99; 4.8 from about 111K ratings.
- Book-like page flipping on the Madinah Mushaf; tap a verse to open the player; verse highlight; strong range-repeat that reviewers single out; khatmah tracking; coloured bookmarks; thematic highlighting; several tafsirs; irab and sarf content (24.1).
- 2026.1 (Nov 2025): Liquid Glass on iOS 26, iPhone Duo, reciter download management.
- Reviews: clean and simple, no forced membership; asks for more riwayat and an Apple Watch version for use in prayer.

### Quran Pro (Quanticapps)

- Contains ads; $9.99/month, $49.99/year, $99.99 lifetime. 4.8 from about 110K.
- Reciter-centred: playlists, CarPlay, AirPlay, background audio, widgets; page curl added (6.0.5).
- Reviews: reciter "see all" broken and a payment prompt after shuffle (Aug 2025); "accidentally tapping next cancels ayah repeat", asks for a repeat-count menu.

### iQuran (Beehive Innovations; Guided Ways historically)

- Free with Pro upgrade (RM22.90 in Malaysia; earlier a $5 one-off). Advanced audio repeat: one verse N times, end of surah, range loop. Word-by-word English. Nothing on voice.

### Ayat: Al Quran (King Saud University)

- Free, 14.7 MB, 4.4 from 2.3K. Scanned printed Mushaf in three editions: Madina, coloured tajweed, **Warsh**; Warsh reciters; five Arabic tafsirs; verse repeat with a chosen interval; highlights the verse being recited; a memorisation test since 2015. Last real update Oct 2024.
- Reviews: playback stops on screen lock; settings reset on restart. Old but trusted, and one of very few with Warsh.

### Al Quran (Tafsir & by Word) (Greentech Apps Foundation)

- Free, ad-free, donations only; 4.8 from about 19K.
- Word-by-word in 15+ languages with roots and morphology; 8 Arabic tafsirs; 80+ reciters with repeat and group playback; mushaf mode; planner, daily goals, streaks, badges; tajweed colours; offline; sign-in sync.
- Reviews: random logouts that reset streaks (a warning about sync-based streaks); tafsir grouped across several ayahs.

### Itqaan - Quran AI (Abubakar Jamilu, id6759169237): the "Itqan" in the brief

- Weekly $4.99, monthly $9.99, yearly $59.99 to $69.99; free with daily AI limits.
- Word-by-word AI feedback including tashkeel and tajweed claims; **named hifz methods: 3x3, 6446, 20 repetitions, Talqeen, custom, with repetitions counted**; **competition simulation: a judge recites, you continue from memory, scored by competition rules**; tajweed lessons; khatm plans and streaks.
- Review: "اخطاء كبيرة جدا ندمت على الاشتراك" ("very big mistakes, regret subscribing"), the AI marked deliberate errors correct. No statement on device vs server; privacy label lists audio collected.

### Quran Companion (Quran Academy)

- Not updated since 2018. Swipe-to-reveal ayahs, group challenges, recording your own recitation, "Hasanah calculator". Reviews: study plan kept resetting. Dead, but swipe-to-reveal is a nice gesture.

### Wahy: Holy Quran (Tafsir Center / Abdulrahman Al Shehri)

- Free; 64+ reciters; word-by-word recitation; offline downloads of recitations and tafsir. Thin public information; sources disagree on update dates.

### "Mushaf" apps

- I found no app called "Mushaf" by Ahmad Gamal. The nearest matches are Quran.com's app (above) and several small tajweed-mushaf apps (Mushaf Tajweed, Mushaf Raqsh, Quran by Mushafly). None adds anything notable.

### Other notable apps found along the way

- **Hifz AI: Tarteel Quran** (Muhammad Awais, not Tarteel Inc.): claims offline on-device correction, red/green words, **repeat until correct**, **silence detection with adaptive pauses between ayat**, 0.5x to 2x; $7.99/month, $44.99/year, lifetime. 4.7 from 80. Privacy label lists tracking identifiers despite the on-device voice claim.
- **Echo Quran**: record, transcribe, score; feedback on tone and delivery; $2.99/month. No device/server statement.
- **Retain Quran**: free, ad-free spaced-repetition flashcards; added an ASR model (Oct) and a "chain" feature. Review asks for review frequency control.
- **HeifzLoop**, **Al Mueen Ala Al Hifz** (FSRS scheduling of weak words), **Mashhuda**, **Tasmi**: SRS hifz apps with Again/Hard/Good/Easy style grading.
- **Kitabun** (Android): free, real-time missed/added/mispronounced word detection (search snippet only; Play page did not load).
- **Haramain Recordings** (Luqman Yahya, Haramain.info): live Haramain audio, daily salah recordings, **Taraweeh archive "over 20+ years"** with imam names, khutbah archive with translations, 13/15-line Qur'an downloads. Last update Oct 2024, crash reports. No mushaf sync, no hifz.
- **Haramain** (Ahmed El-Helw): tiny unofficial client for the same site; daily prayers by shaykh, favourites, CarPlay (Mar 2025).

---

## Part 2. Synthesis

### (1) Top 15 feature ideas, ranked for a reciter or memoriser in a free, private, on-device app

Items already in `FEATURES.md` are marked **(have)**; the competitor evidence is what changes.

| # | Idea | Who does it | How we would do it |
| --- | --- | --- | --- |
| 1 | **Offline, private live following**, sold as the headline | Recite Quran, Khushu, Nextayah (ANE); Tarteel cannot (offline is 4.0k votes on its board) **(have, #13)** | Tilawa in our worker; say "works with no internet, audio never leaves your phone" on the Recite screen, because that is the top unmet Tarteel request. |
| 2 | **Correct me in the reciter's voice ("Imam mode")** | Nobody ships it; 498 votes plus many merged duplicates on Tarteel's board, no staff reply | On a confirmed mistake, play the expected word or ayah from a timed reciter (Burhaji word clips or ayah segments), then resume listening. Setting: wait N seconds of silence first. |
| 3 | **Mistake heatmap that fades** with a per-word history card | Tarteel (12-session window, red to green fade, "N more correct to clear") | Store per-word outcomes in IndexedDB; colour words on the page by weighted recent misses; tap shows counts and how many clean recitations remain. Fits our per-ayah SRS (#10). |
| 4 | **Test from a cue with graded peeks** | Tarteel Testing Mode, Next Ayah, Itqaan competition mode **(have, #9)** | Add Tarteel's details: next-word and rest-of-ayah reveals that each count as a miss, hide surah name and ayah number until passed, green/red card at the end. |
| 5 | **Competition simulation**: a reciter reads a cue, you continue | Itqaan | Play the cue from a studio reciter (or a Haramain imam for flavour), then hand the mic to the user with following on. No other app uses a Haramain voice as the examiner. |
| 6 | **Hide and recite with page geometry kept** | Tarteel, Recite Quran, `recite_quran` package **(have, #14)** | Glass masks melt per word as Tilawa locks; keep ayah markers visible by default, with a setting to hide them (Tarteel has that toggle). |
| 7 | **Spaced repetition with an error tolerance** | Tarteel beta (4.5k votes), Retain, HeifzLoop, Al Mueen (FSRS) **(have, #10)** | Use measured mistakes, not only self-grades, as the SRS signal once the mic is in; let users set "page passes at ≤ N mistakes" (merged Tarteel request). |
| 8 | **Named hifz methods** (3x3, 6446, 20 reps, Talqeen) | Itqaan | Presets over our existing repeat/Talqeen engine; a counter ring shows reps done. Cheap, and memorisers search for these names. |
| 9 | **Repeat until correct** | Hifz AI, Tarteel's "don't progress until fixed" | With the mic on, loop the ayah audio or hold the mask until the ayah is recited clean, with an escape after 3 tries. |
| 10 | **Recite in a circle, peer to peer, no accounts** | Recite Quran (Maglis, 4 people, room code), Nextayah (online, accounts) | WebRTC with a tiny signalling step; each phone runs its own recognition and shares only word positions. Needs a signalling server, so it is a privacy and backend decision for the owner. |
| 11 | **Follow the imam in prayer / Taraweeh** | Tarteel (marketed for Taraweeh and for deaf users), Khushu | Free-recitation mode that locks onto whoever is reciting nearby and keeps the page turning, large text, screen kept awake. Same engine. |
| 12 | **Tajweed timing in milliseconds** (madd, ghunnah, shaddah) | Recite Quran, Nextayah (Madd and Ghunna coaching) **(have, #24)** | Show expected vs held duration against the user's own pace, only for rules that pass our precision bar. |
| 13 | **Voice search** | Tarteel (free), Recite Quran, Itqaan **(have, #15)** | Same engine; show a short list when the phrase is repeated in the Quran. |
| 14 | **Landscape two-page mushaf and pinch zoom** | Tarteel's 3.3k-vote request; Ayat KSU has double-tap zoom | Two 15-line pages side by side above a width breakpoint; pinch to scale the page. Good for tablets and for hifz students who learn by page position. |
| 15 | **Range repeat that tapping "next" cannot break** | Ayah (praised for it), Quran Pro (complaint), Quran.com (remembered repeat counts) **(have, #19)** | Keep the loop sticky until explicitly cleared; show a visible repeat chip on the player. |

Considered and left out: hasanat counters (a theological claim plus reviewer pushback), leaderboards and XP (Quranly and Nextayah reviews show mixed feelings; our brief already rejects them), Screen Time "Daily Focus" (not possible in a PWA), AI "melody" or maqam scoring (unproven and off-brand for a memoriser).

### (2) Design patterns worth borrowing

**Word highlight motion**
- Keep the live word in view at all times; Khushu shipped a fix for exactly this on long ayat. Scroll or turn the page from the alignment event, not a timer; `recite_quran` turns the page when the last word on it is matched.
- Animate one moving element (our glass bead) between word boxes rather than recolouring words in a flash. Nextayah's "adaptive recitation glow" points the same way. Users complain when highlights "jump to other words" (Nextayah review), so a single smoothly moving bead also makes a re-anchor visible and calm rather than a jump.
- Honour withdrawals: Tilawa emits `withdrawn` words that "must be shown dark again". Fade them back; never snap.

**Mistake display**
- Three colours is the shared language: green correct, yellow/amber tajweed or timing slip, red missed or wrong (Recite Quran, `recite_quran`, Tarteel). Tap a word for what you said against what was expected (Tarteel) and, for timing, expected vs actual ms (Recite Quran).
- After a correction, show it clearly. Tarteel's squiggly underline is disliked: "hard to see", corrected words "often stay red". Better: the word turns green briefly, and the session report still records the first miss (a commenter asked for exactly that).
- Don't flash red mid-word. See part (3).

**Progress and streaks**
- If we show consistency, use a calendar of days read (Quran.com's Reading History) with manual add, not a flame. Quranly's "pause streak" and the review "I want to recite Quran to get rewards from Allah, not maintain a streak" mark the line. Greentech's streaks reset on random logouts; ours live on the device and in export files, so that failure cannot happen.
- Per-word mastery (Tarteel heatmap) is the progress view memorisers actually use; it beats a points total.

**Page turning**
- Book-like page flip on the printed layout is what users praise (Ayah, Quran Pro's new page curl, Nextayah "feels like a real mushaf"). Keep the flip short and interruptible; during recitation, turn on the alignment event.
- Landscape two-page spread (Tarteel request, 3.3k).

**Reciter cards**
- Recitation style shown in the reciter list (Quran.com, Aug 2026), download state on the card (Tarteel 5.83.6, Ayah 2026.1), preview before choosing (Itqaan 1.0.8). For the archive, imam names per year are what Haramain Recordings leads with; we should show faces and years, and only claims we can prove.

### (3) How the fastest voice-following apps make highlighting feel instant

Short answer: they do not make the model faster so much as **separate the quick, positive signal from the slow, negative one**, and shrink everything between the microphone and the screen. Evidence by technique:

1. **Highlight progress as soon as the word is likely; judge mistakes late.**
   - `recite_quran` (open-source Flutter package on the same QuranLab/Zipformer family): "Early Matching commits a word once its root consonants match, without waiting for trailing vowels or pauses."
   - Tilawa (our engine): `position` events move the highlight continuously; mistakes go `suspected → confirmed` and the source says `suspected` "is not for display". Default `confirm` is **2.5 s after the next word starts**, `minConfidence` 0.6, self-corrections not counted.
   - Users ask for this on Tarteel: "Pause Briefly Before Error Detection" has 950 votes; the Imam-mode request suggests "2 seconds of silence" before a hint.
   - So: green follows within a frame of the event; red waits. That asymmetry is what reads as "instant and fair".

2. **Constrain the search to where the reciter should be.** Tilawa reports `expected` in memorisation sessions and a `locked` state; lock p90 is 0.145 s (full) and 0.215 s (lite) on its exam set (repo, self-reported). Once the passage is known, recognition becomes alignment against a few candidate next words, so a partial phoneme match is enough to move on. Free recitation has to wait for a distinguishing word on repeated ayahs. In UI terms: when the user opens a surah and taps Recite, declare the passage; keep free recitation for voice search and "follow the imam".

3. **Small streaming chunks with cached encoder state.** Tilawa's streaming window is 45 feature frames advancing 32 (about 320 ms per step at 10 ms frames), with the encoder state carried across windows, and CTC outputs every 40 ms (our spike doc, from the model manifest). By contrast the community FastConformer streaming model emits about every 1 s with about 1 s look-ahead, and its card says very short recitations can go unrecognised; that is roughly two seconds behind the voice before any UI work. Word-start timing of 68 to 70 ms median (Tilawa) is a timestamp accuracy figure, not end-to-end latency; the only phone measurement published is old v1 lite on a 4 GB Android in Chrome with one WASM thread: highlight p95 568 ms.

4. **Device beats server on consistency, not necessarily on raw speed.** Tarteel runs CitriNet on NVIDIA GPUs and claimed "<200ms" in 2022, yet its own help pages blame ISPs, VPNs and blocked ports for slow feedback, pause tests on dropped connections, and admit fast recitation can outrun the AI; reviews report freezes and lag. The on-device apps (Recite Quran, Khushu, Nextayah on the Neural Engine) remove the network round trip and its variance. The cost shows up elsewhere: Nextayah battery complaints, and Tilawa v1's 98 s cold load on a 4 GB Android, which its author called "a product blocker".

5. **Warm start and keep it warm.** Khushu ships "background model loading"; Tilawa 2.3.0 says engine start is about 9 times faster. For us: start loading the model when the Mushaf opens (or when Recite comes into view), keep the worker alive between ayat, and show progress only on the first ever load.

6. **Raw audio, small buffers, alignment off the UI thread.** Tilawa turns off `echoCancellation`, `noiseSuppression` and `autoGainControl` because "they distort recitation more than they help". `recite_quran` captures raw 16 kHz PCM, runs alignment in a background isolate and keeps auto-scroll at 60 fps. Our worker plus an AudioWorklet is the same shape; post only small position deltas to the main thread and animate with transforms.

7. **What I found no evidence for.** No public source shows any app highlighting the next word **before** it is spoken. The honest version that fits our no-fakes rule is a faint "expected next" cue (an outline or the bead's resting target), visibly different from the "recited" state, and only inside a declared passage.

### (4) Gaps none of them fill that we could own

1. **Haramain Taraweeh by year joined to a mushaf you can memorise from.** Haramain Recordings has 20+ years of Taraweeh audio and imam names, but no mushaf sync, no hifz, and its last update was Oct 2024 with crash reports. Nobody lets you hear a surah as recited in Makkah across many Ramadans and then open it to memorise. This confirms `FEATURES.md` #4 and #5 (Time Machine).
2. **Imam as examiner.** Use a Haramain imam's recitation as the cue in tests and competition simulation. Itqaan has a judge, Tarteel has text cues; nobody uses the voices people actually pray behind.
3. **Free, offline and private all at once, with memorisation depth.** Recite Quran and Khushu are free and on-device but thin; Tarteel is deep but online and $240/year with 3.1k votes asking it to cut the price. Nobody combines all three.
4. **Correction in a recited voice.** The most-duplicated unbuilt request on Tarteel's board.
5. **Taraweeh rehearsal.** Rehearse tonight's portion with the mic, then listen to how the imams recited it in past years. Tarteel markets following in Taraweeh; no one prepares you for it.
6. **Web and desktop.** Tarteel's web/desktop request has 1.2k votes; every recitation-following app is native-only. A PWA with Tilawa runs in any modern browser, so a laptop at a hifz class works too.
7. **Mistake-aware revision without an account.** Tarteel's heatmap needs its servers and a login; Greentech streaks vanish on logout. Ours can sit on the device with file export as the backup (`FEATURES.md` #12).
8. **Riwayat beyond Hafs** remain a gap (Warsh 3.3k votes on Tarteel; Ayat KSU is nearly alone). Tilawa is Hafs only, so this is a reading and listening gap we could fill before a recitation one.

---

## What I did not check

- No demo videos watched, so felt latency comes from reviews and vendor claims, not my own timing.
- Reddit was not reachable; Google Play pages for Tarteel and Kitabun did not load; Greentech's listing loaded on the second try only.
- No app was installed or run. Every feature above is what the developer or users say, not what I observed.
- Nobody publishes end-to-end mic-to-highlight latency on a phone, including Tarteel. The 68 ms, 0.145 s and 568 ms figures are each different measures and are self-reported.

## Sources

Tarteel
- https://apps.apple.com/us/app/tarteel-%D8%AA%D8%B1%D8%AA%D9%8A%D9%84-ai-quran/id1391009396
- https://apps.apple.com/us/app/tarteel-ai-quran-memorization/id1391009396?see-all=reviews&platform=iphone
- https://support.tarteel.ai/en/
- https://support.tarteel.ai/en/articles/16565147-troubleshooting-testing
- https://support.tarteel.ai/en/articles/16557456-test-your-quran-memorization-with-testing-mode
- https://support.tarteel.ai/en/articles/12414469-what-ml-model-algorithms-techniques-do-you-use
- https://support.tarteel.ai/en/articles/12414495-understanding-mistake-highlight-colors
- https://support.tarteel.ai/en/articles/12414463-voice-search-or-feedback-is-slow
- https://support.tarteel.ai/en/articles/12414416-hide-ayahs
- https://support.tarteel.ai/en/articles/16559266-a-mistake-was-flagged-that-i-didn-t-make
- https://support.tarteel.ai/en/collections/14730319-recitation-and-mistake-detection
- https://tarteel.ai/blog/introducing-mistake-detection/
- https://tarteel.ai/blog/tarteel-ships-a-whole-new-redesign--faster-than-ever-search-/
- https://tarteel.ai/blog/using-ai-to-access-quran-recitation/
- https://www.nvidia.com/en-gb/case-studies/automating-real-time-arabic-speech-recognition/
- https://feedback.tarteel.ai/feature-requests?sort=top
- https://feedback.tarteel.ai/feature-requests/p/quran-revision-plan
- https://feedback.tarteel.ai/feature-requests/p/brief-green-highlight-after-correcting-a-mistake
- https://tarteel.canny.io/feature-requests/p/audio-guided-correction-imam-mode
- https://feedback.tarteel.ai/feature-requests/p/suggestions-for-tarteel-read
- https://huggingface.co/tarteel-ai/whisper-base-ar-quran

Other apps
- https://apps.apple.com/us/app/id6758942011 (Next Ayah)
- https://apps.apple.com/us/app/id6714477289 (Nextayah)
- https://apps.apple.com/us/app/id6806614841 (Recite Quran)
- https://apps.apple.com/us/app/-/id6759680994 (Khushu)
- https://apps.apple.com/app/id6827782255 (Ayah: Quran Scroll)
- https://apps.apple.com/gb/app/id1118663303 (Quran by Quran.com)
- https://quran.com/product-updates
- https://feedback.quran.com/changelog
- https://github.com/quran/quran-ios
- https://apps.apple.com/us/app/id1559233786 (Quranly)
- https://screensdesign.com/showcase/quran-by-quranly
- https://apps.apple.com/us/app/muslim-pro-quran-prayer-times/id388389451
- https://apps.apple.com/us/app/id706037876 (Ayah - Quran App)
- https://apps.apple.com/us/app/-/id537070378 (Quran Pro)
- https://apps.apple.com/my/app/iquran/id285944183 (iQuran)
- https://apps.apple.com/app/id634325420 (Ayat, KSU)
- https://quran.ksu.edu.sa/mobile.php
- https://apps.apple.com/app/id1437038111 (Greentech Al Quran)
- https://apps.apple.com/app/id6759169237 (Itqaan)
- https://apps.apple.com/us/app/id1111843462 (Quran Companion)
- https://apps.apple.com/app/id1615454207 (Wahy)
- https://apps.apple.com/app/id6748984824 (Hifz AI)
- https://apps.apple.com/us/app/echo-quran/id6758188174
- https://apps.apple.com/us/app/retain-quran/id1624792039
- https://apps.apple.com/app/id6764522907 (HeifzLoop)
- https://apps.apple.com/app/id6758395448 (Al Mueen Ala Al Hifz)
- https://play.google.com/store/apps/details?id=com.kitab.app (Kitabun, page did not render)
- https://apps.apple.com/us/app/id1351839790 (Haramain Recordings)
- https://apps.apple.com/us/app/haramain/id1120580567 (Haramain, Ahmed El-Helw)
- https://archive.org/details/MakkahTaraweeh1440

Engines and open source
- https://tilawa.dev
- https://github.com/yazinsai/tilawa
- https://huggingface.co/Muno459/fastconformer-quran-streaming
- https://pub.dev/packages/recite_quran
- https://github.com/yayaiu6/Real-Time-Quran-recitation-tracker-System
- https://github.com/cpfair/quran-align
- Local: C:\Users\yoush\mushaf\docs\rebuild\RECOGNITION_SPIKE.md (Tilawa window, lock and device figures, with its own upstream links)
