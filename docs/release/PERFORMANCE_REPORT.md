# Speed

24 December 2026. All of this is Chromium on GitHub's Linux machines, which have **no graphics chip**: everything the app draws in 3D
(the scenes, the glass) is worked out by the processor. A phone draws it with its graphics chip, so these numbers are worse than a phone's
for drawing and better for the rest. **No real phone has been timed.**

## Corrected

An earlier version of this page said the app had become faster than before the final cycle. The two builds had been timed on two
different machines, and such machines differ by two or three times. Timed again, six versions taking turns on one machine
(`scripts/speed-history.mjs`), there is **no real difference**:

| ms, middle of three rounds, processor slowed four times | Before the cycle | Now |
| --- | --- | --- |
| Listen | 1010 | 879 |
| Mushaf page | 822 | 818 |
| Settings | 164 | 184 |
| A year of the archive | 376 | 409 |
| Search | 416 | 417 |
| Home | 509 | 518 |
| Page held while opening | 3569 | 3560 |

Everything added in the cycle cost nothing measurable, and nothing got quicker, except listening:

| | Before | Now | Better by |
| --- | --- | --- | --- |
| Computing for each second of voice, 48 kHz microphone, whole engine, owner's laptop | 1.11 s | 0.51 s | 54% |
| Of that, turning the sound to 16 kHz, four seconds of it | 1229 ms | 302 ms | 75% |

## Against the targets, machine at full speed, 10 Mbit line

| | Target | Middle | 95 in 100 | |
| --- | --- | --- | --- | --- |
| First opening, first thing drawn | 2000 ms | 1404 ms | | Met |
| First opening, largest thing drawn | 2000 ms | 2164 ms | | **Missed** |
| Opening again | 500 ms | 764 ms | | **Missed** |
| Opening with no internet, page of the Quran, from the installed copy | 500 ms | about 300 ms | 315 ms | Met |
| Me | 150 ms | 96 ms | 97 ms | Met |
| Home | 150 ms | 142 ms | 154 ms | Met, just |
| Settings | 150 ms | 152 ms | 159 ms | Missed, just |
| Search screen | 150 ms | 267 ms | 289 ms | **Missed** |
| A year of the archive | 150 ms | 290 ms | 299 ms | **Missed** |
| Listen | 150 ms | 454 ms | 466 ms | **Missed** |
| Next page | 150 ms | 18 ms | 66 ms | Met |
| A Mushaf page from another screen, print from the internet | 150 ms | 369 ms | 388 ms | **Missed** |
| Search, last letter to results | 200 ms | 88 ms | 102 ms | Met |
| From play to sound, streamed | | 220 ms | | |
| Tap to first change | 100 ms | not reliably measured | | Unknown |
| 60 or 120 pictures a second | | not measured | | Unknown |

Memory: 29 MB after 5 rounds of the tabs, 29 MB after 30 more.

## What holds the slow screens

A profile by function (`scripts/profile.mjs`). Of 3.0 s of work opening Listen on the slowed machine, 1.9 s is the glass being drawn
without a graphics chip, 0.9 s the browser itself, and about 0.2 s the app. Search: 2.3 of 2.6 s is the same. At rest on Home the app's
own code takes 40 ms of 2.5 s and the glass draws nothing.

So the misses above cannot be judged here. They need one real phone: PHYSICAL_DEVICE_TESTING.md.

Not measured: battery, heat, real taps, the iPhone shell.
