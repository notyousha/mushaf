# Al Mauiza for iPhone (native wrapper)

A thin native iOS app that shows the web app full-screen under a **real Apple
Liquid Glass** dock and now-playing bar. The whole Quran app still runs in the
web view; this shell exists only for the glass and animations that no web view
can draw, using the bridge already in `src/native/shell.ts`.

## What it does

- Loads the v2 app (`#/2`) in one `WKWebView`.
- Draws the five-tab dock (Home, Mushaf, Recite, Hifz, Library) and the
  now-playing bar in Liquid Glass; a tap navigates the web app.
- The web app hides its own dock and bar when it sees the native shell, and
  pushes the active tab and what is playing across the bridge.
- Grants the microphone to Recite.

`WebModel.startURL` points at the **preview** build for now. Change it to
`https://notyousha.github.io/mushaf/#/2` once v2 ships to production.

## Recommended: GitHub builds the .ipa, SideStore installs it (free, no Mac)

This is the cheapest path and keeps Apple credentials off every server.

1. **Build on GitHub.** The `iOS build` workflow (`.github/workflows/ios.yml`)
   runs on a macOS runner with Xcode 26, compiles the app, and uploads an
   **unsigned** `AlMauiza.ipa` as an artifact. It runs on any push that touches
   `ios/`. Download the artifact from the run's page.
2. **Install with SideStore** on the iPhone. SideStore signs the `.ipa` on the
   phone with a **free Apple ID** and re-signs it over WiFi before the 7-day
   limit, so you do not reinstall by hand each week.
   - One-time setup: follow https://sidestore.io — it needs a pairing file made
     once from a computer (its guide walks through it), then a free Apple ID.
   - After that: open the `.ipa` in SideStore and install. No Mac, no cable each
     time.

Because SideStore does the signing, the GitHub build carries no Apple ID and no
secrets. The free-account 7-day limit is handled by SideStore's background
refresh; a paid account ($99/yr) removes it and allows TestFlight instead.

## Alternative: build and install with xtool (no Mac)

xtool (https://xtool.sh) builds and signs iOS apps from Linux or Windows (WSL).
This laptop can't run it (see status above); use a machine with WSL or Linux and
several GB of free RAM.

1. **Toolchain.** Install WSL (`wsl --install`, Windows) and a Swift 6 toolchain
   from https://swift.org, plus `usbmuxd` (`sudo apt-get install usbmuxd`).
2. **xtool.** Follow https://xtool.sh/documentation/xtooldocs/installation-linux.
3. **iOS SDK.** `xtool setup` — it extracts the SDK from an Xcode `.xip` you
   download from Apple's developer site (a big download; no Mac needed to use it).
4. **Sign in.** `xtool auth` — use a **throwaway Apple ID**, as xtool advises.
   A free account works but the installed app **stops after 7 days** and must be
   reinstalled; a paid account ($99/yr) lasts a year and can use TestFlight.
5. **Connect the iPhone** over USB and hand it to WSL with `usbipd attach`.
6. **Build, sign, install** from this folder:
   ```
   cd ios
   xtool dev          # builds, signs and installs to the connected device
   ```
   Or `xtool build` then `xtool install <the .ipa>`.
7. On the iPhone, trust the profile: **Settings > General > VPN & Device
   Management**, then open Al Mauiza.

## Before the first build

- **Microphone.** Recite needs `NSMicrophoneUsageDescription` in the app's
  `Info.plist`, e.g. "Al Mauiza listens while you recite, on your device only."
  Add it the way the current xtool version wants (an `Info.plist` entry or a
  key in `xtool.yml`); check `xtool help` / the docs for the exact field.
- **Display name and icon.** Set the name to "Al Mauiza" and use the icons in
  `../store/` (`icon-512.png`). Wire these per the xtool version's config.
- **iOS 26.** `Package.swift` sets a 26.0 minimum, because the glass APIs
  (`.glassEffect`, `GlassEffectContainer`) are iOS 26 only.

## The alternative: cloud Mac + TestFlight

If xtool proves awkward, a GitHub Actions macOS runner (or any Mac) can open
this SwiftPM package, build it, and distribute through TestFlight. That needs an
Apple Developer account ($99/yr) and App Store Connect setup, but gives a build
that lasts and installs for anyone you invite.

## Files

| File | What it is |
| --- | --- |
| `xtool.yml` | xtool project (bundle id `com.almauiza.quran`, product `AlMauiza`). |
| `Package.swift` | SwiftPM package, iOS 26 minimum. |
| `Sources/AlMauiza/App.swift` | `@main` app. |
| `Sources/AlMauiza/RootView.swift` | Web view + the glass dock and now-playing bar. |
| `Sources/AlMauiza/WebModel.swift` | The web view, the bridge, navigation. |
| `Sources/AlMauiza/Model.swift` | Tabs, now-playing, the gold accent. |
