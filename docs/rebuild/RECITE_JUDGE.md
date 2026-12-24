# The second listener (`src/recite/judge.ts`)

22 December 2026. The engine (`@tilawa/core` 2.5.1, v3 lite, 24 MB model, on the phone) follows a reader well but paints a
skipped word as heard (tilawa issues [#68](https://github.com/yazinsai/tilawa/issues/68), [#79](https://github.com/yazinsai/tilawa/issues/79))
and has no reliable tashkeel. A larger model was not tried on a phone, so
the model is unchanged and its sound probabilities are read a second time, with no second run of the model.

## Measured

155 recordings, 67 minutes: nine reciters, 12 surahs, plus the same recordings with words cut out, and with a word's vowel swapped
by splicing. The passage is known, as in the app.

| | |
| --- | --- |
| Clean words heard | 2999 of 2999 |
| Clean words marked skipped | 0 |
| Clean words marked for a vowel | 0 |
| Skipped words caught | 221 of 249 (89%) |
| Words beside a skip also marked | 27 |
| Changed vowels caught inside a word | 14 of 32 |
| Changed vowels caught at a word's end | 5 of 74 |

Husary's page 604 with 112:3:2 cut out is flagged on that word alone, through the worker's own code (`tests/recite-real.test.ts`).

## Places that sound alike (22 December, the owner's report)

"O you who believe" opens many ayahs. The engine took the first place that fitted (starting at 49:11 it showed 2:196, then
49:6) and the words between were marked. Now nothing is shown until the words heard could be nowhere else in the passage:

- The reader may start at any word of the page and the two after it. The judge waits for the word that tells the places apart.
- The engine's position, and its wrong or added words, are believed only near the place the judge has found, or after 8 different
  words in a row in another surah (16 inside the passage) with the judge hearing nothing.
- Words left out are called by the judge alone. A page word is not marked only because it was not heard.

| Started at any ayah, not the top | Before | After |
| --- | --- | --- |
| Right place first | 207 of 419 | 419 of 419 |
| Wrong place first | 60 | 0 |
| No place found | 152 | 0 |
| Words marked wrongly | 154 | 0 |
| Time to the first word shown (median, nine in ten) | 2.9 s, 5.8 s | 2.2 s, 4.2 s |

The other figures above are unchanged. A leap to a later ayah is found in 103 of 115 (81 before).

## Quicker place, and wrong words (22 December, the owner's second report)

**Place.** It used to wait for a whole word and the one after it. Now the place shows part way through a word, as soon as the sounds
fit nowhere else by a clear margin (`spot`). Words that open several ayahs still wait for the sound that differs.

| Time from the first sound to the place | Median | 3 in 4 | 9 in 10 |
| --- | --- | --- | --- |
| Ordinary readers, clips labelled correct (350) | 0.5 s | 0.7 s | 1.4 s |
| Ordinary readers, second set (317) | 0.7 s | 1.3 s | 2.0 s |

Slow professional recitation, from the start of the clip: median 1.3 s (2.2 s before), nine in ten 3.5 s (4.2 s), right in 419 of 419.
These are times in the audio. A phone's own computing time comes on top and has not been measured.

**Wrong words.** The model's last layer writes the word it expects over the one that was said; its early layer hears more honestly.
`another()` asks both, and a four-number rule (`JUDGE.wrong`) decides. Test words were swapped for others of the same reciter.

| | Before | After |
| --- | --- | --- |
| A different word said: marked red | 64% | 88% (394 words) |
| A word that sounds close: marked red | 33% | 61% (323 words) |
| Professional words wrongly marked | 0 of 2999 | 0 of 2999 |
| Ordinary readers, words of clips labelled correct, marked | 0 of 1325 | 6 of 1325 |
| Second set of readers, not used in fitting | | 5 of 1605 |

Recordings kept out of the fitting gave the same shares (88%, 61%). The "before" shares are from the first 40 recordings. 50 words beside a swap were marked too, over 85 recordings.
The readers' clips: RetaSy/quranic_audio_dataset (no licence stated) and sobolev210/quran-recitation-errors (MIT). Both were
only listened to on the bench; nothing from them is in the app or the repository.

## Red at once, and the vowels (22 December, the owner's third report)

**Why a wrong word stayed black.** A word was judged only once the next one had been read. A reader who says a wrong word on purpose
and stops to look never reads the next one. The bench never stopped, so it never saw this. New test: 450 clips that end on a word, with
1.6 s of quiet and the microphone still open (`stopv.py`, `sbench.mjs`).

| The reader stops after | Before: red | Now: red | Delay after the voice stops |
| --- | --- | --- | --- |
| A different word (90) | 0% (of the first 68) | 76% | 0.4 s median, 0.5 s nine in ten |
| A word that sounds close (80) | not measured | 55% | 0.4 s, 0.5 s |
| A word left out, then the next (60) | not measured | 63% | 0.3 s, 0.5 s |
| The right word (150) | not measured | 0% | |
| Half of a right word (70) | not measured | 1% | |

- `pause`: after 0.32 s of silence (the model's own speech output) the last word is judged without waiting.
- `astray()`: sound after the last word that is not the word due, nor a word near it, is a wrong word. It needs two words in a row first.
- `hasty`: a word that is plainly wrong is called as it ends. Reading on, the red came 3.5 s after the word before it; now 2.6 s
  (slow professional recitation; the time holds the wrong word itself).
- A word the session closed on is not judged: moving to the next surah cut the last word short and marked 113:5:5 and 112:4:5.

**Why a changed vowel stayed black.** The last layers have learnt the text and write the vowel they expect. On changed vowels the last
layer had the vowel that was said in 35% inside a word and 21% at its end, the early one in 48% and 56%. A small network of ours reading
the fourth layer (`vowel.ts`) has it in 87% and 77%, on voices kept out of its training. The model's file is unchanged: `withLayer`
names one more output in memory, so nobody downloads it again.

| | Before | Now |
| --- | --- | --- |
| Changed vowel inside a word: marked | 13 of 32 | 20 of 32 |
| Changed vowel at the end of a word: marked | 5 of 74 | 35 of 74 |
| Professional words marked for a vowel | 0 of 2999 | 0 of 2999 |
| Unseen readers, words of clips labelled correct, marked for a vowel | 0 of 1325 | 3 of 1325 |

The "now" row uses the shipped network, which was trained on the right words of these voices (never on the changed ones). With each voice
kept out in turn, at about the same threshold, the shares were 0.58 to 0.71 inside and 0.52 to 0.59 at the end.
Trained on: right words from the nine professional reciters of the bench and sobolev210/quran-recitation-errors (MIT). Not on
RetaSy/quranic_audio_dataset, which states no licence: that set is the unseen test. The changed vowels are edited audio, not real slips.

**The bigger model** (`full`, 68 MB against 25) was measured on 168 clips: no better on swapped words (63% against 65%) or vowels, no
quicker to the place, and 1.5 times the computing. Not used.

**A quiet microphone** (the same 50 clips at a tenth and at 3% of their level): same words heard, place within 0.1 s.

## 23 December 2026: fewer false marks

The two thresholds for a wrong word went up (7.65 and 1.3 from 6.95 and 0.8). On correct clips wrong marks fell from 5 to 1 and
vowel marks from 3 to 2; on the second set of correct clips from 4 to 2; professional reciters have 1 in 2,999 words. The price:
swapped words that sound alike are caught 61% of the time (64% before), changed vowels 50 of 106 (55 before).

## 24 December 2026: ayahs that sound alike, recited whole

Fourteen passages of ayahs that open or end alike (24:41-44, 55:14-28, 77:15-28 and others), each by Alafasy, Husary, Minshawy and
Ghamadi (`tests/recite-alike.test.ts`, run in CI). No word passed over past the first ayah. Six false marks, all in Husary's slow
recitation and all of a vowel: 6:153:7, 24:41:5, 30:23:13, 55:18:4, 55:21:4, 55:28:4. The last rise of the threshold cost 5 of the
55 changed vowels it caught; another has not been tried, so they stand as a known limit.

## What it does not do

- About half of changed vowels are missed. A reader who stops drops the ending, so there is nothing to hear. It is set to stay
  silent when unsure, since a false red on the Quran is worse than a missed slip.
- The first vowel of an ayah's first word is not judged: joined to the ayah before, it is not said (نَسْتَعِينُ ٱهْدِنَا).
- A word before said again in place of the word due is taken as going back, not as a mistake.
- The vowels of the first word after the microphone opens are not judged: the Basmala before it can be taken for it.
- A dropped shadda is not marked. The engine's own check for it marked words read rightly on page 604 (113:1:1, 114:1:4, 114:3:2,
  112:1:3), so it is off.
- Letters mispronounced (ص as س) are mostly missed: 1 of 42 such clips was marked, for its vowel. Children, noise and the app on a phone are untested.
- Audio lost because a phone falls behind real time can read as a skipped word (seen only at 8 times real time).

Better tashkeel needs a model trained on learners' mistakes: a labelled set of real slips, then a fine-tune. That is a
project of its own and needs the owner's decision on whose voices are collected.
