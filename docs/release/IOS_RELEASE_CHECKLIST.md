# iPhone release

State: **compiles unsigned on GitHub's Mac and runs in Apple's simulator.** There is no signed build and no archive: that needs the
owner's certificate. Never tried on a real iPhone.

| Item | State |
| --- | --- |
| Bundle id `com.almauiza.quran`, version 1.0 (1) | set; confirm that the id is registered to the owner's team |
| Built with Xcode 26 and the iOS 26 SDK (compulsory since 28 April 2026) | yes |
| Lowest iOS 26.0 | yes. Older iPhones cannot install it: the glass exists only from 26 |
| Icon 1024 px, no transparency | yes |
| Microphone sentence, background audio, encryption answer | set in `ios/project.yml` |
| Privacy manifest | `ios/Resources/PrivacyInfo.xcprivacy`: no tracking, nothing collected |
| Opens offline | bound to its own site (`WKAppBoundDomains`); to be proved on a phone |
| First opening with no internet | says so in both languages, with a button |
| Sign in with Apple | not added, because there is no sign-in yet |
| **Address it opens** | `WebModel.startURL` is the **preview**. Change it to `https://notyousha.github.io/mushaf/#/2` the day the new app goes to `master` |

## To make a signed build, with no Mac

1. Owner: App Store Connect, Users and Access, Integrations: make an API key (App Manager). Put its three values into GitHub as
   repository **secrets**. Never in a chat or a file.
2. A distribution certificate and profile: made on the runner with that key (`xcodebuild -allowProvisioningUpdates`).
3. A workflow started by hand archives, exports and uploads to TestFlight. It is not written yet: it cannot be tried without the key.
4. Internal TestFlight first, then the list in `PHYSICAL_DEVICE_TESTING.md`.

## What Apple may ask about

- **4.2, more than a website.** In its favour: native tab bar, playing bar, sliders and haptics, on-device listening, background
  audio, offline. It remains the greatest risk of refusal, because the content is a web view.
- **5.2, rights to recordings.** Have the sources ready (`docs/rebuild/LICENCES.md`). Live pictures are YouTube's own player.
- **Microphone.** The review notes explain it.
