# Speed

`scripts/perf.mjs` on GitHub's Linux machines, Chromium slowed to a mid-range phone, the build before this cycle (`8caaef5`) against
`8e39ca1`, in the same run. **Not a phone.** Read the difference, not the numbers.

| | Before | Now |
| --- | --- | --- |
| First thing drawn, first visit | 1112 ms | 1100 ms |
| Opening again | 1272 ms | 1160 ms |
| Listen, first time | 2532 ms | 1793 ms |
| Mushaf, first time | 710 ms | 581 ms |
| Next page | 250 ms | 214 ms |
| A year of the archive | 654 ms | 547 ms |
| Home | 321 ms | 273 ms |
| Search | 416 ms, 445 ms | 482 ms, 473 ms (**slower**) |
| Page held up while changing screen 32 times | 25.5 s | 20.3 s |
| From play to sound | 1084 ms | 519 ms |
| Memory after 30 more rounds | | 26 to 27 MB: does not grow |

First visit fetches 824 KB. The largest part is the list of recordings, needed at once.

Search is 28 to 66 ms slower on the slowed machine. The cause was not looked for.

Not measured: battery, heat, frames a second on a real screen, the iPhone shell.
