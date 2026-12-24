# What happens to a reader's data on updating

| Kept data | Old app | New app |
| --- | --- | --- |
| Downloads, position, page records (IndexedDB `mushaf`) | used | same database and names, version raised, nothing dropped |
| Reciter ids (the keys of downloads) | used | unchanged |
| Weak ayahs (`v2-weak-ayahs`) | a count | kept as it is, and shown under My mistakes with no date, because none was stored |
| Mistakes (`v2-mistakes`) | not there | new: each slip with its date and words, right readings, dates put right |
| Saved copy from an older version | JSON | still brought in: joined with what is on the phone, never in place of it |

A file that is damaged, of another kind or over 5 MB changes nothing. If the phone fills up half way through bringing one in, what
was there before is put back.

Tests: `tests/v2-restore.test.ts`, `tests/v2-me.test.ts`, `tests/v2-mistakes.test.ts`, and the "storage full" and "closed half way"
runs of `scripts/breakit.mjs`.

**Not tested:** updating a real installed Play version over the air. Do that in internal testing before anyone else gets it: install
the current Play build, download a surah, update, and check that it is still there and plays offline.
