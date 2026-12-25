# What only the owner can do

In this order.

1. **Try it on a real iPhone and a real Android phone.** PHYSICAL_DEVICE_TESTING.md, about 25 minutes each.
2. **Agree to push `master`.** Every Play user gets the new version then. Until then the Play app shows the old one. The same push mends the weekly refresh of the recordings list.
3. **Play Console:** upload `almauiza-2.0.0-26122401.aab` (on the laptop, in `mushaf-android/release`) to internal testing.
4. **App Store Connect:** make an API key and add it to the repository's secrets: IOS_RELEASE_CHECKLIST.md. Then a build can go to TestFlight.
5. **Accounts:** make a Supabase project and give its address and *publishable* key, never the secret one: AUTHENTICATION_SETUP.md.
6. **Quran Foundation:** the account exists. Keep it active: the printed pages may be kept for offline reading only while it is.
7. **A native Arabic reader** for the menus, the welcome and the store listing.
8. **A Quran teacher** to try Recite and Memorise before "mistake detection" is advertised.
9. **Back up the upload key.** It exists on one laptop. If it is lost, updates need Google's help.

- App Store privacy answers: say that audio goes to Apple's speech service for the one try in the welcome (iPhone only), not linked to the reader.
- Store pictures and films show 2.0: put them up together with the 2.0 update, not before. They are in Downloads, `Al-Mauiza Store Pictures`, with a guide to where each goes. The Google Play film goes on YouTube first (Unlisted, not made for kids, no adverts, embedding allowed).
- Play the films once with sound: nobody has listened to them yet.
- A spoken voice on the films needs an ElevenLabs key in `~/.elevenlabs-key` on the laptop, never in a chat.
