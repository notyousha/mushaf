# Does it work with no internet?

24 December 2026. Yes, after the app has been opened once and, for listening, one 48 MB download. Shown in Chromium on Linux with the
server switched off. **Not yet shown on any real phone.**

✓ fully offline once opened, ◐ offline after a download, △ partly, ✗ needs internet, ? not tried there.

The iPhone and Android apps show the same pages through the phone's own browser engine. Where the table says ?, the same code works on the
web but nobody has switched the internet off on that kind of phone.

| Feature | iOS | Android | Web |
| --- | --- | --- | --- |
| The whole Quran, as large ayahs | ? | ? | ✓ |
| The printed Mushaf page and its fonts | ✗ | ✗ | ✗ |
| Uthmani text | ? | ? | ✓ |
| IndoPak script | ✗ | ✗ | ✗ |
| Tajweed colours | ✗ | ✗ | ✗ |
| Translations | ? | ? | ◐ |
| Meanings word by word | ✗ | ✗ | ✗ |
| Search | ? | ? | ✓ |
| Bookmarks | ? | ? | ✓ |
| Listening to a recitation, word tracking | ? | ? | ◐ |
| Mistake detection (beta) | ? | ? | ◐ |
| Tajweed judged | does not exist | does not exist | does not exist |
| Memorising | ? | ? | ◐ |
| Exams | ? | ? | ◐ |
| Progress | ? | ? | ✓ |
| Saved recordings | ? | ? | ◐ |
| Playing with the screen locked | ? | ? | ? |

## What was tried

`scripts/offline-proof.mjs`, run by the "Offline proof" workflow. Alafasy's al-Ikhlas plays into the microphone.

1. With internet: the app opens, and voice following is saved with the button in Settings.
2. The internet goes in the middle of a recitation: followed to the last word.
3. The server is stopped for good. The app is closed by force and opened again **ten times**. Each time: the page in 0.3 to 0.4 s, the
   listener ready in 1.1 to 1.4 s, 15 of 15 hidden words uncovered by the voice, none marked wrong.
4. All 604 pages are opened with no internet and held against the app's text word for word: 599 the same. The other five (1, 601 to 604) had been opened with internet just before, so
   the printed page itself was still on the device and was shown.
5. An exam with no internet: a question asked, the answer heard from the microphone, and marked 100%.

`scripts/offline-check.mjs`: a page never opened before, its translation, a saved surah playing, downloads pausing and refusing when the
phone is full.

## Questions

- **Download it, turn on Aeroplane Mode, read the whole Quran?** Yes if it was opened once with internet. As large ayahs, not as the
  printed page.
- **Start a new surah without internet?** Yes, after the 48 MB.
- **Does it really listen, know the words and find mistakes offline?** Yes. How well: RECITATION_MODEL_AUDIT.md.
- **Does the voice ever leave the phone?** No. OFFLINE_PRIVACY_REPORT.md.
- **On both iPhone and Android?** Not proven. OFFLINE_DEVICE_MATRIX.md.
- **What must be downloaded?** The app (by itself), and voice following, 48 MB, when asked. Recordings if wanted.
- **How much room?** 48 MB for voice following, a few more for the app and the text (not measured), and what the reader saves.
- **What remains?** The printed page offline needs a Quran Foundation developer account (owner), and a real iPhone and Android phone.
