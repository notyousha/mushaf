# Known issues, 25 December 2026

| | Weight |
| --- | --- |
| No real phone, and no person, has tried this version | **High** |
| With a recording playing, the page can end in the Linux build of Safari's engine, on test machines: 9 of 555 rounds on 24 December, 2 of 759 on the 25th, and three times inside the player during the button test (last in run 51768117106). It stops itself from inside its own library and gives no reason. **In Apple's own build of the engine, on Macs, it was not seen: 0 of 117 rounds of the two worst paths (run 51756427528), 0 of 416 of the others, and none in the whole button test (run 51766201098).** Not tried on an iPhone | Medium until tried on an iPhone |
| After moving through many long pages, Chromium on a test machine without a graphics chip stood still for up to 48 seconds, then went on. A real phone has the chip and should not, but none has been measured | Unknown until tried on an Android phone |
| Accounts and cloud saving do not exist: they need the owner's Supabase project | **High** if promised |
| The Play app still opens the old version until `master` is pushed | Owner's decision |
| Offline, the King Fahd pages open as printed once they are kept on the phone; the Tajweed and IndoPak prints still need internet and stand in as the app's own print | Low |
| Listening misses about half of wrong vowels, four in ten near-sounding words, and nearly all wrong letters. Marked beta | Medium |
| Al-Husary's drawn-out recitation gets a false vowel mark now and then; Abdul Basit's one at 24:36 | Low |
| Reciting another surah than the one open can light one word for a moment | Low |
| A cut 48 MB download starts again from the beginning | Low |
| Biographies are in English in the Arabic menus | Low |
| New Arabic phrases were written by a machine and need a native reader | Medium |
| Tips on each screen for first-time readers, asked for with the welcome, are not made | Low |
| The iPhone app opens the preview address. It must be changed to the real one **before the first public build**: what readers store belongs to the address, and would seem lost if it moved later | **High**, one line, after `master` |
