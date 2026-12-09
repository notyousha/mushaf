# Recitation recognition spike (Phase 5 groundwork)

Research notes, 9 December 2026. Nothing here is built yet. Sources were read at Tilawa commit `9519fd2790` (main, 9 Dec 2026), `@tilawa/core` 2.3.0 on npm, HisnLabs tajweed-v2 Hugging Face revision `b3b0503d32` and GitHub commit `74cd9f507d`. Where I checked something myself it says "checked"; where a claim rests only on the authors' own documents it says "self-reported"; anything I could not confirm is marked "unverified".

## Summary

- Tilawa v3 is usable from our own Web Worker without its high-level browser entry. The root package `@tilawa/core` exports `createEngine`, `fetchModel`, `ortBackend` and `loadReferenceIndex`, takes PCM at any sample rate, computes the log-mel features in JavaScript, and emits word-position and mistake events with `{surah, ayah, word}` locations. Going this way, no telemetry object is ever created and no request goes anywhere we do not choose.
- Its word numbering matches our layout keys in 6,232 of 6,236 ayahs (checked). Four ayahs need a fixed remap.
- First-use download is about 48 MB uncompressed: lite model 24.9 MB, reference 8.5 MB, onnxruntime-web WASM 14.2 MB (all checked).
- Nobody has published a measurement on an iPhone. Tilawa's own support matrix lists iOS Safari as "Not yet tested on a device". That is the main unknown, and it is what the first milestone measures.
- Blockers in our app: the CSP needs `'wasm-unsafe-eval'` and must allow the worklet and worker files; Tilawa's built-in microphone helper loads its AudioWorklet from a `blob:` URL that our CSP would block, so we ship our own worklet file.
- HisnLabs tajweed-v2 can run after Tilawa per ayah in principle, but its rule engine and phonetiser are Python only. That makes it a porting job, not an integration job.

## 1. Tilawa v3

### 1.1 Files, sizes, hashes

| File | Bytes | sha256 | Where |
| --- | --- | --- | --- |
| lite model `tilawa-v3-lite-c16-l256-int8@1` | 24,869,045 | `532f6195...533a` | `https://tilawa.dev/v3/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx` |
| full model `tilawa-v3-full-c16-l256-int8@1` | 68,114,094 | `411d8e8b...b0` | `https://tilawa.dev/v3/models/tilawa-v3-full-c16-l256-int8/1/model.onnx` |
| reference `ref-v3.json` | 8,517,268 | `9e9cdfa8...077` | `https://tilawa.dev/v3/reference/ref-v3.json` |
| ORT runtime Tilawa hosts (JSEP build, 1.30.0) | 28,312,028 | `3ad23231...ab0f` | `https://tilawa.dev/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.wasm` |

Sources: the bundled registry [models-v3.json](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/models-v3.json), [defaults.ts](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/defaults.ts), and the asset manifest [tilawa.dev/v3/manifest.json](https://tilawa.dev/v3/manifest.json).

Checked on 9 Dec 2026:
- I downloaded the lite model from tilawa.dev: 24,869,045 bytes, sha256 `532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a`, matching the registry. `ref-v3.json` also matched its registry hash.
- The tilawa.dev files are served with `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin` and `Cache-Control: public, max-age=31536000, immutable` (checked with `curl -I`).
- The same models are also GitHub release assets: [release `models-v3`](https://github.com/yazinsai/tilawa/releases/tag/models-v3) (`tilawa-v3-lite-c16-l256-int8-1.onnx`, 24,869,045 bytes, plus manifests and `SHA256SUMS`).
- Do not depend on tilawa.dev at runtime. [Issue #66](https://github.com/yazinsai/tilawa/issues/66), open since 4 Dec 2026, reports v2 model downloads from tilawa.dev being cut off after about 150 KB, which broke first use "in Safari on iPhone". The v3 lite download worked for me today. Self-hosting is also needed for our CSP and our privacy promise anyway.
- The ORT WASM that Tilawa's browser entry loads is the JSEP (WebGPU-capable) build, because [`web.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/web.ts) imports `onnxruntime-web/all`. The plain WASM build of the same version is `ort-wasm-simd-threaded.wasm`, 14,239,897 bytes (from the [jsDelivr file listing for onnxruntime-web@1.30.0](https://data.jsdelivr.com/v1/packages/npm/onnxruntime-web@1.30.0?structure=flat)). Using `onnxruntime-web/wasm` halves the runtime download, and avoids the JSEP path that has Safari problems (section 4).

### 1.2 Input contract

From the model manifest in [models-v3.json](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/models-v3.json) and the [model card](https://github.com/yazinsai/tilawa/blob/main/docs/model-card.md):

- 16 kHz mono. `sampleRate: 16000`.
- Features are computed **outside** the model, in JavaScript: 80-bin log-mel filterbank, 25 ms window, 10 ms shift, `highFreq: -400`, `snipEdges: true`, pad value `-23.0259`. The SDK's [`runtime/fbank.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/runtime/fbank.ts) says it is "identical to the student's training features: `torchaudio.compliance.kaldi.fbank(w, num_mel_bins=80, dither=0, energy_floor=1e-10, high_freq=-400)` ... 25 ms povey window, 10 ms shift, snip_edges, per-frame DC removal, pre-emphasis 0.97".
- Streaming windows of 45 feature frames, advancing 32 (`window: 45`, `shift: 32`, `chunkSize: 16`), left context 256 frames. The encoder state is carried between windows as explicit tensors.
- Checked by loading the lite file in onnxruntime (Python, desktop): 75 inputs, the first being `x` of shape `[1, 45, 80]` float32, the other 74 being cached state tensors (`cached_key_0` `[256, 1, 128]` and so on); 84 outputs.
- We never touch this ourselves. `session.pushAudio(samples, sampleRate)` "takes audio at any sample rate" and resamples internally ([README](https://github.com/yazinsai/tilawa#node); interface comment in [`session.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/session.ts): "Audio at any sample rate. Calls run one at a time in call order; callers need not await."). The resampler is a windowed-sinc in [`runtime/audio.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/runtime/audio.ts).
- Tilawa's own capture turns off browser processing: `echoCancellation: false, noiseSuppression: false, autoGainControl: false`, because "they distort recitation more than they help a phoneme model" ([`runtime/web.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/runtime/web.ts)). We should copy those constraints.

### 1.3 Output contract

Model level (manifest and model card): CTC log-probabilities every 40 ms over 38 tokens of the `tilawa-atomic-v3` inventory (blank = 0, word boundary `|` = 1, Arabic consonants, `a i u`, `aa ii uu`, `foreign`), an intermediate copy `inter1_log_probs`, and 20 ms auxiliary heads `timing_log_probs`, `gem`, `boundary`, `conf`, `speech_state` (`silence`, `speech`, `non_speech`), `tafkheem`, `ghunna`, `qalqalah`. The model does not output text or words.

SDK level, which is what we consume ([`engine/events.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/engine/events.ts), [README Events](https://github.com/yazinsai/tilawa#events)):

- `capabilities` first, then:
- `position`: `{ timeMs, state: "acquiring" | "locked" | "ambiguous" | "lost", observed: [{ word: {surah, ayah, word}, span, confidence, cost, per }], expected: WordRef | null, hypotheses?, withdrawn? }`. `word` is 1-based. `expected` is set in memorisation sessions. `withdrawn` lists words shown earlier that must be shown dark again.
- `checker`: `{ id, timeMs, state: "suspected" | "confirmed" | "resolved" | "uncertain", errorClass: "wrong_word" | "omitted_word" | "added_word" | "skipped_passage", location: WordRef, expected?, observed?, confidence, due? }`. The source comment is explicit that `suspected` "is not for display": show a mistake once `confirmed`, or once `due` (an omission still owed), and take it down if the same id later ends `resolved` or `uncertain`.
- `timeMs` is the session audio clock: "ms of 16 kHz audio delivered since the first sample" ([README](https://github.com/yazinsai/tilawa#events)).
- Sessions: `engine.startMemorization({ surah, fromAyah, toAyah }, policy)` or `engine.startFreeRecitation(policy)`. Policy defaults: confirm 2.5 s after the next word, `minConfidence` 0.6, self-corrections not counted ([`defaults.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/defaults.ts)).
- A declared passage is one surah only. Multi-surah ranges, such as a Juz 'Amma page, are an open request ([issue #62](https://github.com/yazinsai/tilawa/issues/62)). For such a page we would use free recitation or one session per surah segment.
- The pronunciation heads exist in the model, but the SDK lists pronunciation classes as unsupported and "never emitted" ([model card, Out of scope](https://github.com/yazinsai/tilawa/blob/main/docs/model-card.md#out-of-scope)).

### 1.4 Where the logic lives

All matching, tracking and checking is TypeScript inside `@tilawa/core` (MIT, no runtime dependencies, onnxruntime as a peer): [`engine/tracker.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/engine/tracker.ts) (about 137 KB), [`engine/checker.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/engine/checker.ts) (about 154 KB), copied from the research engine at a pinned commit ([NOTICE.md](https://github.com/yazinsai/tilawa/blob/main/NOTICE.md)). Published on npm as `@tilawa/core` 2.3.0 (checked with `npm view`, 14.9 MB unpacked, most of it the two reference JSON files).

Entry points ([README Packages](https://github.com/yazinsai/tilawa#packages)):
- `@tilawa/core` (root): runtime-neutral. Exports `createEngine`, `fetchModel`, `memoryStorage`, `ortBackend`, `loadReferenceIndex`, `MODEL_REGISTRY`, `withBase`, `REFERENCE`, event types ([`index.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/index.ts)). `createEngine` takes `{ reference, model }` and nothing network-related ([`runtime/session.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/runtime/session.ts)).
- `@tilawa/core/web`: `createTilawa`, `prepareMicrophone`, `loadWebModel`, `cacheStorage`. This is the convenient path, but it imports `onnxruntime-web/all`, defaults to tilawa.dev, turns telemetry on by default, and runs its microphone tap from a `blob:` worklet.
- `@tilawa/core/report`: opt-in problem reports. We never import it.

Existing web demos: [tilawa.dev](https://tilawa.dev) (source in [`web/frontend`](https://github.com/yazinsai/tilawa/tree/main/web/frontend)), a device test page [`packages/sample/device.html`](https://github.com/yazinsai/tilawa/blob/main/packages/sample/device.html), and two third-party PWAs built on it: [Tilawa Hifz](https://0br19n.github.io/tilawa-web/) (listed in the README) and quran-handsfree ([issue #67](https://github.com/yazinsai/tilawa/issues/67)). None publishes iPhone measurements.

The package needs a bundler that accepts JSON import attributes; "The tilawa.dev demo builds with Vite 7" ([support.md](https://github.com/yazinsai/tilawa/blob/main/docs/support.md)). We are on Vite 6. Whether Vite 6 handles it cleanly is unverified; the first milestone will show it.

### 1.5 Telemetry and other network calls

- `createTilawa` sends "anonymous usage counts" to `https://tilawa.dev/api/v1/telemetry` by default: sessions started, their length, the app's hostname, SDK and model versions, load and inference errors, with a random install id kept in `localStorage`. Off with `createTilawa({ telemetry: false })` ([README Telemetry](https://github.com/yazinsai/tilawa#telemetry), [`telemetry.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/telemetry.ts)).
- It sends on `visibilitychange` with `keepalive: true` and `content-type: text/plain` to avoid a CORS preflight ([`telemetry.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/telemetry.ts)).
- Default asset host is `https://tilawa.dev/v3/` for the model, the reference and the ORT WASM ([`defaults.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/defaults.ts)).
- If we build on `createEngine` from the root package, telemetry is created only inside `createTilawa` ([`tilawa.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/tilawa.ts)), so it never exists. Belt and braces: our CSP `connect-src` does not list tilawa.dev, so any stray request fails.
- I did not audit every file for `fetch`. `fetchModel` and the reference fetch in `tilawa.ts` are the only fetches I found in the load path.

### 1.6 Quran text and word numbering versus our keys

- Tilawa's reference is "Tanzil Uthmani via quran-transcript 0.6.4 (MIT)" (the `source` field of `ref-v3.json`, checked), Hafs only. Each ayah has `w` (word texts), `p` (phonemes), and pausal and isolated forms ([`engine/reference.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/engine/reference.ts)).
- Our keys are `surah:ayah:word`, 1-based, stored as the second element of each word in `data/mushaf-layout.json` (`version: madani-15-lines-uthmani`), see `src/mushaf/data.ts`.
- Checked by script against our layout: ref-v3 has 6,236 ayahs and 77,433 words; our layout has 6,236 ayahs and 77,429 keyed words. Word counts per ayah agree in every ayah except four, and in all four Tilawa splits what our layout prints as one word:

| Ayah | Our word | Tilawa words |
| --- | --- | --- |
| 2:181 | 3 `بَعْدَ مَا` | 3 `بَعْدَ`, 4 `مَا` |
| 8:6 | 4 `بَعْدَ مَا` | 4, 5 |
| 13:37 | 8 `بَعْدَ مَا` | 8, 9 |
| 37:130 | 3 `إِلْ يَاسِينَ` | 3, 4 |

  So the map is: Tilawa `(s, a, w)` gives our `s:a:w`, except in those four ayahs, where Tilawa words `n` and `n+1` both give our `n`, and every later word gives `w - 1`. A four-row table, plus a test that reruns the comparison.
- In the ayahs where counts agree, word text agrees too once pause marks, sajdah marks and spaces are stripped, apart from 16 small orthographic differences (for example `ٱفْتَرَىٰهُ` against our `افْتَرَاهُ` at 11:13). We map by index, never by text, so these do not matter, and no Tilawa text is ever displayed.
- Tilawa also carries Madani 604-page boundaries (`packages/core/assets/madani-pages-v1.json` in the [repo tree](https://github.com/yazinsai/tilawa/tree/main/packages/core/assets)). We do not need it: our layout already knows which keys are on each page.

## 2. Reported accuracy and limits

Everything in this section is self-reported by the Tilawa authors. I have not reproduced any of it.

Verbatim, [README](https://github.com/yazinsai/tilawa#readme):

> It ships the Tilawa v3 engine and models (68 MB `full`, 25 MB `lite`), which follow the reciter word by word (68–70 ms median word-start timing) and catch memorization mistakes as you recite: wrong, missed and extra words, and skipped passages. On 388 held-out learner clips, **98.3%** of warnings were real mistakes with **0 false warnings on 225 clean clips**, catching **81.4%** (`full`) / **82.9%** (`lite`) of mistakes.

> Memorization mistakes are on by default; fast hadr and kids' voices aren't supported yet.

From the [model card, v3 Evaluation](https://github.com/yazinsai/tilawa/blob/main/docs/model-card.md#evaluation) (held-out run `p5-tilawa-v3-final`), the rows that matter to us, verbatim:

| Measure | v3 `full` | v3 `lite` |
| --- | --- | --- |
| 388 held-out learner clips (`help`, declared): precision / recall | 98.3% / 81.4% (1 FP, 0 cleanW) | 98.3% / 82.9% (1 FP, 0 cleanW) |
| Same (`help`, free recitation): precision | 100.0% (0 FP, 0 cleanW) | 100.0% (0 FP, 0 cleanW) |
| `qdat-bench` (159 learner clips): PER | 2.39% | 2.68% |
| Word-start timing (QDC studio, 9 reciters × 6 surahs): median / offset / ≤100 ms / ≤250 ms | 68 ms / +20 ms / 66.0% / 86.7% | 70 ms / +20 ms / 65.5% / 86.7% |
| `lab-exam` (20 unseen sessions): phone PER / false jumps / lock p90 | 2.55% / 2 / 0.145 s | 3.03% / 2 / 0.215 s |
| 7.5 h continuous clean (`juz-1-13`): raw warnings | 34 (21 without skip-burst bug*) | 23 (0.256 / 5m) |

The card also says two engine fixes landed after the locked holdout run and shipped in 2.2, so the shipped engine is not exactly the one measured.

Test set: "held-out learner clips" from Tilawa's own contributor page (`help`), recorded at tilawa.dev/help. "All Phase 5 evaluation sets were held out from training, checkpoint selection and threshold tuning" ([model card, v3 Training](https://github.com/yazinsai/tilawa/blob/main/docs/model-card.md#training)). The card also discloses possible secondary leakage of three EveryAyah reciters through the teacher.

Speed and memory: no v3 numbers on phones. [support.md](https://github.com/yazinsai/tilawa/blob/main/docs/support.md) says "Phone and browser performance has not been measured yet" and lists iOS Safari as "Not yet tested on a device". The only phone data I found is for the older 1.0 models, on one Android 10 phone with 4 GB in Chrome, WASM, one thread: lite real-time factor 0.208, peak memory 121 MB, highlight p95 568 ms, but **98.2 s to load from cache**, which the author called "a product blocker on its own" ([E7 device measurements ticket](https://github.com/yazinsai/tilawa/blob/main/.scratch/v1-roadmap/issues/10-e7-device-measurements.md)). The 2.3.0 changelog says engine start is "About 9 times faster" on an M4 Mac and "uses about half the memory" ([CHANGELOG](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/CHANGELOG.md)). How that translates to a phone is unverified.

Stated limits ([model card, Limitations](https://github.com/yazinsai/tilawa/blob/main/docs/model-card.md#limitations)):
- Hafs only; other riwayat "will be followed poorly and produce false warnings".
- Memorisation classes only; no tajweed or pronunciation judgement.
- "Children's voices have not been evaluated."
- "Noise, echo, distance from the microphone and very fast recitation (hadr) reduce accuracy. Fast recitation is not part of the evaluation."
- Repeated and near-identical ayahs are ambiguous in free recitation until a distinguishing word; declaring the passage helps.

Open issues that bear on us:
- [#68](https://github.com/yazinsai/tilawa/issues/68): on a declared passage, a skipped single word is locked as if recited and no mistake is raised (reported on 2.1.0 and 2.0.2, 25 of 27 single-word cuts in al-Fatihah). Whether 2.3.0 fixes it is unverified. This is exactly the omission case we want to flag.
- [#59](https://github.com/yazinsai/tilawa/issues/59): omissions and skipped passages ignore `confirm` and wait for two later ayahs.
- [#62](https://github.com/yazinsai/tilawa/issues/62): no multi-surah declared passage.

## 3. HisnLabs tajweed-v2

Source: [model card](https://huggingface.co/Hisnlabs/tajweed-v2), [`config.json`](https://huggingface.co/Hisnlabs/tajweed-v2/blob/main/config.json), [`inference.py`](https://huggingface.co/Hisnlabs/tajweed-v2/blob/main/inference.py), code mirror [github.com/HisnLabs/tajweed](https://github.com/HisnLabs/tajweed). Licence Apache-2.0.

- Files (sizes from the Hugging Face API, checked): `onnx/model-int8.onnx` 23,173,931 bytes, `onnx/model-fp32.onnx` 82,523,204 bytes, `model.safetensors` 82,532,292 bytes, plus `imam.py` (rule engine, 32 KB), `warsh.py`, `inference.py`.
- Input (card, "ONNX only"): `mel` float32 `[batch, 80, frames]`, "Whisper 80-bin log-mel of 16 kHz audio at its real length (no 30 s padding), an even number of frames, ≤ 3000"; `riwaya` int64, 0 Hafs, 1 Warsh. `inference.py` pads 0.4 s of silence each side and computes the features with faster-whisper's `FeatureExtractor`. These are Whisper features, not Tilawa's Kaldi fbank, so they need a second feature extractor in JavaScript.
- Output: `logprobs` `[batch, frames, 43]`, one frame per 20 ms, blank 0, then 42 symbols of the quran-transcript phonetic script listed in `config.json`. Best-path CTC decode gives the heard script with a time and a probability per symbol.
- Not streaming: "One āyah or one phrase per call, up to 30 s". The int8 ONNX carries the phoneme head only; the ten sifat heads are in the PyTorch weights only (card, "What it hears" and "Model details").
- Turning the heard script into per-word remarks needs `imam.py` plus the `quran-transcript` phonetiser, both Python. There is no JavaScript version in either repository (checked the GitHub tree: Python files only).
- Self-reported quality: 7.0% PER on QDAT bench (159 learners); madd within one count 95.9%; "About 4–9 % of correctly recited words still get a remark".

Can it be chained after Tilawa? In principle yes:
1. Tilawa's `session.onAudio(fn)` taps the 16 kHz audio the listener received, with `startMs` on the same clock as event `timeMs` ([`session.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/session.ts)).
2. When position events show the reader has moved past an ayah, slice that ayah's audio (if 30 s or less) from an in-memory ring buffer, run tajweed-v2 in the same worker, and decode.
3. Remarks then arrive at the end of each ayah, which suits "do not interrupt the reciter".

What stands in the way: porting `imam.py` (alignment and rule naming) to TypeScript; precomputing the expected phonetic script for all 6,236 ayahs offline with quran-transcript (MIT) and shipping it as a static asset; a Whisper log-mel in JavaScript; and two models resident on an iPhone at once (about 25 + 23 MB of weights plus runtime buffers, memory unmeasured). Treat it as Phase 6, after Tilawa is proven on the phone.

## 4. onnxruntime-web on iOS Safari

- **WASM is the only path that matters for Tilawa.** Tilawa defaults to WASM everywhere because onnxruntime-web's WebGPU "`Slice` kernel drops an element of the models' reversed mask, so WebGPU failed its warm-up on every GPU" ([CHANGELOG 2.0](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/CHANGELOG.md), [support.md, WebGPU and WASM](https://github.com/yazinsai/tilawa/blob/main/docs/support.md#webgpu-and-wasm)). Also from the changelog: on iPhone with WebGPU and the full model, "the tab was killed for memory while the model was being prepared", so iPhone now gets lite plus WASM.
- WebGPU itself does ship on iOS: "now shipping in Safari 26.0 for macOS, iOS, iPadOS, and visionOS" ([WebKit, Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)). That does not help us until the Slice bug is fixed.
- **Use the plain WASM build, not JSEP.** [onnxruntime #26827](https://github.com/microsoft/onnxruntime/issues/26827): with JSEP in Safari/WebKit 26, "CPU usage remains at 400%+ and memory at 1GB+ ... This eventually leads to process crashes on iOS", while "Standard WASM backend (non-JSEP) works correctly in all configurations". An ORT maintainer's iOS workaround in [#11679](https://github.com/microsoft/onnxruntime/issues/11679) is `import * as ort from 'onnxruntime-web/wasm'`.
- **Minimum iOS version.** [onnxruntime #33426](https://github.com/microsoft/onnxruntime/issues/33426) (open): since ORT 1.24, some models fail to load with the WASM EP on Safari 17.0 to 17.4.x because of a JavaScriptCore bug fixed in Safari 17.5; "every version works on Safari 17.5 and later". Whether Tilawa's model hits it is unverified. Practical floor: iOS 17.5, or pin ORT 1.23.2 for older phones.
- **Threads.** More than one WASM thread needs cross-origin isolation (COOP/COEP) ([support.md, Threads](https://github.com/yazinsai/tilawa/blob/main/docs/support.md#threads-and-cross-origin-isolation)). GitHub Pages cannot set those headers, so we run one thread. Tilawa says "1 thread is as fast for a model this size" ([`runtime/web.ts`](https://github.com/yazinsai/tilawa/blob/main/packages/tilawa-core/src/runtime/web.ts) comment, desktop). An old report says ORT session creation hung on iOS when COOP/COEP were set ([#11679](https://github.com/microsoft/onnxruntime/issues/11679), closed); another reason not to isolate.
- **Memory.** No measurement of Tilawa on an iPhone exists. Desktop Chrome peak was 128 MB for lite and 252 MB for full with the 1.0 models ([E7 ticket](https://github.com/yazinsai/tilawa/blob/main/.scratch/v1-roadmap/issues/10-e7-device-measurements.md)). An onnxruntime issue author reports the iOS Safari per-tab limit as 2,048 MB from a device log ([#33793](https://github.com/microsoft/onnxruntime/issues/33793)); unverified beyond that report. WebAssembly memory never shrinks, so load the model once per page life and reuse it across sessions.
- **CSP.** WebAssembly compilation under a CSP needs `'wasm-unsafe-eval'` in `script-src`, supported from Safari 16 and Chrome 97 ([MDN browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/http/headers/Content-Security-Policy.json)). Our `index.html` CSP does not have it. That is a required change.
- **Gesture.** "iOS Safari only starts audio created during a user gesture. Use `prepareMicrophone()` in the tap handler" ([support.md](https://github.com/yazinsai/tilawa/blob/main/docs/support.md#tested-browsers), [quickstart](https://github.com/yazinsai/tilawa/blob/main/docs/quickstart.md#ios-safari-open-the-microphone-inside-the-tap)). We do the same: create and resume the AudioContext and call `getUserMedia` synchronously in the tap, before any `await`.

## 5. Integration plan for our app

### 5.1 Shape

The microphone and AudioContext must stay on the main thread (no `AudioContext` in workers). Everything else goes into one module Worker so inference never blocks page turns.

```
tap ─▶ main: getUserMedia + AudioContext (in the gesture)
          AudioWorkletNode('recite-tap')  ──MessagePort──▶  Worker
                                                            ├─ onnxruntime-web/wasm, 1 thread
                                                            ├─ @tilawa/core createEngine
                                                            ├─ session.pushAudio(pcm, ctx.sampleRate)
                                                            └─ events ─▶ map to our keys ─▶ main ─▶ UI
```

The worklet's port is transferred straight to the worker, so audio never passes through React. No audio is written anywhere. Tilawa's `recordEvidence` stays off (it would keep audio in memory).

### 5.2 Files to add

| File | What | Notes |
| --- | --- | --- |
| `public/recite/tap-worklet.js` | AudioWorkletProcessor that batches 128-frame blocks into about 100 ms Float32 chunks and posts them, transferring the buffer | Must be a real same-origin file: our CSP blocks Tilawa's `blob:` worklet. No resampling here; `pushAudio` resamples. |
| `src/recite/worker.ts` | Loads ORT (`onnxruntime-web/wasm`, `env.wasm.wasmPaths` = our self-hosted dir, `numThreads = 1`), model via `fetchModel` with progress and sha256 check, reference fetched with progress and checked against `REFERENCE.sha256`, `loadReferenceIndex`, `ortBackend`, `createEngine`. Starts and ends sessions on command. | About 150 lines. No telemetry exists on this path. |
| `src/recite/storage.ts` | A `ModelStorage` over the Cache API (`get`, `put`, `delete`, `keys`), cache name `recite-models` | About 20 lines; Tilawa's own `cacheStorage` lives in `/web`, which drags in `onnxruntime-web/all`. Call `navigator.storage.persist()` (see `src/storage/quota.ts`). |
| `src/recite/keys.ts` | Tilawa `WordRef` to our `s:a:w`, with the four-ayah table | Plus a test that loads both files and asserts the mapping covers every key on every page. |
| `src/recite/client.ts` | Main-thread side: `prepare()` (sync, in the gesture), `start(passage)`, `stop()`, event subscription | Owns the AudioContext; tears down tracks on stop. |
| `public/recite/v3/...` | Self-hosted lite model, `ref-v3.json`, ORT 1.30.0 `ort-wasm-simd-threaded.wasm` + `.mjs` | About 48 MB. Under 100 MB per file, so GitHub Pages can serve it. Not swept into the precache: `vite.config.ts` precaches only `js,css,html,png,svg,woff2` and caps files at 5 MB. Ship it to the preview site first. |
| `index.html` CSP | Add `'wasm-unsafe-eval'` to `script-src` | `worker-src 'self'` and `connect-src 'self'` already cover a same-origin worker and same-origin downloads. |
| `docs/rebuild/LICENCES.md` | Tilawa code MIT; weights CC BY 4.0, credit "Tilawa (tilawa.dev)" and its training sources ([model card, Licence](https://github.com/yazinsai/tilawa/blob/main/docs/model-card.md#licence)); `ref-v3.json` derives from Tanzil (verbatim, credited, linked: [NOTICE.md](https://github.com/yazinsai/tilawa/blob/main/NOTICE.md)) and quran-transcript (MIT); onnxruntime-web MIT | Self-hosting the weights is redistribution, so the attribution must appear in the app. |

### 5.3 Events the UI consumes

Our own small shape, so the UI never sees Tilawa types and the model can be swapped:

```ts
type ReciteEvent =
  | { type: 'progress'; stage: 'runtime' | 'model' | 'reference' | 'warmup'; loaded: number; total: number; fromCache: boolean }
  | { type: 'ready'; tier: 'lite' | 'full'; backend: string; loadMs: number }
  | { type: 'position'; key: string | null; expectedKey: string | null; state: 'acquiring' | 'locked' | 'ambiguous' | 'lost'; confidence: number; timeMs: number; withdrawn?: string[] }
  | { type: 'mistake'; id: string; status: 'due' | 'confirmed' | 'resolved' | 'uncertain'; kind: 'wrong' | 'omitted' | 'added' | 'skipped'; key: string; confidence: number; timeMs: number }
  | { type: 'level'; db: number }
  | { type: 'stats'; audioMs: number; computeMs: number } // real-time factor = computeMs / audioMs
  | { type: 'error'; stage: 'mic' | 'load' | 'inference'; message: string }
```

Rules taken from Tilawa's own guidance: drop `suspected`; show `due` and `confirmed`; remove a mark when the same id ends `resolved` or `uncertain`. `ambiguous` and `lost` map to the brief's grey "not sure" state.

### 5.4 Smallest first milestone that proves it on an iPhone

A hidden page `#/lab/recite`, next to the existing `#/lab/mic` probe (`src/v2/MicProbe.tsx`). One button. No mushaf rendering yet.

1. Tap Start: in the same tick, create and resume the AudioContext, call `getUserMedia` with processing off, and post "load" to the worker.
2. Worker loads lite from our own origin, showing progress for each file, then a warm-up.
3. Declared passage al-Fatihah 1:1 to 1:7 (`startMemorization`).
4. The page shows, live: the current key (`1:2:3`), the Arabic word for that key from our layout, the tracker state, confirmed and due mistakes, the real-time factor, and the input level.
5. Stop ends the session and shows a JSON block to copy: device user agent, first-load time, cached-load time, time to first `locked`, real-time factor, mistakes found.

Pass criteria, on the owner's iPhone in Safari and as an installed PWA:
- loads without the tab being killed, first time and from cache;
- follows a clean al-Fatihah to `1:7:9` with no confirmed mistakes;
- flags one deliberate wrong word and one deliberate skipped word (the second also tests [#68](https://github.com/yazinsai/tilawa/issues/68));
- real-time factor below 1 over five minutes of continuous recitation, with no tab reload;
- the network panel (Safari Web Inspector over USB) shows no request outside our origin.

Optional milestone 0 that needs no code: open [tilawa.dev](https://tilawa.dev) on the iPhone and recite al-Fatihah, to see whether the lite model loads and follows on that phone at all. It is their page, with their telemetry and asset host, so it is the owner's call.

## Not checked

- Any measurement on an iPhone or on Android Chrome with v3. None is published; this spike has none either.
- Whether GitHub Pages serves `.onnx` and `.wasm` compressed, which changes the real download size.
- Whether Vite 6 bundles `@tilawa/core`'s JSON import attributes without a plugin.
- Whether 2.3.0 fixes [#68](https://github.com/yazinsai/tilawa/issues/68).
- Microphone behaviour inside the Play TWA (already a Phase 5 risk in `PLAN.md`).
- tajweed-v2's ONNX inputs and outputs, which I took from the card without loading the file.
