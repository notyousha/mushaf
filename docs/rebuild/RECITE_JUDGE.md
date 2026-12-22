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

## What it does not do

- Most changed vowels are missed, the ending ones above all: a reader who stops drops them, and the model leans to the
  text it learnt. It is set to stay silent when unsure, since a false red on the Quran is worse than a missed slip.
- The vowels of the first word after the microphone opens are not judged: the Basmala before it can be taken for it.
- A dropped shadda is not marked. The engine's own check for it marked words read rightly on page 604 (113:1:1, 114:1:4, 114:3:2,
  112:1:3), so it is off.
- Letters mispronounced (ص as س) are mostly missed: 1 of 42 such clips was marked, for its vowel. Children, noise and the app on a phone are untested.
- Audio lost because a phone falls behind real time can read as a skipped word (seen only at 8 times real time).

Better tashkeel needs a model trained on learners' mistakes: a labelled set of real slips, then a fine-tune. That is a
project of its own and needs the owner's decision on whose voices are collected.
