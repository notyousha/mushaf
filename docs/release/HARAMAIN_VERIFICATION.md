# Recordings check

24 December 2026, `node scripts/verify-hosts.mjs`. It asks the hosts what they hold and compares it with the app's own list. Every
line is in `hosts-check.json`.

| | |
| --- | --- |
| Surah recordings the app offers | 14,999 |
| Complete recordings (all 114 surahs) | 128 of 132 |
| Years of Taraweeh | Makkah 32 (1414 to 1447), Madinah 27 (1416 to 1447) |
| archive.org | 7,139 files in 65 items, **every one** there and of the exact size |
| Other hosts | 7,860 files; one in ten asked (786). All answered |
| One file offered as two different surahs or reciters | none |
| Sizes that had changed | 5 reciters. All five were then read in full and corrected (451 sizes) |

The five: Al-Dosari, Al-Qarafi, Al-Muhanna and one surah of Ash-Shuraim differed by a few hundred bytes to a few kilobytes, which is a
title tag. **Al-Bu'ayjan's publisher put all his files up again on 23 December 2026** at a lower rate. Set against
the new lengths of 23 surahs, the old sizes give one steady rate (226 to 263 kbit/s, and 129 for the short ones that were AAC), so
the lengths have not changed: the same recording, made smaller.

## Years left out on purpose

| Place | Year | Why |
| --- | --- | --- |
| Makkah | 1416 | Yusuf is missing from the item |
| Makkah | 1430 | twelve surahs do not fit their length |
| Madinah | 1415 | twenty surahs do not fit their length |
| Madinah | 1421, 1422, 1423 | the same sound as Makkah's of those years |
| Madinah | 1437 | the numbering is shifted |
| Madinah | 1443 | half the length of a full mushaf |

They stay out until a better source is found. Better a gap than a surah under the wrong name.

## Not checked

- Nine tenths of the files not on archive.org were not asked tonight; they belong to other people's servers.
- Nobody listened to 14,999 files. Right surah means right length for its text (checked when each was added). Which imam leads which
  part comes from the published lists.
- Permission: the app credits Haramain Recordings and the Saudi Broadcasting Authority and claims no permission. See
  `docs/rebuild/LICENCES.md`.
