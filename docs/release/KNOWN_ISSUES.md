# Known issues, 24 December 2026

| | Weight |
| --- | --- |
| No real phone, and no person, has tried this version | **High** |
| With a recording playing, moving to Listen or to the Mushaf can end the page in Safari's engine: 9 of 555 rounds, in Linux's build of it on test machines. The engine stops itself on its main thread, from inside its own library, and gives no reason; leaving out the cover art, the reciters' faces or the dock did not end it, and with the slides off it was not seen in 214 rounds. Whether an iPhone does it is not known: try Listen on one with a surah playing (freeze runs 51626607702, 51630223627, 51633079957, 51636038645) | **High** until tried on an iPhone |
| Accounts and cloud saving do not exist: they need the owner's Supabase project | **High** if promised |
| The Play app still opens the old version until `master` is pushed | Owner's decision |
| The printed page (King Fahd, Tajweed, IndoPak) needs internet; offline the same page shows as large ayahs | Medium |
| Listening misses about half of wrong vowels, four in ten near-sounding words, and nearly all wrong letters. Marked beta | Medium |
| Al-Husary's drawn-out recitation gets a false vowel mark now and then; Abdul Basit's one at 24:36 | Low |
| Reciting another surah than the one open can light one word for a moment | Low |
| A cut 48 MB download starts again from the beginning | Low |
| Biographies are in English in the Arabic menus | Low |
| New Arabic phrases were written by a machine and need a native reader | Medium |
| Tips on each screen for first-time readers, asked for with the welcome, are not made | Low |
| The iPhone app opens the preview address. It must be changed to the real one **before the first public build**: what readers store belongs to the address, and would seem lost if it moved later | **High**, one line, after `master` |
