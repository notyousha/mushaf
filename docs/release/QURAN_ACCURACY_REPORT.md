# The Quran's text, and what the app says about a recitation

## The text

| Check (runs on every change) | Result |
| --- | --- |
| Every Quran and translation file is byte for byte the pinned one | pass; the test is also proved to fail when one character changes |
| Every ayah against Tanzil's text, apart from the listed spelling variants of the printed mushaf | pass |
| 604 pages, 30 juz, 60 hizb, 240 quarters; each begins on an ayah printed there; each juz on the page of the printed Madinah mushaf | pass |
| The basmala above every surah but At-Tawbah and Al-Fatihah (where it is the first ayah) | pass |
| Pages drawn to the edge without a word cut or missing, 604 pages | runs in CI ("Page fit"): see the final report for the last result |

No Quranic text was written or changed by a model. Comparison works on a copy; what is shown is always the original.

## Following and judging a recitation (Beta)

Tried with real recordings by professional reciters, played into the same code the microphone feeds.

| Question | Result |
| --- | --- |
| Ayahs that look alike: 14 passages, 4 reciters, 456 ayahs (`tests/recite-alike.test.ts`) | no ayah lost, no word called missing after the first ayah |
| Of those 456, counted as read right | 448. Seven had a vowel marked wrongly, all in Al-Husary's slow teaching recitation; one was not counted |
| A word swapped for one that sounds alike, marked | about 61 in 100 |
| A word left out, marked | about 63 in 100 of 60 trials |
| A changed vowel, marked | 50 of 106, better inside a word than at its end |
| Right words of professionals marked for a vowel, on the bench | 0 of 2,999 |
| Right words of reciters it had never heard, marked | 3 of 1,325 |
| One letter said as another that is close (ص as س) | mostly **missed**: 1 of 42 |

The earlier mix-up in An-Nur (24:41 and 42, and ayahs that open alike) has its own passage in that test.

## What this means for a reader

- It finds roughly six in ten wrong or missing words and half of the changed vowels, and close letters hardly at all. **No mark does
  not mean no mistake.** It was set to stay silent when unsure. The app says Beta wherever it judges, says it can be wrong, and lets a
  reader take any mark back.
- So three right readings are three readings in which it heard no slip.
- A wrong mark would keep a verse open that was read well. Taking it back returns the count and leaves the history alone.
- Counting three right readings was checked with these recordings and with tests, **not with a person at a microphone.**

## Not tested

Children, women's voices, beginners, noise, a poor microphone, speed on a real phone. No scholar or teacher has reviewed it, and one
should before it loses the word Beta.
