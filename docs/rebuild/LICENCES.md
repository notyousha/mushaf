# Licences

Every third-party asset the rebuilt app ships, or might ship, and its terms. Started 9 December 2026.

`NOTICES.md` at the repo root is the detailed record for everything shipped today (fonts, translations, layout, tajweed data, audio hosts, portraits). This file does not repeat it. It adds what the rebuild introduces, and tracks the items `NOTICES.md` leaves unresolved. The app must stay free while Tanzil content is in it.

## Shipped today, unresolved (from the audit)

| Item | Status | Action |
| --- | --- | --- |
| App icon, logo and opening: the gold ribbon and open book (owner's own artwork, 22 Dec 2026) with the name beside it | The owner's artwork, used as drawn. The letters are DM Serif Display and Cairo, both SIL OFL 1.1, rendered to pictures by `scripts/make-mauiza-art.py`; those font files are not shipped | None; OFL allows use in logos |
| 32 imam and reciter portraits | No recorded licence; shipped by your earlier decision (`NOTICES.md:161-199`). Since 10 Dec 2026 each is cut out onto warm white (`scripts/photos/`), 16 of them from a new source: see "Portrait sources" below | Your call; credits for the CC BY and CC BY-SA ones must be shown (credits screen) |
| Ad-Duri page images, `public/duri/` (78 MB) | Provenance unprovable (`NOTICES.md:40-60`); deployed but unreachable | Recommend not shipping them in the rebuild until provenance is known |
| `public/audio/burhaji-097.mp3` | Provenance unrecorded | Find the source or remove |
| `tarteel-ai/whisper-base-ar-quran` (listening check of recordings, `scripts/align/heard.py`) | Apache 2.0. Runs in CI only; not shipped, and none of its text is shown | None |
| `uabbas79/quran-phoneme-w2v-bert` at `4b1eb328` (second aligner, `scripts/align/second.py`), fine-tuned from `facebook/w2v-bert-2.0`; with its `quran_lattice.json.gz`, the sounds of each word by obadx/quran-transcript 0.7.1 | Model MIT, as its card says; the base model MIT; quran-transcript MIT, as the file itself says. The card names its training sets (obadx/muaalem-annotated-v3, tarteel-ai/tlog, fawazahmed0/quran-audio), whose own terms were not checked. Runs in CI only; not shipped, and none of its output is shown: only times come from it. Model card, 2 Jan 2027 | None |
| QUL recitation timings: Al-Budair (QUL 43, `timings-budair.json`) and Al-Juhani (QUL 162, `timings-juhany-hafs.json`; since 1 Jan 2027 with our own word times inside QUL's ayah starts), shipped; Fares Abbad (QUL 14, `timings-fares.json`, word) and Al-Ajmy (QUL 19, `timings-ajmy.json`, verse), imported 10 Dec 2026, not yet registered | QUL's own resource pages say **"Licence: Not yet confirmed"** for Budair, Juhani and Fares (checked 10 Dec 2026). Al-Ajmy's set is served by the QUL API but not listed on the resources site, so it has no licence statement at all. The audio itself is quranicaudio.com's, as before | Owner's call. Ask QUL (Tarteel) for terms covering all four, or ship only our own forced alignment for these reciters |
| quran.com API terms for the layout and `text_uthmani` | Not recorded (`NOTICES.md:37`) | Record before Phase 3 |
| Amiri fonts | `OFL.txt` lacks copyright lines | Add in Phase 1 |
| `NOTICES.md` lists six translations; five ship | Stale | Fix in Phase 1 |
| React Doctor 0.9.23 and Chrome DevTools for agents 1.17.0 (looking for slow code, 31 Dec 2026) | React Doctor: MIT with two added limits (not for training AI, not to be sold); Chrome DevTools: BSD-3-Clause. Run once in CI with their data collection off, never bundled into the app | None |
| axe-core 4.10 (accessibility checks in `scripts/testers.mjs`) | MPL-2.0, Deque. Installed only in CI (`npm i --no-save`), never bundled into the app | None; MPL-2.0 allows use as an unmodified tool |

## Candidates for the rebuild

| Asset | Licence | Checked | Use |
| --- | --- | --- | --- |
| Small pictures of the 604 pages `public/page-thumbs.bin` | Photographs of the app's own drawing of the QCF V4 pages (scripts/page-thumbs.mjs): the same King Fahd Complex terms as those fonts | 26 Dec 2026 | The reader's row of pages, 94 px wide |
| Frame round an ayah's number (`src/v2/Verses.tsx`) | Our own drawing, in the traditional style of a picture the owner sent on 29 Dec 2026; nothing traced or copied from a font | 29 Dec 2026 | Reader, ayah views |
| Home card photos `public/place-makkah.webp` (Kaaba at night through a marble arch, cropped on the Kaaba) and `public/place-madinah.webp` (Prophet's Mosque minarets and crescent) | **Unknown.** Supplied by the owner on 9 Dec; source and licence not yet confirmed. The Makkah photo may carry a photographer's credit near its foot | Not checked | Preview builds only until the owner confirms the source and licence (or swaps in licensed or own photos) |
| Tilawa v3 lite model weights (self-hosted at `recite/v3/models/`, fetched at build from the `models-v3` release until its author removed it, seen 29 Dec 2026; since then from our own release `models-1`, the same file by sha256, with its MIT licence and notices attached) | CC BY 4.0; credit "Tilawa (tilawa.dev)" and its training sources (listed in the SDK README: tlog CC BY 4.0, several MIT, CC0 and Apache-2.0 sets). Credited on `#/lab/recite` | Model card and README, 9 Dec | Recitation test page now; Recite later |
| WeSpeaker CAM++ LM voice model (`recite/v3/ear/campplus-lm.onnx`, 28 MB, fetched at build from `csukuangfj/speaker-embedding-models`, sha256-checked) | Code Apache-2.0. WeSpeaker says its weights follow their training set, VoxCeleb: CC BY 4.0. Credited in Settings, About, Recording credits | WeSpeaker `docs/pretrained.md`, 28 Dec 2026 | "Who is reciting?" |
| Reciter voice profiles (`public/ear/ears.bin`) | Ours: averages of that model's numbers over short clips of the recordings the app already plays. No sound can be got back from them | scripts/ear, 28 Dec 2026 | "Who is reciting?" |
| Vowel listener weights (`src/recite/vowel-weights.ts`, 41 KB), our own | Ours. Trained on outputs of the Tilawa v3 lite model (CC BY 4.0, credited above) for right words of nine professional reciters (Quran.com audio, listened to for training, not redistributed) and sobolev210/quran-recitation-errors (MIT). No recording or text is in the file. RetaSy/quranic_audio_dataset (no licence stated) was used only for testing | Trained 22 Dec | `docs/rebuild/RECITE_JUDGE.md` |
| Liquid Glass UI (`src/v2/liquid/`: `engine.ts`, `dom-snapshot.ts`, `glass-lens.tsx`), github.com/bilalgursen/liquid-glass at eb79ea7 | MIT, (c) 2026 Bilal Abdullah Gürşen | LICENSE file, 22 Dec | Lens on the switches and the player's scrubber; licence text shipped at `licences/liquid-glass.txt` |
| Tilawa SDK `@tilawa/core` 2.5.1 | MIT (package.json) | npm, 9 Dec | Same; telemetry wrapper never imported |
| Tilawa reference `ref-v3.json` (self-hosted) | MIT per its own `license` field; text "Tanzil Uthmani via quran-transcript 0.6.4", so Tanzil's terms apply too (verbatim, credited, app stays free). Used only for matching; never displayed | File header, 9 Dec | Same |
| HisnLabs tajweed-v2 | Apache-2.0 | Model card, 9 Dec | Tajweed Tiers 2 and 3 (Phase 6) |
| onnxruntime-web 1.30.0 (plain WASM build, self-hosted) | MIT | package.json, 9 Dec | Model runtime |
| Quran Foundation page data and fonts: QCF V4 tajweed page fonts (`verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p{n}.woff2`, KFGQPC, name table "All rights reserved"), IndoPak Nastaleeq v4.2.1, surah-names v1; page words from `api.qurancdn.com/api/qdc/verses/by_page` (mushaf 19 and 6) | Quran Foundation Developer Terms (read 10 Dec 2026): free; loading from the documented CDN at runtime is allowed; API content may be cached at most 1 week; fonts may be cached or bundled only with an active Developer Console account and a credit such as "Quran fonts provided by Quran Foundation"; never offered separately; a public repo or data file holding API data is redistribution | Terms and font guide in `quran/qf-api-docs`, 10 Dec | Mushaf reading (King Fahd, Tajweed, IndoPak scripts), kept on the phone since 24 Dec 2026, when the owner reported opening the Developer Console account (it must stay active): fonts for good, page data at most 7 days and renewed online every third day; credit shown in the page panel; nothing bundled or in this repo |
| Haramain daily prayers: the Haramain Platform of the Presidency of Religious Affairs (haramain.prh.gov.sa) | No reuse terms found on the site, 28 Dec 2026; the owner said that day that the app may use it | Their list of prayers is copied to a file a month (`scripts/prayers.mjs`); the videos play from their server, with credit and a link. haramain.info's recordings, which the owner says they refused, are no longer played or listed |
| Arabic texts of the Haramain khutbahs on Khutabaa Forum (khutabaa.com) | The site reserves all rights and states no licence to reuse. The owner said on 29 Dec 2026 that they have permission; the written permission itself has not been seen or filed here | Site footer and terms page 2, 29 Dec | None of its text is in the app yet. File the permission before a public release |
| Quran text of six more readings (Warsh, Qalun, Ad-Duri, As-Susi, Shu'bah, Al-Bazzi): King Fahd Complex releases, from https://github.com/quran-ws/quran-text (`data/mushaf`, 29 Dec 2026) | The Complex: free in websites, software and media, not for printing and importing for sale. Quran.ws' arrangement and word numbering: CC BY 4.0, attribution waived inside a product, asked for when republished as data | `data/readings/` made by `scripts/readings.py`, pinned in `tests/quran-integrity.test.ts` | Data from quran-text by Quran.ws, CC BY 4.0, arranged on our Hafs word places (modified: yes) |
| Fonts of the same six readings `public/fonts/readings/*.ttf` (KFGQPC Uthmanic Warsh, Qaloun, Sousi, Shubah and Bazzi v3.0, Douri v2.0), from the same repository, 29 Dec 2026 | King Fahd Complex end-user licence in each font's name table: free to use, copy and distribute; not to be sold, modified or converted | The files as they came, only renamed: keep them TTF, never subset or turn into WOFF2 | The Mushaf while a reciter of that reading plays |
| Khutbahs of the Haramain: sound, video, titles and Arabic transcripts, the Presidency (haramain.prh.gov.sa); English and Urdu of two of them written by a model | No terms found that cover reuse or translation, and no permission asked, 28 Dec 2026. The translations are unchecked | The owner asks the Presidency before release; "AI translation, not official" stays on screen; someone who knows Arabic reads both translations first |
| Usamah Abu Zaid, 114 surahs: IslamHouse's edition, streamed from its own server `d1.islamhouse.com/data/ar/ih_quran/osama-mohammed-abu-zeid` (the same files are on archive.org, `ddddddddddddddddd0403_2002`, but start 8 to 20 s late) | **No licence stated**; IslamHouse offers its recitations for free download and through a public API. Way2Quran's copy was not used: its terms (26 Nov 2026) allow streaming with a credit but forbid keeping copies, and the app saves surahs offline | Added 23 Dec 2026 at the owner's request. Every file measured; lengths fit their surahs |
| Khalifa Al-Tunaiji, 114 surahs: `cdn.mp3quran.net/audio/khalifa-tunaiji/r1`, with mp3quran's ayah timings (read 24, 114 of 114 passed) | **No licence stated**, as for our other mp3quran reciters | Added 23 Dec 2026 at the owner's request |
| Ahmad Issa Al-Maasrawi: Hafs from `cdn.mp3quran.net/audio/ahmad-masarawi/r1`; eighteen more riwayat from archive.org items `almasrawi-qiraat-*` (604 page files each), joined into surahs on the fly by our Worker (`worker/src/pages.js`), nothing stored or re-encoded | **No licence stated** on either. The archive.org set describes itself as his voice, compiled by riwayah and reviewed by Sheikh Abdulfattah Mustafa Haikal, so it is an edited compilation, not eighteen separate sittings | Added 23 Dec 2026 at the owner's request. Ishaq from Khalaf al-Ashir is not in the set: 19 of 20 riwayat. Surah starts found from speech transcripts, then cut in the pause; where a riwayah joins surahs without one (As-Susi, Hamzah) the cut is at the quietest point and may be a fraction of a second out |
| Abdullah Awad Al-Juhany, Hafs, 114 surahs: `cdn.mp3quran.net/audio/abdullah-juhani/r1` in place of quranicaudio.com's copy of the same recitation, whose channels cancel on one speaker | **No licence stated**, as for our other mp3quran reciters | Branch `words-player`, 1 Jan 2027; for the owner to see before release |
| Mahmoud Khalil Al-Husary, Warsh, Qalun and Ad-Duri: `cdn.mp3quran.net/audio/mahmoud-husary/r3`, `r5`, `r4` | **No licence stated**, as for our other mp3quran reciters | Added 23 Dec 2026 at the owner's request. With Hafs, these are the four he recorded |
| Tafsir from QuranEnc.com (Al-Mukhtasar in Arabic, French and Hindi; Al-Muyassar) | Their terms allow republishing unchanged with credit to the publisher and QuranEnc.com | Loaded when asked for, shown word for word, credited under every passage |
| Tafsir from the Quran Foundation (Ibn Kathir in Arabic, English and Urdu; As-Saadi, At-Tabari, Al-Qurtubi, Al-Baghawi; Ma'arif al-Qur'an) | Quran Foundation developer terms: runtime use, cached at most a week, no bundling | Loaded when asked for, cached under a week by the service worker, credited under every passage |
| Word-by-word meanings in the reader's Words view, from the Quran Foundation's API (`by_page`, word translations) | Quran Foundation developer terms: runtime use, credit, cached at most a week, no bundling | Loaded when the view is opened, credited in the settings card. Added 23 Dec 2026 |
| Surah band and reader icons (`src/v2/SuraHead.tsx`, `src/v2/reader/`) | Ours, drawn as SVG for this app | Added 23 Dec 2026 |
| Al-Juhany, Ad-Duri, At-Tahrim (66): `archive.org/details/066_20230430_202304`, streamed, not copied | **No licence stated** on the item; same standing as the other 113 surahs of this mushaf | Added 22 Dec 2026. Checked with the speech model: all words, Abu Amr reading at 66:5, same recording set as ours |
| Haramain Recordings (haramain.info) photographs, biographies and data: the 33 imams' and 41 muadhins' portraits (`public/haramain/`, WebP made by `scripts/imam-portraits.py`; the owner confirmed on 29 Dec 2026 that the biographies, portraits and weekly list of imams may be used), their names, biographies, facts and sources (`data/haramain.json`), the live feed `haramain.info/api/recent/` (recordings, adhan videos, the weekly schedule of imams) and `data/streams.json` (which YouTube stream is live), read by the Worker's `/haramain` route | No written licence on file. The biographies are in our own words since 23 December 2026 (`data/haramain-bios.json`: the same facts, checked date by date against the source) and cite their own sources (Presidency of Religious Affairs, SPA and others), linked on each page | 20 Dec 2026 | The Haramain pages (`#/2/haramain`, imams, muadhins, live), credited on every page |
| Portraits of nine Makkah imams (Bin Humaid, Usama Khayyat, Al-Sudais, Ghazzawi, Al-Muaiqly, Baleelah, Al-Juhany, Al-Turki, Al-Shamsan): stills from the prayers on the YouTube channel of the Presidency's agency for imams and muadhins (@Emam_moathen) | No reuse licence found, 29 Dec 2026; the owner chose this channel that day and said its pictures may be used; no written permission is filed here | Videos of 9 to 20 Rajab 1448, listed in the script | `public/haramain/imams/`, made by `scripts/imam-portraits.py`; not retouched or enlarged |
| Yasser Al-Dosari's portrait (`public/sheikh.jpg`, `public/haramain/imams/dosari-2.webp`, 640 px crops) | Supplied by the owner in chat; photographer and licence not stated | 22 Dec 2026 | Everywhere his face shows |
| Live streams and videos: the Saudi Broadcasting Authority's Quran (Makkah) and Sunnah (Madinah) YouTube channels; prayer and adhan videos on YouTube | YouTube's embedded player terms; embedded, never downloaded | 20 Dec 2026 | `youtube-nocookie.com` iframes on the Live page and on imam and muadhin pages; CSP `frame-src` admits only that host |
| mp3quran.net word timings (`api.mp3quran.net/v4/recitations/.../word-timings`), for twenty-seven recordings, held against our files by their sound, most of them streamed from its own folders | **No licence stated**; the API's own description says "UNLICENSED". Keyless, 600 requests a minute | Docs read 28 Dec 2026; the owner chose to use it the same day. Permission still to be asked | Fetched a surah at a time while listening, held in memory, never committed |
| mp3quran.net ayah timings (`www.mp3quran.net/api/v3/ayat_timing`), for nine reciters whose audio we stream from mp3quran's own folders | **No licence stated** on the site or API docs (searched 10 Dec 2026); the audio we already stream from mp3quran is in the same position. Contact: mp3quran.net@gmail.com | Validated per surah against our files' real durations (`scripts/check-mp3quran-timings.py`): 952 of 1,020 surahs kept | Fetched at runtime only, never committed to the repo; owner to confirm or ask mp3quran |
| Quran Foundation word timings and audio: QDC chapter recitations (`api.qurancdn.com/api/qdc/audio/reciters/{id}/audio_files?chapter={n}&segments=true`, ids 7 Mishary, 3 Sudais, 6 Husary, 9 Minshawi) and the files they name (`download.quranicaudio.com/qdc/...`) | Quran Foundation Developer Terms, as for `qf.ts` (row above): free, runtime loading from the documented API allowed, API content cached at most 1 week, a data file in a public repo would be redistribution | Checked 21 Dec 2026 per surah against each file's real length (`scripts/check-qdc-timings.py`): 337 of 456 surahs kept (Mishary 56, Sudais 92, Husary 96, Minshawi 93); the rest lack a word, run backwards or differ from the file by more than 1.5 s | Fetched at runtime only, held in memory, never committed. Played only as the separate `qdc-*` reciters ("the Quran.com recording" in their mushaf line), never attached to our own copies of these sheikhs. Not yet checked by ear |
| QPC V2 per-page glyph fonts (KFGQPC) | All rights reserved; free distribution, no modification (per `NOTICES.md`) | Not yet for V2 specifically | Phase 3 typography spike |
| QUL datasets (mutashabihat, word-by-word, segments, tajweed script) | Varies per author; QUL code is MIT | FAQ says check each author | Per dataset, before use |
| Figtree, Newsreader (UI and display type, `src/v2/fonts/`; replaced Instrument Sans and Serif on 10 Dec) | SIL OFL 1.1, The Figtree Project Authors and The Newsreader Project Authors; licence texts beside the files | Google Fonts, 10 Dec | 2.0 UI type, self-hosted, latin + latin-ext subsets |
| Cairo (Arabic names and headings, `src/v2/fonts/cairo-arabic.woff2`) | SIL OFL 1.1, The Cairo Project Authors; licence text beside the file | Google Fonts, 21 Dec | 2.0 Arabic names and headings, self-hosted, Arabic subset. Never Quran text |
| Photographs of the Kaaba and the Green Dome on Wikimedia Commons, and of the Makkah Gate on marefa.org | Looked at only | 21 Dec | Proportions and colours of the drawn scene (`src/v2/sceneGeometry.ts`). No photograph is shipped |
| UI Arabic: Amiri, IBM Plex Sans Arabic (already in `public/fonts/`) | SIL OFL 1.1 | Existing `OFL.txt` | Arabic labels |
| iPhone widget: Amiri Quran (`ios/Widget/AmiriQuran.ttf`, made from `public/fonts/amiri-quran-400-arabic.woff2`, letters unchanged) | SIL OFL 1.1 | Existing `OFL.txt` | The ayah and the Arabic surah name on the widget; the ayah's text is `data/quran-text.json`, byte for byte |
| Montreal Forced Aligner + `mfa-quran-hafs` | MFA MIT; model Apache-2.0 | Model card, 9 Dec | Offline alignment spike only, never shipped |

## Not usable

| Asset | Why |
| --- | --- |
| Muno459 zipformer and FastConformer Quran models | NPL-1.1: free apps only, no ads and no revenue of any kind, gated. Usable in principle while the app is free, but too restrictive to build on. |
| The Clear Quran (Khattab) | Exclusive licence held by Furqaan Institute |
| QuranMB.v1 as a tajweed test set | Mistakes were acted and ignore tajweed; data licence not stated |

## Portrait sources (10 Dec 2026)

Cut out with rembg (`birefnet-portrait`, MIT) by `.github/workflows/photos.yml` and installed at 640 px by `scripts/photos/install.py`. A cut-out is a modification, which CC BY and CC BY-SA allow with credit; CC BY-SA also asks that the changed image carry the same licence. The rest keep the app's original photo.

| Portrait | Source | Licence | Credit to show |
| --- | --- | --- | --- |
| Maher Al-Muaiqly | Commons `File:Maher_Al_Mueaqly.jpg` | CC BY-SA 3.0 | Uploader الشيخ هيثم الدخين |
| Bandar Baleela | Commons `File:Bandar_Baleela_(cropped).jpg` | CC BY-SA 3.0 | Uploader محبين يحيى الزعبي |
| Saad Al-Ghamdi | Commons `File:Saad_al_Ghamdi.jpg` | CC BY-SA 4.0 | Uploader الشيخ هيثم الدخين |
| Abdul Muhsin Al-Qasim | Commons `File:Abdul_Mohsin_Al-Qasim.jpg` | CC BY 4.0 | Uploader শেখ শরীফ |
| Ahmad Al-Hudhaify | Commons `File:Ahmad_Ali_al-Hudhaify_2.png` | CC BY 4.0 | Lectures from Al-Masjid Al-Haram |
| Badr Al-Turki | Commons `File:Photo_of_badr_al-turki_in_2023.jpg` | CC0 | None required |
| Ahmad bin Talib bin Humaid | Commons `File:أحمد_بن_طالب_(cropped).jpg` | CC0 | None required |
| Muhammad Siddiq Al-Minshawi | Commons `File:Al-Minshawi_1954.jpg` | Public domain | None required |
| Yasser Al-Dosari | Photo supplied by the owner, 10 Dec | Unknown | Owner to confirm |
| Abdullah Al-Qarafi | APP news article (app.com.pk, June 2026), itself a screenshot of another photo | None stated (all rights reserved) | Owner's call; the only licensed photo (Commons, CC BY 4.0) has a microphone across his beard |
| Mishary Al-Afasy, Salih Al-Maghamsi, Abdul Rahman Al-Ossi | Their own verified YouTube channel avatars | None stated | Owner's call |
| Salah Al-Budair, Muhammad Al-Luhaidan, Ali Jaber | Deezer artist images | None stated | Owner's call |
| Mahmoud Khalil Al-Husary | Commons `File:Hussary.jpg` | Public domain (as tagged) | None required |
| Ahmad Issa Al-Maasrawi | Way2Quran's reciter picture | **No licence stated**; the picture looks retouched | Replace when the owner has a better one |
| Abdul Basit Abdus-Samad | Commons `File:Abdel_Basit_Abdel_Samad_1955.png` (1955 radio magazine) | Public domain | None required |
| Ahmad Al-Ajmy | Commons `File:Ahmad_bin_Ali_Al-Ajmi.png` | CC BY-SA 3.0 | Uploader أحمد زين |
| Nasser Al-Qatami | Commons `File:صورة_شخصية_الشيخ_ناصر_القطامي.jpg` | CC BY-SA 4.0 | Ayman dhū alghiná |
| Raad Al-Kurdi | Commons `File:Raad_Mohammad_al_Kurdi.jpg` | CC BY-SA 4.0 | Uploader Raadalkurdy |
| Abdullah Al-Matroud | Commons `File:Abdullah_Al_Matroud.jpg` | Tagged CC BY-SA 4.0, but the file credits tvquran.com | Owner's call |
| Salah Bukhatir, Idrees Abkar, Khalid Al-Jileel, Abu Bakr Al-Shatri, Yasser Al-Qurashi, Fares Abbad | Deezer artist images (10 Dec), album-cover text cropped or painted out | None stated | Owner's call |
| Adel Al-Kalbani (22 Dec) | Commons `File:Kalbani.jpg` | CC BY-SA 3.0 | I3bdulghani |
| Salah Ba'uthman (22 Dec) | Commons `File:صلاح باعثمان.jpg` | CC BY-SA 4.0 | Salah.t.s |
| Mansour Al-Salimi, Hasan Bukhari, Mahmoud Ali Al-Banna (22 Dec) | Avatars of their YouTube channels (Al-Banna's official one; its artificial colour was removed) | None stated | Owner's call |
| Hani Ar-Rifai (22 Dec) | YouTube Music artist image | None stated | Owner's call |
| Abdulaziz Az-Zahrani (22 Dec) | Apple Music artist image, cropped | None stated | Owner's call |
| Usamah Abu Zaid (23 Dec) | Avatar of the YouTube channel in his name (`UC_vFedPVm_yXdKj11keS4PQ`) | None stated | Owner's call |
| Khalifa Al-Tunaiji (23 Dec) | Quran.com reciter portrait (`images/reciters/11`) | None stated | Owner's call |
| Ali As-Sudais | No photo found that is certainly him | n/a | His name stands in for it |

The credits that a licence asks for are shown in Settings, About, Photo credits (22 Dec).

## Reciter biographies (22 Dec 2026)

`data/bios.json`: short facts put in our own words from the source named on each (Wikipedia, Midad, Okaz, Al Eqtisadiah, podcast listings). Each page links its source. No text is copied.

## Khutbahs and duas of the Haramain (29 Dec 2026)

Titles, dates, topics, sheikhs' photos, sound and video: the Presidency of Religious Affairs, haramain.prh.gov.sa. They play from its site; only the interpreters' sound (Urdu and others) is copied, to our own server, on the owner's decision. No licence is stated there; used on the owner's decision, as with the daily prayers. The Eid khutbah's Arabic text is the Presidency's. The Arabic of 136468 and 132374 was written down by speech models and corrected by Claude, not by a person. Every translation is AI, checked by no one, and the screen says so. Verses in sentence view: Saheeh International and Junagarhi, from QuranEnc. The words of the Quran are not in these files, only which they are.

## Makkah and Madinah from above (1 January 2027)

`public/above-{makkah,madinah}-{dark,light}.webp` are our own drawing, the one that opens Home (`src/v2/above.ts`), drawn by `scripts/places.mjs`. The owner picked it over the ink paintings, which are gone.
