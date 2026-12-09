# Research

Written 9 December 2026, Phase 0. Everything here was looked up today, not recalled. Where a number comes from a model author's own page I say "self-reported". Nothing has been run on your phone yet; that is Phase 1 (glass) and Phase 5 (recitation).

## 1. Liquid Glass on the web

### What is true today

| Technique | Chrome / Android (your Play users) | Safari | Firefox | Notes |
| --- | --- | --- | --- | --- |
| `backdrop-filter: blur() saturate()` | Yes | Yes (`-webkit-`) | Yes | Frost only. Cannot bend light. |
| `backdrop-filter: url(#svg)` with `feDisplacementMap` | **Yes** | No, ignored | Parses, renders nothing | The only way to refract arbitrary content behind an element in plain CSS. Still Chromium-only; a WebKit bug from May 2026 confirms it. |
| `filter: url(#svg)` with `feDisplacementMap` on the element's **own** content | Yes | Yes (size ceiling, caches by filter id) | Yes | Aave's design team ships this. It bends pixels the element already owns, so nothing is sampled from behind. |
| `-apple-visual-effect: -apple-system-glass-material` | No | iOS 26 Safari only | No | Apple's real material. Not usable for Play users. |
| WebGL canvas (what the app has now in `src/ui/lensGL.ts`) | Yes | Yes | Yes | Can draw a rim and highlights cheaply. Refracting real DOM needs a snapshot of the page, which is what caused the lag we removed in November. |

Nobody I could find has published measured Android Chrome frame rates for displacement in `backdrop-filter`. Every article says "measure on real hardware". So the Glass Lab trace in Phase 1 is the evidence; I will not claim a number before then.

One fact that shapes the design: a `backdrop-filter` element makes the compositor re-filter the region behind it on every frame that region changes. So a glass bar over a scrolling list costs something every scroll frame, and a glass element that itself moves costs something every frame it moves.

### The approach I recommend

The reference video (see `GLASS_STUDY.md`) shows that refraction is only visible in two places: at the rim of a resting bar, and inside a lens while it is moving. That splits neatly into two cheap mechanisms.

**A. Resting bars (tab bar, mini player, one transient surface).**
- Tier A, Chromium: `backdrop-filter: blur() saturate() url(#rim-WxH-r)`. The displacement map is a rounded-rectangle bevel generated once per size on a small canvas, encoded as a data URL, and cached by width, height, radius and pixel ratio. It is never regenerated during animation.
- Tier B, Safari, Firefox and weaker Chromium devices: same shape, blur and saturate only, with a hand-tuned directional rim highlight and shadow.
- Tier C, reduced transparency or very weak devices: solid tinted surface.
- Rim highlight: directional (upper-left strong, lower-right faint). Either a CSS masked gradient border or the existing WebGL rim from `lensGL.ts`. I will build both in the Glass Lab and keep whichever traces better.

**B. Moving lenses (tab selector, segmented thumb, word bead, hifz reveal).**
These pass over content we own: tab labels, segment labels, Mushaf glyphs. So they do not need to sample the backdrop at all. The lens is a clipped duplicate of that content under `filter: url(#lens)`, moved with `transform`. That is compositor-only, works in every browser, and is the Aave technique. At rest the lens fades to a plain solid capsule and the filter is removed.

**C. Morphs (mini player to full player, toolbar to recite pill, button to sheet).**
One element animating `transform`, `border-radius` via scale-compensated wrappers, and `opacity`. Shared-element moves between routes use the View Transitions API where present. The blur radius is never animated; frost is cross-faded with opacity between two pre-blurred layers.

### Rules carried over from the November glass work

These were measured on this app under 4x CPU throttle in November (scroll p50 went 39 ms to 16.7 ms, per my notes from then; not re-measured since) and still apply:

- No `backdrop-filter` on a surface that sits over a static area.
- Bars get blur and saturate only; no `mix-blend-mode` sheen.
- Never switch a bar's blur on and off during scroll. That caused the capsule flicker.
- Canvases redraw after resize settles, not every frame.
- Gyro glint needs a dead zone and whole-unit writes or it repaints forever.
- Only a user scroll may shrink the dock.

### Tools already installed that I will use in Phase 1

Skills: `liquid-glass-web` (SVG displacement, Snell's law, SDF maps), `build-webgl-liquid-glass` and `build-sdf-liquid-glass` (for the WebGL comparison), `apple-web-fluid` (springs and gesture physics), `animation-performance`, `impeccable` and `frontend-design` (design system), `accessibility`. Your own `web-liquid-glass` skill holds the ICNL material and its nine traps.

### Sources

- [Liquid Glass on the web: 6 ways](https://dev.to/devyatov/liquid-glass-on-the-web-6-ways-to-build-it-with-css-and-svg-3m07)
- [Aave: Building glass for the web](https://aave.com/design/building-glass-for-the-web)
- [Liquid glass needs a ladder](https://dev.to/dimonb19a/liquid-glass-needs-a-ladder-394j)
- [WebKit bug 313914](https://bugs.webkit.org/show_bug.cgi?id=313914)
- [Liqvued browser compatibility](https://ivoyt.github.io/liqvued/guide/browser-compatibility)
- Not read: the Frontend Masters article (redirect loop).

## 2. Recitation following (Phase 5)

The field moved a lot this year. In June I would have said "fine-tune Whisper and hope". There are now small open models built for exactly this.

| Model | What it gives | Size | Streaming | Licence | Runs in a browser today |
| --- | --- | --- | --- | --- | --- |
| **Tilawa v3** ([repo](https://github.com/yazinsai/tilawa)) | Word position events (`acquiring`, `locked`, `ambiguous`, `lost`) and mistake events (`wrong_word`, `omitted_word`, `added_word`, `skipped_passage`, each `suspected`, `confirmed`, `resolved` or `uncertain`) | lite 24.9 MB, full 68.1 MB (int8 ONNX) | Yes | Code MIT, weights CC BY 4.0 | Yes, onnxruntime-web in a worker |
| Khatma ([card](https://huggingface.co/adnanfet/khatma-model)) | CTC transcript, older Tilawa export | 89 MB | Not stated | CC BY 4.0 | Yes |
| Basira ([card](https://huggingface.co/iqbalaesthetic/Basira)) | Arabic text, 30 s windows | 23 + 79 MB int8 | No | Apache-2.0 | Yes, transformers.js |
| `tarteel-ai/whisper-base-ar-quran` | Arabic text | about 290 MB | No | Apache-2.0 | Via Basira. Its own card says it is old, archived, and not what the Tarteel app uses. |
| Muno459 zipformer / FastConformer | Phonemes or text, streaming | 73 MB int8 and up | Yes | NPL-1.1: free apps only, no ads, no revenue of any kind, gated | Untested |

**Tilawa is the one to prototype first.** It was designed around the same idea as your brief: the text is known, so follow and verify instead of transcribing. Its event model already has an "uncertain" state, which maps directly onto the grey "not sure" state in section 12 of the brief.

Self-reported numbers for Tilawa v3 full: 98.3% of its warnings were real mistakes on 388 held-out learner clips, zero false warnings on 225 clean clips, 81.4% of mistakes caught (82.9% for lite), median word-start delay 68 ms. That profile (very few false accusations, some misses) is the right way round for this app. I have not verified any of it.

Stated limits, each of which becomes a test case for us:
- Hafs only.
- No tajweed or pronunciation judgement at all.
- Fast recitation (hadr) is not supported.
- Children's voices not evaluated.
- In free recitation, repeated or near-identical ayahs are ambiguous. This matters for voice search and for mutashabihat.
- It **sends anonymous usage counts to its authors by default** and loads models from `tilawa.dev`. Both must be turned off (`telemetry: false`, self-hosted `assetBase`) or the "no data collection" promise is broken. The app's CSP would block the calls anyway, but we set it explicitly.

Where it runs: a 25 MB model downloaded once on demand and cached on the device keeps Option A (on device) realistic. GitHub Pages allows files up to 100 MB, so both variants can be self-hosted.

**What I still need to measure before you decide (brief section 16):** download size and time, time to first locked word, speed relative to real time, and accuracy, on your phone, with real voices. Test set plan: your own recitation plus a handful of volunteers at different levels, with natural and deliberate mistakes, labelled by hand; plus public learner data where the licence allows.

**A Tarteel API?** You mentioned one (9 December). A search found no developer portal, keys, pricing or terms; only a directory site and a G2 feature tag claim one exists. Unverified. If it exists it is a server option (audio leaves the device), it would tie the app to its main competitor's terms, and it would not cover tajweed, which Tarteel does not check. Worth comparing in Phase 5 only if you have access and its terms.

## 3. Tajweed assessment (Phase 6)

| Model | What it gives | Size | Licence | Evidence |
| --- | --- | --- | --- | --- |
| **HisnLabs tajweed-v2** ([card](https://huggingface.co/HisnLabs/tajweed-v2)) | Per-word tajweed remarks in Arabic, English and French, from phonemes plus ten sifat heads with timings. Hafs and Warsh. | 23 MB int8 ONNX | Apache-2.0 | Self-reported: 7.0% phoneme error rate on QDAT (159 learners, human labels); madd length within one count 95.9%; **4 to 9% of correctly recited words still get a remark** |
| muaalem v3.2 ([card](https://huggingface.co/obadx/muaalem-model-v3_2)), from arXiv 2509.00094 | Phonemes and sifat, the teacher model for the one above | 0.6 B parameters | MIT | Card is empty. Far too large for a phone browser. |
| Quran-Lab `mfa-quran-hafs` ([card](https://huggingface.co/Quran-Lab/mfa-quran-hafs)) | Offline forced alignment to phone level, with a rule index of 93,430 tajweed positions | desktop tool | Apache-2.0 | 10 to 20 ms boundary jitter |
| QuranMB.v1 ([paper](https://arxiv.org/abs/2506.07722)) | Benchmark | about 2 h | Data licence not stated | Mistakes were **acted** by native speakers told to ignore tajweed. Not a learner tajweed test. |

What this changes in the plan:

- A usable open tajweed model now exists at phone size. That makes Tier 3 a matter of integration and validation, not training. `TAJWEED_MODEL.md` (a training plan) is only needed if validation fails.
- It works per ayah or phrase after the fact, up to 30 s, not live. So tajweed remarks arrive at the end of an ayah, which also fits "do not interrupt the reciter".
- A false remark on 4 to 9% of correct words is too high to show as a verdict. The brief already has the answer: per-rule thresholds, guidance wording, and any rule that does not reach the precision bar on our own test set stays learn-only.
- Browser use is not documented. It is ONNX with a log-mel front end, so it should run in onnxruntime-web, but that is a spike, not a fact.
- Tier 2 (timing checks for madd and ghunnah) can use this model's phone timings instead of a separate aligner.

## 4. Timings for the Haramain archive

Already established in August and re-confirmed today: no published timing set exists for any Makkah or Madinah Taraweeh recording, and a timing file belongs to a recording, not a reciter. Only three of our recordings matched published timings.

Two new routes worth a spike in Phase 3, both run offline on a desktop or in CI, never on the phone:

1. Run Tilawa in Node over a recording and keep its position events as ayah boundaries. Risk: Taraweeh pace may be faster than it supports.
2. Montreal Forced Aligner with the new `mfa-quran-hafs` acoustic model on ayah-sized chunks.

Until one of these is validated against hand-checked boundaries, archive recordings get no sync, as the brief requires.

## 5. Data sources

**QUL** ([site](https://qul.tarteel.ai), [repo](https://github.com/TarteelAI/quranic-universal-library)). Still there. Offers Mushaf layouts (about 19 approved, including QPC V4 tajweed, 604 pages, 15 lines), word-by-word scripts, tajweed-annotated scripts and fonts, ayah and word segments for recitations, mutashabihat, morphology, and translations.

Licence position, stated honestly: the **code** is MIT. The **data has no single licence**. QUL's FAQ says resources "vary in their copyright status" and to check each author's terms. So every QUL dataset we adopt needs its own line in `LICENCES.md` with the original author's terms, before use. The ones I expect to need:

| Need | Likely source | Status |
| --- | --- | --- |
| Madani page layout | Already in the app; line breaks match KFGQPC V1 exactly | Have it |
| Tajweed rule annotations per letter | QUL tajweed script, or the app's existing `src/mushaf/tajweed.ts` (see audit) | Check terms |
| Mutashabihat pairs | QUL mutashabihat | Check terms and author |
| Word-by-word meanings | QuranWBW via QUL | Check terms |
| Word timings for studio reciters | QUL segments, only where the audio is byte-identical to ours | Three reciters qualify today |
| IndoPak layout | Blocked on font permission (email quranwbw@gmail.com), 610 pages | Unchanged |

**Tanzil.** Translations, non-commercial. Unchanged. The app stays free.

**The Clear Quran (Khattab).** Still not licensable without Furqaan Institute's permission. Unchanged.

## 6. Microphone inside the Play app

Not settled by documentation. What I found:

- A Trusted Web Activity renders in the user's Chrome, so the microphone prompt should be Chrome's own site permission prompt.
- Bubblewrap's `twa-manifest.json` has no microphone setting. Only notifications and location can be delegated to the Android app.
- An android-browser-helper issue (#464) reported camera and microphone prompts missing inside a TWA after Chrome 122. It is closed as fixed.

So it probably works with no change to the Android wrapper, but I will not rely on "probably". Phase 1 includes a tiny hidden microphone probe page, so you can confirm it on your phone inside the installed Play app months before the recitation work depends on it.

## 7. What I did not manage to verify

- Any performance figure for displacement glass on Android.
- Tilawa's and HisnLabs' numbers (all self-reported).
- Whether HisnLabs tajweed-v2 runs in onnxruntime-web.
- Per-dataset QUL licences.
- QDAT's licence (the learner set HisnLabs evaluated on).
- Microphone behaviour in the TWA.
