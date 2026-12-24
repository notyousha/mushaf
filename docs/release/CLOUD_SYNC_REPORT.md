# Cloud saving

**Not built.** It depends on the project described in `AUTHENTICATION_SETUP.md`. Nothing in the app says or suggests that
progress is saved online; the Me screen says it is kept on this phone only.

The part that decides whether syncing is safe already exists and is tested, because bringing in a copy uses it: two records of
one reader are joined field by field (`src/v2/me.ts`, `JOIN`). Finished pages, days and bookmarks are united; the later reading
position of a page wins; right readings of a mistake count together, but only those since the last slip on either phone; history
is never shortened. Tests: `tests/v2-me.test.ts`, `tests/v2-mistakes.test.ts`, `tests/v2-restore.test.ts`.

To be tested once it exists: two phones changing the same thing offline, a lost connection half way, an expired session, a
change of account, deletion.
