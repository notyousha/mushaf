# Android release

The package `com.almauiza.quran` is already on Play. It shows whatever `https://notyousha.github.io/mushaf/` serves, so **the new app
reaches readers when `master` is pushed**, not when a bundle is uploaded. The bundle brings the native parts: the daily reminder,
the widget, the shortcuts, the name.

| Item | State |
| --- | --- |
| Target API 36, lowest 24 | meets Play's rule (36 since 31 August 2026) |
| Upload key | on the owner's laptop only, unchanged. Back it up |
| App-signing key | held by Google. The upload key only proves who uploads; Google signs what phones install |
| Asset links | live, with both keys (checked 24 December 2026), so there is no address bar in the Play build |
| Permissions | notifications (asked when the reminder is switched on) and start after restart. No microphone permission of its own: Chrome asks |
| Emulators, Android 10 and 15 | reminder, notification, widget and four shortcuts pass; opens without a crash |
| Real phone | not done |

## Order

1. Owner agrees; `rebuild` goes to `master`. Every Play user then has the new app at their next opening.
2. Upload the signed bundle to **internal testing**, install over the present version, and run `PHYSICAL_DEVICE_TESTING.md`.
3. New listing texts and screenshots, together with it.
4. Data safety: still "no data collected". Notifications are now used; the answers in `store/LISTING.md` that say "no permissions"
   and "the app cannot hear you" are old.

To go back: push the tag of the old app to `master` again. Bundles cannot go back, only forward with a higher number.
