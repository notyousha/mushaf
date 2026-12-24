# The final list (owner, 23 December 2026, night)

In his order. Tick a line only with a proof (a check, a picture, or a person who tried it). `master` still moves only on his word.

## A. Bugs and features
- [x] A gold (green) square stands behind the archive's rings on Listen, Makkah and Madinah.
- [x] Taraweeh archive: the grid of every year repeats what the slider does. Use the room for something useful.
- [x] Bottom bar: scrolled down, the playing surah shrinks into the bar between Home and Search; Home brings the full bar back. Ours, not a copy of his sample.
- [x] Player, full screen: the Makkah and Madinah scenes there too; a three-dot menu; a list to switch surah and choose what plays next.
- [ ] No JSON file for a backup. (Sign-in replaces it.)
- [x] Remove the accents gold, emerald, sapphire, rose. Later, perhaps.
- [x] Languages: English and Arabic only. Urdu, French and Hindi come back in a later update; a reader who had one must not be left broken.

## B. The nine steps
1. Finish what waits. 2. New-user testers. 3. Press everything. 4. Design pass. 5. Recite and Hifz accuracy.
6. Missing surahs. 7. Break it on purpose. 8. Speed. 9. Safety and code review. (`LAUNCH_AUDIT.md`)

## C. Store preparation
Secrets, debug logs, endpoints, unused files, offline and errors; ids, versions, icons, splash, permissions and their
wording, signing (Android upload key kept safe; iOS certificate and profile).

## D. Testers, at least ten rounds
Every kind of device (iPhone 17 Pro Max, iPhone Duo, flip phones and the rest). Each round: testers report and give a grade, the faults
are mended, and the next round begins. Until nothing is blocked, slow or in error.

## E. After that
- [ ] Sign in with Google (Play) and with Apple (App Store), so progress is kept. Email too, as agreed before.
- [x] Android: the features the web version could not have.
- [x] iPhone: Apple's own Liquid Glass, not the web imitation: the bottom bar, the Makkah/Madinah/Studio/Al Mau'iza pill, the
  theme, search and settings pill, the Mushaf's bars and buttons, surah selection, sliders. Apple's own motion and haptics.
- [ ] Vibration on both.

## Added by the owner, 23 December, late

- [x] Done within about twelve hours, without questions; carry on by itself after a pause.
- [ ] No Mac: the iPhone app is built and sent through free tools (GitHub's Mac runners, or xtool). Both developer accounts exist.
- [x] Real Apple Liquid Glass comes from the native shell (`ios/`), never from a web imitation.
- [ ] After sign-in and cloud saving are added, the whole test pass runs again (every button, every device, graded testers), not only the ten rounds before it.

## Where it stands, 24 December

Ticks: seen working in pictures or runs (`../release/FINAL_RELEASE_REPORT.md`), on browsers, emulators and the iPhone simulator, not on a phone.

Not ticked: sign-in and what follows it (needs the owner's Supabase project); an iPhone build sent out (needs an App Store Connect key);
vibration (built, never felt); and the backup file, which the later brief asked for (section 21), so it stays until accounts exist.
