# What each part of the app needs

24 December 2026, branch `rebuild`. A: works with no internet as soon as the app has been opened once. B: works offline after something
is saved. C: needs the internet. D: needs our own server. E: needs an account.

| Part | Needs | Where it comes from |
| --- | --- | --- |
| The app itself, menus, English and Arabic | A | Service worker, on the first visit |
| All 604 pages of the Quran, as large ayahs | A | `data/mushaf-layout.json`, on the first visit |
| The printed page: King Fahd, Tajweed colours, IndoPak | **C** | Quran Foundation's font and word servers. Their terms do not let us keep them without a registered account (LICENCES.md) |
| Your translation | A | Fetched quietly 8 seconds after the first opening |
| The other translations and tafsir texts | B | Settings, Reading offline, Save all |
| Tafsir from the Quran Foundation | C, kept 6 days | Their terms allow a week |
| Search of surahs, ayahs, reciters | A | On the device |
| Bookmarks, reading place, streak, mistakes, Hifz progress | A | On the device only |
| Voice following (Recite, Memorise, exams) | B | 48 MB, once, from our own site. Asked for by the reader, or saved in Settings |
| Recitations | B | Each surah or reciter the reader saves; otherwise streamed |
| Makkah and Madinah prayer recordings | B or C | As above |
| Makkah and Madinah live | C | YouTube, Saudi Broadcasting Authority |
| Latest prayers, who leads | C, last answer kept | |
| Prayer times on Home | A | Worked out on the device |
| Photos of reciters | A once seen | |
| Anything of our own server | **none** | There is no D |
| Accounts, saving to the cloud | **none yet** | There is no E. See CLOUD_SYNC_REPORT.md |
