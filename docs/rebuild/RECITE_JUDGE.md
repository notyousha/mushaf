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

## What it does not do

- Most changed vowels are missed, the ending ones above all: a reader who stops drops them, and the model leans to the
  text it learnt. It is set to stay silent when unsure, since a false red on the Quran is worse than a missed slip.
- The vowels of the first word after the microphone opens are not judged: the Basmala before it can be taken for it.
- A dropped shadda is not marked. The engine's own check for it marked words read rightly on page 604 (113:1:1, 114:1:4, 114:3:2,
  112:1:3), so it is off.
- Everything above is professional recitation. Learners, children, noise and phone microphones are untested.
- Audio lost because a phone falls behind real time can read as a skipped word (seen only at 8 times real time).

Better tashkeel needs a model trained on learners' mistakes: a labelled set of real slips, then a fine-tune. That is a
project of its own and needs the owner's decision on whose voices are collected.
