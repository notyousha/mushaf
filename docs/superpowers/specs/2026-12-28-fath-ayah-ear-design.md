# Fath, One Ayah Every Ramadan, Who is reciting (28 December 2026)

Asked for by the owner on 28 December 2026: all three, as far as they can go. Branch `fath`, from `rebuild`. Not on any preview or store yet.

## Fath (`#/2/fath`)

The reader recites from memory with the phone put away. Stuck, they hear the next word; still stuck, three; then the rest of the ayah (12 words at most).

- **Stuck** (`src/fath/stuck.ts`): quiet for 2, 3 or 5 seconds as chosen, longer at the end of an ayah, and longer still for a reader whose own pauses are long. Also: coming back twice to the same word in the middle of an ayah.
- **A slip** in a word is put right after 0.6 s of quiet, never over the reader's voice.
- **The voice** (`src/fath/prompter.ts`) is Sheikh Muhammad Barhaji's, cut to the word. He is the only sheikh we have with word times good enough to cut a single word and all 6,236 ayahs. The other Haramain recordings are timed well by the ayah only.
- The listener is given silence while the app speaks. Hold for 0.9 s to stop, because a pocket taps.
- If the voice cannot be had, the word is shown.
- Words helped with go to Mistakes.

## One Ayah, Every Ramadan (`#/2/ayah/<surah>/<ayah>`)

One ayah from each of 38 recorded Haramain Ramadans, one after another. From an ayah's menu on the page. Places in `public/ayah-years`, built by `scripts/build-ayah-years.mjs` from the alignment we had; an ayah whose timing was doubtful is left out (1,211 of about 222,000).

## Who is reciting (`#/2/who`)

A voice through the microphone or from a file. The phone makes a fingerprint of it (WeSpeaker CAM++, 28 MB, fetched once) and compares it with the men in `src/ear/ears.json`. No sound leaves the phone.

- It answers "Very likely", "Maybe", or that it does not know the voice. It never names a man it is unsure of without saying so.
- Error rates for exactly these voices and bars are printed by `scripts/ear/profiles.py` in the `Ear` workflow.
- "Room" in those tables is a simulated room and noise, not a phone held up in a mosque. Only the Makkah imams were tried on recordings from another source than their profile's.

## Known faults

- Barhaji's host answers 403 to data centres. The sound server then answers 502 wherever Cloudflare has not kept his link. This is older than Fath and touches his ordinary playback too. A fix means a new deploy of the live sound server: the owner's decision.
- Salah Al-Budair's Al-Kahf (`archive.org/download/Salah_Albudair_MP3_Quran/018.mp3`) is, by the detector, Abdul Bari Ath-Thubaiti: 0.8 against 0.2 in both clips tried. To be listened to before anything is changed.

## A source for more voices: mp3quran API v4 (looked at 28 December 2026)

`https://api.mp3quran.net/v4/`, no key, 600 requests a minute, open to browsers. 303 recordings of 247 reciters, 298 with ayah times and nearly all with word times. All 17 of our recordings that play from its server have word times there (tried on Al-Mulk).

- Against word times we already hold, on its own copies of the sheikhs: Fares Abbad 75 ms apart in the middle, 457 ms at the 90th percentile; Al-Husary 73 and 714 ms. Their copy and ours may be different cuts, so this is not yet its error.
- Its Barhaji is another recording or cut (600 ms apart) with an open, ranged file: a way for Fath's voice to stop depending on midad.com.
- No licence or terms of use found; its own description says "UNLICENSED". To be asked before any of its times are stored or shipped.
