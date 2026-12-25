# Al Mau'iza: final release report

25 December 2026.

**In short.** The preview holds everything asked for that could be done without the owner. It passes every automatic check and scores
**84.5 of 100**, short of the target of 98. The missing points are mostly things nobody has tried yet: no real phone, no person and no
Quran teacher has used this version. It is ready for the owner and a few testers. It is not ready for the stores.

| | | |
| --- | --- | --- |
| 1 | Version | 2.0.0 (Android build 26122401 is older than this and must be made again only if the app file itself changes); the web preview is built from the commit below |
| 2 | Preview | https://notyousha.github.io/mushaf-preview/ |
| 3 | Commit tested | `e55f98c` on `rebuild`. Later commits hold only papers, test scripts and store films |
| 4 | Score | 84.5 of 100 |
| 5 | Cycles | Thirteen, below: the eleventh because the tenth turned up a crash, the twelfth and thirteenth for what the owner and a reviewer found after it |
| 6 | Screens | 19 addresses on 37 device profiles, and the welcome, player, sheets and exam on fewer |
| 7 | Presses | 1,727 controls pressed on six sizes in the last round (run 51768117106): one was too slow to press, on the smallest iPhone, and the Linux browser ended once. Six iPhone rounds of about 2,050 and Android rounds of about 1,795 came before it |
| 8 | Automatic tests passed | 822 |
| 9 | Failed | 0 (6 are skipped here: they need recordings and run in their own jobs) |
| 10 | Device profiles | 37, as browser windows of that size: DEVICE_TEST_MATRIX.md |
| 11 | Physical devices | **None** |
| 12 | Faults found | 90 kinds written down in BUGS_FIXED.md and KNOWN_ISSUES.md |
| 13 | Mended | 77, listed in BUGS_FIXED.md |
| 14 | Remaining | 13, listed in KNOWN_ISSUES.md; the heavy ones wait on the owner or on a real phone |
| 15 | Quran accuracy | All 604 pages opened offline: 599 match the app's text word for word, five were shown as the saved print. No word out of order in any view, either language, two browser engines. **Two serious faults were found and mended**, the first two below. No teacher has looked |
| 16 | Haramain recordings | HARAMAIN_VERIFICATION.md. Asked of the hosts, not listened to from end to end |
| 17 | Apple's Liquid Glass | Real system glass, seen in the iOS 26 simulator |
| 18 | Android | Reminder, widget and shortcuts pass on emulators (Android 10 and 15) |
| 19 | Sign-in | **Does not exist.** Needs the owner's Supabase project |
| 20 | Cloud saving | **Does not exist.** The same. A copy can be saved to a file |
| 21 | Speed | Listening costs less than half the computing. Screens are neither faster nor slower. Five targets missed on machines with no graphics chip: PERFORMANCE_REPORT.md |
| 22 | Security and privacy | No secret found in the repository; nothing known against what ships; no sound left the device while reciting |
| 23 | Android build | Signed, on the owner's laptop, not uploaded |
| 24 | iPhone build | Compiles and runs in the simulator. Not signed: needs a key from App Store Connect |
| 25 | Store papers | Listings in English and Arabic written, and pictures for phones, foldables, tablets and computers, the App Store pictures, two Google Play films and the English App Store preview made (the owner's Downloads folder). The Arabic App Store preview waits for a test Mac. Nothing entered in a store |
| 26 | For the owner | REMAINING_OWNER_ACTIONS.md |

## Four serious faults: two mended, one mended in part, one open

**1. Words in reverse.** From 23 to 24 December, on the preview only, the Arabic app showed the words of an ayah **in reverse order** in Large ayahs, the exam and the
welcome. Each word was right, their order was not. The printed page and the English app were not touched, nor was the Play app. The cause was
a style rule meant for menus. It passed every check of that day, because they compared the words and not their places. `scripts/order.mjs`
now measures the places on every change to the reading views.

**2. A small meem that is not in the Quran's text.** The stored text writes the staggered tanween in two parts, and the font drew both: 6,643
places showed a loose small meem, in Large ayahs, the exam, Mistakes, the player, tafsir and the welcome. The printed page was right. The font
now joins the two parts; no letter of the text was changed, and the other 70,786 words are drawn as before. A reviewer found it, after eleven
cycles had passed it. No reader of Arabic has looked at the mended words.

**3. Chrome's page could die: mended in part.** With a recording playing, opening or leaving the full player sometimes ended the page. The mini
player is no longer part of the slide between screens, which ended it there. An older Chromium (143) still did it once or twice on the way to
Listen; today's (161) did not in about 350 rounds.

**4. Safari's engine could die: open, and less likely to be real on an iPhone.** With a recording playing, the page ended in 9 of 555 rounds
on 24 December, 2 of 759 on the 25th, and three times inside the player during the button test, the last of them in the last round. The engine stops itself and gives no
reason. All of it was in the **Linux build** of that engine. In Apple's own build, on Macs, it was not seen: 0 of 117 rounds of the two worst
paths, 0 of 416 of the others, none in the whole button test. A Mac is not an iPhone, so the points stay off until it has been tried on one.

## What was run again on the last build

The automatic tests, the button test, the 37 device profiles, the iPhone bars and the crash rounds. The order of words is measured on every
change to the reading views. The 604 pages offline, the restarts, the hard listening, the simulated readers and the breaking on purpose were
last run on 24 December, on earlier builds.

## Scores

The first nine were given afterwards, from the results of those days, by the same hand that did the work; only the tenth had an independent
reviewer, who gave faults and not marks. The first column was marked down for every cycle in which the fault above stood, or in which nothing
measured the order of words. The second lost 1.5 in cycles one to ten, because the crash stood through all of them.

| Cycle | Build | Quran accuracy and trust /20 | Core functions /15 | Look and consistency /12 | Ease of use /10 | Speed /10 | Audio and offline /10 | Accessibility /6 | Arabic /5 | Security and privacy /7 | Ready for release /5 | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 Baseline | `8caaef5` | 10 | 10.5 | 9 | 7.5 | 6 | 7 | 4.5 | 2.5 | 6 | 1 | **64** |
| 02 Buttons and gestures | `d0f045e` | 10 | 11.5 | 9 | 8.5 | 6 | 7 | 4.5 | 2.5 | 6 | 1 | **66** |
| 03 Look, glass, movement | `3d45030` | 10 | 11.5 | 10 | 8.5 | 6 | 7 | 4.5 | 3 | 6 | 1.5 | **68** |
| 04 Arabic and accessibility | `3d45030` | 10 | 11.5 | 10 | 8.5 | 6 | 7 | 5 | 3 | 6 | 1.5 | **68.5** |
| 05 Quran, reciting, Hifz | `ada9ee8` | 11 | 12 | 10 | 8.5 | 6 | 7 | 5 | 3 | 6 | 1.5 | **70** |
| 06 Haramain and audio | `94ca889` | 11 | 12 | 10 | 8.5 | 6 | 7.5 | 5 | 3 | 6 | 2 | **71** |
| 07 Offline and recovery | `3bac3b2` | 11 | 12 | 10 | 8.5 | 6 | 8.5 | 5 | 3 | 6.5 | 2 | **72.5** |
| 08 Speed and memory | `ae16428` | 11 | 12 | 10 | 8.5 | 6 | 8.5 | 5 | 3 | 6.5 | 2 | **72.5** |
| 09 Readers and sizes | `7402228` | 11 | 12 | 10 | 9 | 6 | 8.5 | 5 | 3 | 6.5 | 2.5 | **73.5** |
| 10 Independent review, full run | `7781954` | 16 | 12.5 | 10.5 | 9 | 6 | 8.5 | 5 | 4 | 6.5 | 2.5 | **80.5** |
| 11 The Chrome crash, run again | `3b91825` | 16 | 13 | 10.5 | 9 | 6 | 8.5 | 5 | 4 | 6.5 | 2.5 | **81** |
| 12 Owner's notes, last run | `68814e3` | 18 | 13.5 | 10.5 | 9 | 6 | 8.5 | 5 | 4 | 6.5 | 2.5 | **83.5** |
| 13 The night of 25 December | `e55f98c` | 18 | 13.5 | 11 | 9 | 6 | 8.5 | 5 | 4 | 6.5 | 3 | **84.5** |

Where the last points are missing:

- Quran (2): no teacher or native reader has checked what is shown; false marks on right words, 24 in 12,393 heard in hard conditions.
- Speed (4): targets missed or not measurable without a phone.
- Core (1.5): the crash in Safari's engine, and nothing tried on a phone.
- Look (1) and ease (1): no person has tried it; three items open in DESIGN_AUDIT.md.
- Audio and offline (1.5): lock screen, calls, Bluetooth and iPhone storage never tried on a phone.
- Ready for release (2): no accounts, no signed iPhone build, nothing entered in a store.

## Recommendation

| | | Why |
| --- | --- | --- |
| Web preview | READY FOR INTERNAL TESTING | |
| Android | READY FOR INTERNAL TESTING | The signed file opens the live site. Testers see the new version only after `master` is pushed |
| iPhone | BLOCKED | No App Store Connect key, so no build can reach a phone. The address in the app must be the real one before any public build |
| Either store, public | BLOCKED | Real phones, a teacher's trial of mistake detection, and the owner's word on `master` |
