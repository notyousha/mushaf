# Licences

Every third-party asset the rebuilt app ships, or might ship, and its terms. Started 9 December 2026.

`NOTICES.md` at the repo root is the detailed record for everything shipped today (fonts, translations, layout, tajweed data, audio hosts, portraits). This file does not repeat it. It adds what the rebuild introduces, and tracks the items `NOTICES.md` leaves unresolved. The app must stay free while Tanzil content is in it.

## Shipped today, unresolved (from the audit)

| Item | Status | Action |
| --- | --- | --- |
| 32 imam and reciter portraits | No recorded licence; shipped by your earlier decision (`NOTICES.md:161-199`) | Your call; noted, not changed |
| Ad-Duri page images, `public/duri/` (78 MB) | Provenance unprovable (`NOTICES.md:40-60`); deployed but unreachable | Recommend not shipping them in the rebuild until provenance is known |
| `public/audio/burhaji-097.mp3` | Provenance unrecorded | Find the source or remove |
| quran.com API terms for the layout and `text_uthmani` | Not recorded (`NOTICES.md:37`) | Record before Phase 3 |
| Amiri fonts | `OFL.txt` lacks copyright lines | Add in Phase 1 |
| `NOTICES.md` lists six translations; five ship | Stale | Fix in Phase 1 |

## Candidates for the rebuild

| Asset | Licence | Checked | Use |
| --- | --- | --- | --- |
| Tilawa v3 model weights | CC BY 4.0; credit "Tilawa (tilawa.dev)" and its sources | Model card, 9 Dec | Recite prototype (Phase 5) |
| Tilawa SDK | MIT | Repo, 9 Dec | Same |
| HisnLabs tajweed-v2 | Apache-2.0 | Model card, 9 Dec | Tajweed Tiers 2 and 3 (Phase 6) |
| onnxruntime-web | MIT | Not yet | Model runtime |
| QPC V2 per-page glyph fonts (KFGQPC) | All rights reserved; free distribution, no modification (per `NOTICES.md`) | Not yet for V2 specifically | Phase 3 typography spike |
| QUL datasets (mutashabihat, word-by-word, segments, tajweed script) | Varies per author; QUL code is MIT | FAQ says check each author | Per dataset, before use |
| Instrument Sans, Instrument Serif (UI type, `src/v2/fonts/`) | SIL OFL 1.1, The Instrument Sans / Serif Project Authors; licence texts beside the files | Google Fonts, 9 Dec | 2.0 UI type, self-hosted, latin + latin-ext subsets |
| UI Arabic: Amiri, IBM Plex Sans Arabic (already in `public/fonts/`) | SIL OFL 1.1 | Existing `OFL.txt` | Arabic labels |
| Montreal Forced Aligner + `mfa-quran-hafs` | MFA MIT; model Apache-2.0 | Model card, 9 Dec | Offline alignment spike only, never shipped |

## Not usable

| Asset | Why |
| --- | --- |
| Muno459 zipformer and FastConformer Quran models | NPL-1.1: free apps only, no ads and no revenue of any kind, gated. Usable in principle while the app is free, but too restrictive to build on. |
| The Clear Quran (Khattab) | Exclusive licence held by Furqaan Institute |
| QuranMB.v1 as a tajweed test set | Mistakes were acted and ignore tajweed; data licence not stated |
