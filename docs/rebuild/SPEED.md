# Speed: making every recitation start at once

Measured 10 December 2026 from a laptop on home broadband (first 64 KB of al-Mulk, two runs each):

| Host | Redirect | First byte |
| --- | --- | --- |
| cdn.mp3quran.net | none | 0.15-0.25 s |
| download.quranicaudio.com | none | 0.15-0.32 s |
| server8.mp3quran.net | 1 (to cdn) | 0.20-0.49 s |
| Our Worker (mushaf-audio) | none | 0.38-0.68 s |
| archive.org | 1 (to its node) | 0.88-1.25 s |

Launch: the preview's main script was 1,044 KB (223 KB gzipped), the whole old app included, before #/2 could start.

## Done (10 Dec)

1. **#/2 no longer loads the old app.** `App.tsx` and its CSS are their own chunk, loaded only at the root.
2. **Audio hosts warmed at launch.** `preconnect` to the Worker, quranicaudio and mp3quran (DNS and TLS, 0.1-0.5 s, off the first tap). No `crossorigin`: the audio element fetches without CORS.
3. **archive.org redirect skipped after the first surah.** The node holding an item is learnt once (`src/player/directHost.ts`) and used for a day, with the redirecting URL as fallback. About 0.5 s saved per surah for Al-Afasy, As-Sudais, Al-Muaiqly, Baleela, Al-Budair and Ash-Shamsan.
4. **Continue is warm.** The Continue card's surah is loaded (metadata and first bytes) when the app opens, so the tap only has to play.

## Next, in order of what the listener feels

1. **Start on touch-down.** Begin `load()` on `pointerdown` and play on `click`: 80-150 ms back on every tap.
2. **Play before metadata.** `load()` waits for `loadedmetadata` before `play()`. For a streaming source with no fallback, calling `play()` straight after setting `src` lets the browser start the moment it can.
3. **Next surah ready.** In the last minute of a surah, warm the next one on a second element and swap at `ended`: no gap in follow-on listening, and no lock-screen flicker.
4. **First seconds cached.** Keep the first 512 KB of recently played and favourite surahs in the Cache API, served through the service worker as a range response. Starts with no network wait, and on a poor connection.
5. **Worker at the edge.** Have the Worker cache the first range of every file at Cloudflare's edge (owner's deploy). Today it relays each first request to the origin.
6. **Leave archive.org where a faster copy is the same recording.** Check each archive.org reciter against mp3quran and quranicaudio by duration.
7. **Smaller catalogue.** `catalog.json` is 0.9 MB with every URL written out; a template plus a byte-size array would cut it by about 80% and the parse with it.
8. **Fonts.** Subset Amiri Quran to the glyphs the mushaf uses; preload the one face the first screen needs.

Each step needs the iPhone to confirm: none of these can be timed from the laptop, which has no Safari.

## Done (22 Dec)

- Step 1, touch-down: a recording's host and first seconds are opened while the finger is still down (`data-warm`, `playTime.ts` `warm`). Data Saver turns it off.
- Step 3, part: the next surah is warmed 20 seconds before the end. The swap still goes through the one player, so a short gap is possible.
- The playing clock is outside the shell's state: a tick (four a second) redraws the bar and the ring, not the whole of Home.
- Home's pictures no longer compete with the app's code for the first load.
- Not measured on a phone: no figures are claimed.
