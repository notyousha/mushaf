# What we may say

Evidence: `scripts/offline-proof.mjs` (Offline proof in CI), `scripts/offline-check.mjs`, RECITE_JUDGE.md. All of it is Chromium on a
Linux machine. **None of it is a real phone yet**, which is why most lines carry conditions.

| # | Claim | Verdict | Why |
| --- | --- | --- | --- |
| 1 | Read the entire Quran offline | VERIFIED WITH CONDITIONS | After one opening with internet. As large ayahs, not the printed page |
| 2 | Recite the Quran offline | VERIFIED WITH CONDITIONS | After a 48 MB download |
| 3 | Offline word-by-word tracking | VERIFIED WITH CONDITIONS | The same |
| 4 | Offline mistake detection | VERIFIED WITH CONDITIONS | The same, and it is in beta: it misses mistakes (RECITATION_MODEL_AUDIT.md) |
| 5 | Offline Tajweed correction | **INCORRECT** | The app does not judge tajweed at all. It shows tajweed colours, online |
| 6 | Memorise the Quran offline | VERIFIED WITH CONDITIONS | After the download |
| 7 | Hifz examinations offline | VERIFIED WITH CONDITIONS | In Chromium with the server gone: a question on al-Ikhlas asked, the answer heard and marked (`scripts/offline-proof.mjs`). No real phone |
| 8 | Downloaded Haramain recordings offline | VERIFIED WITH CONDITIONS | Those the reader saved |
| 9 | No internet required after installation | **INCORRECT** | The first opening needs it |
| 10 | No internet required after initial setup | VERIFIED WITH CONDITIONS | For what is marked A or B in OFFLINE_DEPENDENCY_MAP.md. Not live, not the printed page |
| 11 | Your recitation is processed on your device | VERIFIED | No request carried anything out while a voice was heard |
| 12 | Your voice never leaves your device | VERIFIED | The same. Say it only while there is no cloud listening |
| 13 | No account required | VERIFIED | There are no accounts |
| 14 | Completely free | VERIFIED | Nothing to buy |

## Words that are true

- "Read the whole Quran with no internet."
- "Recite with no internet. After one 48 MB download, the app follows you word by word on your own phone. Your voice stays there."
- "Mistake detection (beta) can point out missed and wrong words. It does not replace a teacher."
- "Save Makkah and Madinah recordings and hear them anywhere."

## Never say

- "The first" or "the only". Others offer it: [Itkan](https://apps.apple.com/app/id6779396282) and
  [Ilmify](https://apps.apple.com/app/id6764080227) advertise on-device checking,
  [Tasmee](https://central.sonatype.com/artifact/org.goldenquran/tasmee-engine) is an offline engine for other apps, and the engine we use
  is itself public. We have not tested any of them. [Tarteel](https://support.tarteel.ai/en/articles/16565147-troubleshooting-testing)
  says its own recognition runs on its servers.
- "Tajweed correction", "perfect", "as good as a teacher", or any percentage without the test it came from.
