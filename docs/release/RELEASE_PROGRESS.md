# Release progress

The brief is `OWNER_BRIEF.md` (word for word); the owner's earlier list is `../rebuild/FINAL.md`. The two agree except where noted under Decisions.
Branch `rebuild`. Restore point before this cycle: tag `before-final-cycle` (8caaef5). `master` (the live Play app) is never touched.

## State, by section of the brief

| § | What | State |
| --- | --- | --- |
| 01 | Pending work, live-page crash, preview | Done and live. Update again after each batch |
| 02 | Golden square; duplicate archive years | Done, seen in pictures (light, dark) |
| 03 | Bottom bar that shrinks with the player in it | Done on phones, seen in pictures |
| 04 | Full player, ⋯ menu, queue | Partly: queue and switching surah done. To check: remaining time, download, sleep, open page, drag to reorder |
| 05 | Accents gone, English and Arabic only | Done. The English and Arabic strings still need the full audit |
| 06 | Native Liquid Glass (iOS shell) | Written (`ios/`), waiting for its first Mac build and pictures |
| 07 | Android | Reminder, widget, shortcuts written; build failed on a lint rule, fixed, building again |
| 08 | Haptics | Web and iOS shell done. Never felt on a real phone |
| 09 | Eight personas | To do |
| 10 | Every control pressed | First run: 1,809 presses on six devices, one real fault (Safari, shared cover), fixed. Run again after each batch |
| 11 | Device matrix | 17 profiles in `scripts/testers.mjs`; flip phones to add |
| 12 | Design audit, screen by screen | To do |
| 13 | Quran accuracy | Look-alike ayahs: 14 passages by four reciters, no word missed; six false mistakes, all on Al-Husary |
| 14 | Haramain audit | 16 surahs added earlier; report to write |
| 15 | Break it on purpose | Code review found and fixed 20 faults; live failure tests to do |
| 16 | Performance | To measure |
| 17 | Security | Secret scan clean; dependency audit to do |
| 18, 19 | Ten graded cycles | 0 of 10 |
| 20, 21 | Accounts, cloud saving | Blocked for the server half: no backend exists, and making one needs the owner's account |
| 22, 23 | Production configuration, signing | To do; the upload key exists on the owner's laptop only |
| 24 | Privacy and store papers | Privacy page being made true to the new app |
| 25 | Full pass after accounts | After 20 |
| 26, 27, 28 | Listing, reports, morning report | To do |

## Decisions

- No separate release branch: `rebuild` already is one, and every check and the preview build from it.
- Reading an old backup file stays possible (brief §21), although the button to make one is gone from Me.

## Next

1. Results for 5ef0328: Check, Android build, iOS build and pictures, Phone testers, Ayahs alike.
2. The six false mistakes on Al-Husary.
3. Cycle 01.
