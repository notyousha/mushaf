# Release progress

The brief is `OWNER_BRIEF.md` (word for word); the owner's earlier list is `../rebuild/FINAL.md`. The two agree except where noted under Decisions.
Branch `rebuild`. Restore point before this cycle: tag `before-final-cycle` (8caaef5). `master` (the live Play app) is never touched.

## State, by section of the brief

| § | What | State |
| --- | --- | --- |
| 01 | Pending work, live-page crash, preview | Done and live. Update again after each batch |
| 02 | Golden square; duplicate archive years | Done, seen in pictures (light, dark) |
| 03 | Bottom bar that shrinks with the player in it | Done; seen on the web and in the iPhone simulator |
| 04 | Full player | Done on the web: remaining time, download and removal, sleep, repeat, voices, open the page, order what plays next, pull down to close. Lock screen, calls and Bluetooth need a real phone |
| 05 | Accents gone, English and Arabic only | Done |
| 06 | Native Liquid Glass (iOS shell) | Builds; genuine system glass seen in the simulator, light, dark and Arabic. Not on a real phone |
| 07 | Android | Reminder, widget and shortcuts pass on Android 10 and 15 emulators. The app opens the live site, which is still the old version |
| 08 | Haptics | Web and iOS shell done. Never felt on a real phone |
| 09 | Eight personas | Every errand done by all eight (05a0271); running again on the latest |
| 10 | Every control pressed | 1,809 presses, one real fault, fixed. Runs again on every change to it |
| 11 | Device matrix | 37 device profiles, no blockers (8e39ca1) |
| 12 | Design audit, screen by screen | To do |
| 13 | Quran accuracy | Look-alike ayahs: 14 passages by four reciters, no word missed after the first ayah; a few false vowel marks on Al-Husary |
| 14 | Haramain audit | 16 surahs added earlier; HARAMAIN_VERIFICATION.md |
| 15 | Break it on purpose | Six kinds: offline, server faults, full phone, no microphone, closed half way, hurried. Two real faults found and fixed |
| 16 | Performance | Six versions timed on one machine: no real change since the start of the cycle (an earlier "faster" was two different machines). Listening costs less than half the computing. Screens that miss their target are held by drawing without a graphics chip; needs a real phone |
| 17 | Security | Secret scan clean; nothing known against what ships (`npm audit --omit=dev`: 0) |
| 18, 19 | Ten graded cycles | To write up from the runs, with an independent review |
| 20 | Accounts, cloud saving | Blocked: no backend exists, and making one needs the owner's account |
| 21 | Backup | A copy can be saved or brought in under Settings, Your data; damaged files change nothing (tests). The synced version waits for 20 |
| 22, 23 | Production configuration, signing | To do; the upload key exists on the owner's laptop only |
| 24 | Privacy and store papers | Privacy page to be read through again |
| 25 | Full pass after accounts | After 20 |
| 26, 27, 28 | Listing, reports, morning report | Listing and most reports written; design audit, coverage, scores and the final report left |

Added by the owner on 24 December: mistakes are kept on the page until their verse has been read correctly three times, by itself or
with the page, with a history of all of them (Me, My mistakes); a new slip starts the count again. On real recitation 448 of 456 verses
were counted as read correctly. Mistake detection carries a Beta tag wherever it judges.

## Decisions

- No separate release branch: `rebuild` already is one, and every check and the preview build from it.
- Reading an old backup file stays possible (brief §21), although the button to make one is gone from Me.

## Next

1. Pictures of the mistakes screen; iPhone pictures of abbf4d2.
2. Independent review, then the graded cycles and the reports.
