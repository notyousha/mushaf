# Al Mau'iza: final release report

24 December 2026.

**In short.** The preview holds everything asked for that could be done without the owner. It passes every automatic check and scores
**84 of 100**, short of the target of 98. The missing points are mostly things nobody has tried yet: no real phone, no person and no
Quran teacher has used this version. It is ready for the owner and a few testers. It is not ready for the stores.

| | | |
| --- | --- | --- |
| 1 | Version | 2.0.0 (Android build 26122401); the web preview is built from the commit below |
| 2 | Preview | https://notyousha.github.io/mushaf-preview/ |
| 3 | Commit tested | `7781954` on `rebuild`. Later commits hold only papers and test scripts |
| 4 | Score | 84 of 100 |
| 5 | Cycles | Ten, below |
| 6 | Screens | 19 addresses on 37 device profiles, and the welcome, player, sheets and exam on fewer |
| 7 | Presses | PRESSED controls pressed on six sizes, half of them in Arabic; no dead control, nothing fell over |
| 8 | Automatic tests passed | 796 |
| 9 | Failed | 0 (6 are skipped here: they need recordings and run in their own jobs) |
| 10 | Device profiles | 37, as browser windows of that size: DEVICE_TEST_MATRIX.md |
| 11 | Physical devices | **None** |
| 12 | Faults found | 32 kinds written down in BUGS_FIXED.md and KNOWN_ISSUES.md |
| 13 | Mended | 24, listed in BUGS_FIXED.md |
| 14 | Remaining | 12, listed in KNOWN_ISSUES.md; four weigh heavily, and all four wait on the owner |
| 15 | Quran accuracy | All 604 pages opened offline: 599 match the app's text word for word, five were shown as the saved print. No word out of order in any view, either language, two browser engines. **A serious fault was found and mended this night**, see below. No teacher has looked |
| 16 | Haramain recordings | HARAMAIN_VERIFICATION.md. Asked of the hosts, not listened to from end to end |
| 17 | Apple's Liquid Glass | Real system glass, seen in the iOS 26 simulator |
| 18 | Android | Reminder, widget and shortcuts pass on emulators (Android 10 and 15) |
| 19 | Sign-in | **Does not exist.** Needs the owner's Supabase project |
| 20 | Cloud saving | **Does not exist.** The same. A copy can be saved to a file |
| 21 | Speed | Listening costs less than half the computing. Screens are neither faster nor slower. Five targets missed on machines with no graphics chip: PERFORMANCE_REPORT.md |
| 22 | Security and privacy | No secret found in the repository; nothing known against what ships; no sound left the device while reciting |
| 23 | Android build | Signed, on the owner's laptop, not uploaded |
| 24 | iPhone build | Compiles and runs in the simulator. Not signed: needs a key from App Store Connect |
| 25 | Store papers | Listings in English and Arabic written, not entered. Store pictures not made |
| 26 | For the owner | REMAINING_OWNER_ACTIONS.md |

## The serious fault

From 23 to 24 December, on the preview only, the Arabic app showed the words of an ayah **in reverse order** in Large ayahs, the exam and the
welcome. Each word was right, their order was not. The printed page and the English app were not touched, nor was the Play app. The cause was
a style rule meant for menus. It passed every check of that day, because they compared the words and not their places. `scripts/order.mjs`
now measures the places on every change to the reading views.

## Scores

The first nine were given afterwards, from the results of those days, by the same hand that did the work; only the tenth had an independent
reviewer, who gave faults and not marks. The first column was marked down for every cycle in which the fault above stood, or in which nothing
measured the order of words.

| Cycle | Build | Quran accuracy and trust /20 | Core functions /15 | Look and consistency /12 | Ease of use /10 | Speed /10 | Audio and offline /10 | Accessibility /6 | Arabic /5 | Security and privacy /7 | Ready for release /5 | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 Baseline | `8caaef5` | 10 | 12 | 9 | 7.5 | 6 | 7 | 4.5 | 2.5 | 6 | 1 | **65.5** |
| 02 Buttons and gestures | `d0f045e` | 10 | 13 | 9 | 8.5 | 6 | 7 | 4.5 | 2.5 | 6 | 1 | **67.5** |
| 03 Look, glass, movement | `3d45030` | 10 | 13 | 10 | 8.5 | 6 | 7 | 4.5 | 3 | 6 | 1.5 | **69.5** |
| 04 Arabic and accessibility | `3d45030` | 10 | 13 | 10 | 8.5 | 6 | 7 | 5 | 3 | 6 | 1.5 | **70** |
| 05 Quran, reciting, Hifz | `ada9ee8` | 11 | 13.5 | 10 | 8.5 | 6 | 7 | 5 | 3 | 6 | 1.5 | **71.5** |
| 06 Haramain and audio | `94ca889` | 11 | 13.5 | 10 | 8.5 | 6 | 7.5 | 5 | 3 | 6 | 2 | **72.5** |
| 07 Offline and recovery | `3bac3b2` | 11 | 13.5 | 10 | 8.5 | 6 | 8.5 | 5 | 3 | 6.5 | 2 | **74** |
| 08 Speed and memory | `ae16428` | 11 | 13.5 | 10 | 8.5 | 6 | 8.5 | 5 | 3 | 6.5 | 2 | **74** |
| 09 Readers and sizes | `7402228` | 11 | 13.5 | 10 | 9 | 6 | 8.5 | 5 | 3 | 6.5 | 2.5 | **75** |
| 10 Independent review, full run | `7781954` | 18 | 14 | 10.5 | 9 | 6 | 8.5 | 5 | 4 | 6.5 | 2.5 | **84** |

Where the last points are missing:

- Quran (2): no teacher or native reader has checked what is shown; false marks on right words, 24 in 12,393 heard in hard conditions.
- Speed (4): targets missed or not measurable without a phone.
- Look (1.5) and ease (1): no person has tried it; three items open in DESIGN_AUDIT.md.
- Audio and offline (1.5): lock screen, calls, Bluetooth and iPhone storage never tried on a phone.
- Ready for release (2.5): no accounts, no signed iPhone build, no store pictures.

## Recommendation

| | | Why |
| --- | --- | --- |
| Web preview | READY FOR INTERNAL TESTING | |
| Android | READY FOR INTERNAL TESTING | The signed file opens the live site. Testers see the new version only after `master` is pushed |
| iPhone | BLOCKED | No App Store Connect key, so no build can reach a phone. The address in the app must be the real one before any public build |
| Either store, public | BLOCKED | Real phones, a teacher's trial of mistake detection, and the owner's word on `master` |
