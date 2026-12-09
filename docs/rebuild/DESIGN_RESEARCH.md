# Design research: Apple-quality patterns for 2.0

Written 9 December 2026. Read-only research; nothing here changes code. The owner has decided that the 2.0 screens match the prototype one to one (DECISIONS.md), so every item below is a refinement to that layout (sizes, behaviour, motion, ordering), not a new layout.

How to read this:

- Each recommendation ends with the source it came from. Numbers are only given where a source states them.
- **[unverified]** means the point comes from my own observation of the apps, a third-party inference, or a search summary I could not confirm on a primary page. Treat those as hypotheses to check on the iPhone.
- Apple gives sizes in points (pt). In iPhone Safari and in our TWA, 1 CSS px is 1 pt, so the values carry over directly.
- Where Apple's guidance conflicts with an owner decision, the owner decision wins and I say so.

## Sources

Short labels used below.

| Label | Source |
| --- | --- |
| MLG | WWDC25 *Meet Liquid Glass*: https://developer.apple.com/videos/play/wwdc2025/219/ |
| NDS | WWDC25 *Get to know the new design system*: https://developer.apple.com/videos/play/wwdc2025/356/ |
| SUI | WWDC25 *Build a SwiftUI app with the new design*: https://developer.apple.com/videos/play/wwdc2025/323/ |
| SPR | WWDC23 *Animate with springs*: https://developer.apple.com/videos/play/wwdc2023/10158/ |
| HIG-TAB | https://developer.apple.com/design/human-interface-guidelines/tab-bars |
| HIG-TYPE | https://developer.apple.com/design/human-interface-guidelines/typography |
| HIG-MAT | https://developer.apple.com/design/human-interface-guidelines/materials |
| HIG-SEARCH | https://developer.apple.com/design/human-interface-guidelines/searching |
| HIG-LAYOUT | https://developer.apple.com/design/human-interface-guidelines/layout |
| HIG-LIST | https://developer.apple.com/design/human-interface-guidelines/lists-and-tables |
| HIG-SHEET | https://developer.apple.com/design/human-interface-guidelines/sheets |
| HIG-NAV | https://developer.apple.com/design/human-interface-guidelines/navigation-bars |
| HIG-BTN | https://developer.apple.com/design/human-interface-guidelines/buttons |
| HIG-A11Y | https://developer.apple.com/design/human-interface-guidelines/accessibility |
| HIG-MOTION | https://developer.apple.com/design/human-interface-guidelines/motion |
| HIG-AUDIO | https://developer.apple.com/design/human-interface-guidelines/playing-audio |
| MS-BARS | MacStories iOS 26 review, tab bars: https://www.macstories.net/stories/ios-and-ipados-26-the-macstories-review/3 |
| MS-MUSIC | MacStories iOS 26 review, Music: https://www.macstories.net/stories/ios-and-ipados-26-the-macstories-review/15 |
| 9TO5-MINI | 9to5Mac, iOS 26.1 mini player swipe: https://9to5mac.com/2025/11/04/ios-26-1-gave-apple-music-convenient-new-trick/ |
| AM-ARTIST | Apple Music web artist page (section order checked on one artist): https://music.apple.com/us/artist/adele/262836961 |
| AM-IMG | Apple Music for Artists, artist image guidelines: https://artists.apple.com/support/88-artist-image-guidelines |
| POD-ART | Apple Podcasts, Full Page Show Art: https://podcasters.apple.com/support/5515-full-page-show-art-template |
| BOOKS | Apple Books themes (third-party, iOS 16 era, still the same panel per Apple Community threads): https://iphonelife.com/content/how-to-customize-themes-apple-books-app-iphone |
| SPOT | Spotify Community threads on the discography view: https://community.spotify.com/t5/Android/New-Discography-view-is-very-inconvenient/td-p/4840505 and https://community.spotify.com/t5/Your-Library/Artist-Discographies-No-Longer-In-Chronological-Order/m-p/6677262/highlight/true |
| TARTEEL | Tarteel engineering post on page rendering: https://tarteel.ai/blog/from-page-to-screen-rethinking-quran-rendering-for-the-digital-age/ |
| QAUDIO | Quran Audio by Quran.com, App Store listing and release notes: https://apps.apple.com/us/app/id6759504275 |
| AYAH | Ayah (iOS), App Store listing and release notes: https://apps.apple.com/gb/app/ayah-quran-app/id706037876 |
| QCOM | Quran.com product updates: https://quran.com/product-updates |

No Quran or Islamic app appears among the 2026 Apple Design Award winners I could see, and I found no App of the Day feature for one (https://www.apple.com/ca/newsroom/2026/06/apple-reveals-winners-of-the-2026-apple-design-awards/). I did not check the full 2025 or 2026 finalist lists. Muslim Pro and Athan Pro had no design write-ups worth citing; I left them out rather than guess.

## Foundations (apply to every screen)

1. **Type scale.** Use Apple's default Dynamic Type sizes as the scale for Instrument Sans, size/leading in pt: Large Title 34/41, Title 1 28/34, Title 2 22/28, Title 3 20/25, Headline 17/22 semibold, Body 17/22, Callout 16/21, Subhead 15/20, Footnote 13/18, Caption 1 12/16, Caption 2 11/13. Body default is 17 pt and the minimum is 11 pt on iOS. Source: HIG-TYPE ("Large (default)" table).
2. **Weights.** Apple says to avoid Ultralight, Thin and Light, and that a custom font with a thin weight should run larger than the recommended sizes. Instrument Serif ships in one regular weight with fine strokes, so keep it to display sizes (Title 1 and Large Title) and use Instrument Sans for everything at Headline and below. Alerts and onboarding text in iOS 26 are bolder and left-aligned. Source: HIG-TYPE, NDS.
3. **Concentric corners.** Three shape types only: fixed radius; capsule (radius = half the height); concentric (radius = parent radius minus padding). Artwork inside a card should be concentric with the card. Watch for corners that look "pinched or flared". On iPhone, floating controls near the screen edge are capsules with extra margin. Source: NDS.
4. **Glass only on the navigation layer.** Tab bar, top controls, mini player, sheets. No glass on cards, rows or grids; use solid or standard-material surfaces in the content layer. Never glass on glass: things placed on glass use fills and vibrancy. The one HIG exception is a transient interactive element (slider, toggle) that turns to glass while touched. Source: MLG, HIG-MAT.
5. **Regular versus clear glass.** Regular is the default. Clear only over media (photos, artwork) and then with a dark dimming layer of **35% opacity** when the media is bright; no dimming needed when it is already dark. Never mix the two. Source: HIG-MAT, MLG.
6. **Tint sparingly.** Tint only the primary action on a screen; "when every element is tinted, nothing stands out". Put colour in the content (artwork, photos), not in the bars. If content is colourful, keep the tab bar monochrome. Source: MLG, HIG-TAB.
7. **Scroll edge effect instead of dividers.** A soft blur-and-fade under floating bars, one per view, never stacked, and only where there is floating UI. Remove any dark gradients or solid backgrounds behind bar items because they fight the effect. Source: NDS, SUI.
8. **Touch and contrast.** Hit region at least 44x44 pt. Text up to 17 pt needs 4.5:1 contrast; 18 pt and above, or bold text, needs 3:1. Check the cream accent and secondary greys on `#0a0c10` against these. Source: HIG-BTN, HIG-A11Y.
9. **Springs.** Pick a duration first, then bounce. Bounce 0 is the general-purpose default; 0.15 feels brisk; 0.3 is noticeably bouncy; Apple warns against going above about 0.4 for UI. Carry gesture velocity into the spring so it continues from the finger, and retarget mid-flight with the current velocity. Act on the perceptual duration, not the settling time. This agrees with the owner's decision of damping ratio 1, response 0.4 s for the tab lens. Source: SPR, DECISIONS.md.
10. **Accessibility settings.** Reduce Transparency makes glass frostier; Increase Contrast makes elements mostly black or white with a contrasting border; Reduce Motion lowers effect intensity and removes elasticity. On the web map these to `prefers-reduced-transparency`, `prefers-contrast: more` and `prefers-reduced-motion`. Source: MLG, HIG-A11Y.
11. **Glass motion vocabulary.** Glass materialises by ramping lensing up, not by fading opacity; it flexes and brightens on touch; it lifts into glass while pressed and is quiet at rest; one shape morphs into the next (button into menu); larger glass reads thicker (deeper shadow, stronger lensing, softer scatter). Shadows get stronger over text and weaker over plain light backgrounds. Source: MLG.

## Tab bar and app shell

1. **Floating capsule, five tabs or fewer, single-word labels, filled icons.** Do not hide or disable a tab when its content is empty; show the empty tab and explain why. Keep the bar visible across pushed pages; only a modal (the full player, a full-screen Mushaf) may cover it. Source: HIG-TAB.
2. **Search is its own circle at the trailing end of the bar**, separate from the tab capsule, and stays visible when the bar minimises. Source: HIG-TAB, NDS, MS-BARS.
3. **Minimise on scroll down.** The bar collapses to the current tab as a small circle, the mini player slides down inline beside it, and search stays as its own circle. Apple's HIG says it expands again when you tap a tab or scroll to the top; the SwiftUI session says it re-expands when you scroll the other way. Implement re-expand on scroll up and on tap, and only respond to user scrolls (our November lesson). Source: HIG-TAB, SUI, MS-BARS.
4. **Discoverability cost.** MacStories found the collapsed bar hard to discover and noted it adds a tap. Consider minimising only on long content pages (Library grid, Ramadan list, Person page) and not on Home. Source: MS-BARS. [judgement]
5. **Selection lens.** On long-press the selected-tab highlight becomes a glass "selection bubble" with lensing and slight chromatic aberration, and you can drag across tabs, including from the minimised state. Source: MS-BARS.

## Home

1. **Greeting as a left-aligned Large Title (34/41)** that hands over to a 17 pt inline title as you scroll and returns at the top. Apple's iOS 26 type is left-aligned. Source: HIG-NAV, NDS, HIG-TYPE.
2. **Resume card is content, not glass.** Solid or standard-material surface, one tinted primary action (Resume) and nothing else tinted. Source: HIG-MAT, MLG.
3. **The Haramain cards: concentric radii.** If the card has radius R and padding p, any inner image or chip uses R - p; the play control on the card is a capsule. Source: NDS.
4. **Studio reciter tiles as a horizontal shelf with a "See all" into the full grid.** Apple recommends scrollable sections for media apps as progressive disclosure. Source: HIG-LAYOUT.
5. **Mini player in the tab bar accessory slot**, persistent across tabs; swipe left for next, right for previous, each with a small haptic, in both expanded and minimised states. iPhone Safari has no web vibration API, so on the iPhone the swipe works without the haptic; on Android TWA `navigator.vibrate` works. Source: HIG-TAB, SUI, 9TO5-MINI. [haptic availability unverified on our TWA build]
6. **Pins.** Apple Music lets people pin any artist, album or playlist to the top of Library (limit six, which MacStories wanted raised). Pinning favourite imams or Ramadans to the top of Home or Library fits the same habit. Source: MS-MUSIC.

## Library (Makkah | Madinah | Studio)

1. **Remember the selected segment and sort.** Spotify users complained loudly when the discography filter reset to "All" on every visit and when releases stopped being chronological. Persist the segment per session and keep year order strict (newest first, or a visible toggle). Source: SPOT.
2. **Year cards: two lines under the tile, title then year**, as Apple Music shows title and year under album tiles. For us: "2019" as the title, "1440 AH" as the second line in Subhead or Footnote. Do not put text inside the artwork. Source: AM-ARTIST, AM-IMG.
3. **Imam photo strip.** Square source photos cropped by a guide that keeps the face (eyebrows to lips) inside the safe area, no text or logos in the image, at least 800x800 px source and 2400x2400 preferred. Respect the owner's Settings switch to hide photos. Source: AM-IMG, DECISIONS.md.
4. **The grid is flat.** No glass on grid cards; let the top bar and scroll edge effect separate controls from content. Source: HIG-MAT, NDS.
5. **Empty segment.** If a segment has nothing (for example Studio offline), keep the segment and explain, rather than hiding it. Source: HIG-TAB (same principle as tabs).

## Ramadan page (114 surahs)

1. **Hero with background extension.** Mirror and blur the year's cover under the top bar and status area so the artwork reaches the screen edge without cropping its content; keep text and controls layered above it. Source: SUI, HIG-LAYOUT.
2. **Row anatomy, text first and short.** Leading surah number, surah name (Arabic and English), the imam as the secondary line, duration trailing. A disclosure chevron only if the row navigates; an info button only for details, never for navigation. No alphabet index on the trailing edge, because it collides with trailing controls. Source: HIG-LIST.
3. **Rows at least 44 pt tall** (whole row tappable), and allow two lines when Dynamic Type grows instead of truncating. Source: HIG-BTN, HIG-TYPE.
4. **One tinted primary action** at the top (play from Al-Fatiha or resume), everything else untinted. Source: MLG.
5. **Playing row state** with a real playing indicator that only animates while audio is actually playing. Source: HIG-MOTION, GLASS_STUDY.md rule 10.

## Person page

1. **Section order modelled on Apple Music's artist page**, which runs Top Songs, Albums (tile: title + year), Singles & EPs, Live Albums, then related artists. For us: Studio recordings, then Ramadans led (tile: year + AH), then imams they led with. Each section a shelf with "See all". Source: AM-ARTIST, HIG-LAYOUT.
2. **Hero photo full-bleed with the name as a Large Title over the lower leading corner**, collapsing into the inline title on scroll. Keep the photo itself free of text. Source: AM-IMG, HIG-NAV. [hero layout is my observation of Apple Music and Spotify, unverified against a spec]
3. **Clear glass on photo controls** (back, share) only with the 35% dimming layer when the photo is bright. Source: HIG-MAT.
4. **Strict chronological order for Ramadans led.** Source: SPOT.
5. **Background colour from the photo.** Apple Podcasts appears to take its show-page background from the artwork; one podcast host inferred it samples a point halfway down the left edge. Useful idea, but unverified; if used, derive one muted colour and keep text contrast at 4.5:1. Source: https://libsyn.com/blog/?p=9738 [unverified], HIG-A11Y.

## Search

1. **Search tab at the trailing end; selecting it turns the tab bar into a search field at the bottom**, which rises above the keyboard when focused. Source: SUI, MS-BARS, NDS.
2. **One place to search everything** (names, years, mosques, surahs), which matches the owner's structure decision. Source: HIG-SEARCH, DECISIONS.md.
3. **Show scope in the placeholder**, for example "Imams, years, surahs". Source: HIG-SEARCH.
4. **Recent searches and suggestions before typing, with a way to clear history.** Source: HIG-SEARCH.
5. **Group results by type** (People, Ramadans, Surahs) with short shelves, rows following the Ramadan row anatomy above. Source: HIG-LIST. [grouping is my recommendation, not an Apple rule]

## Full-screen player and mini player

1. **One element grows.** Mini player morphs into the full player (zoom transition from its source), never a cross-fade between two elements; bars beneath leave so there is no glass on glass. Source: SUI, MLG, GLASS_STUDY.md rules 6 and 7.
2. **Mini player behaviour:** expanded above the tab bar, inline beside the minimised bar, swipe to change track in both states. Source: SUI, HIG-TAB, 9TO5-MINI.
3. **Controls over artwork use clear glass plus dimming** (35% when bright), with bold, bright glyphs, since clear glass only works with bold bright content on top. Source: MLG, HIG-MAT.
4. **Features the best Quran audio app ships:** speed including 0.75x, repeat a verse or range, sleep or listening timer, word-level sync only where timings exist, and restoring the last reciter, surah and position after the app is closed (Quran Audio fixed exactly this in 1.6.1). Ayah remembers the last chosen speed and shows the repeat count. Source: QAUDIO, AYAH.
5. **Do not repurpose hardware or lock-screen controls**; next and previous mean the next and previous recording. Pause when headphones disconnect. Source: HIG-AUDIO.
6. **Scrubber springs** with bounce 0, velocity carried from the drag. Source: SPR.

## Mushaf reading page

1. **Size the page from the available height**, after bars and margins, and clamp between aspect-ratio bounds so the page is never stretched too wide or given excessive line spacing. Tarteel found that shrinking the font to make a line fit "degraded readability". Our page is a printed page, so scale it as a unit and never reflow it. Source: TARTEEL (no numeric bounds given).
2. **Reading is a full-screen mode.** The tab bar is allowed to leave here because it behaves like a modal; tap the page to bring controls back (Apple Books shows the reading menu after a tap on the page, bottom right). Only user scrolls hide bars. Source: HIG-TAB, BOOKS, GLASS_STUDY.md rule 11.
3. **Paper colours in a nonmodal sheet**, like Apple Books' Themes & Settings: a medium-detent sheet with a grabber, six tiles that each preview the real paper colour, live changes visible on the page behind the sheet, and the choice applied to every page. Partial-height sheets are inset glass; at full height they become opaque and meet the screen edge. Source: HIG-SHEET, SUI, BOOKS.
4. **Bars adapt to the paper.** Small glass bars flip between light and dark with what is behind them; glyphs flip for contrast. On White, Cream and Gold the bars go light; on Dark and Black they go dark, with a subtle dimming in the scroll edge effect instead of a blur. Drive this from the known paper theme rather than live sampling. Source: MLG, GLASS_STUDY.md rule 3.
5. **The recited-word bubble** is content-layer glass, which Apple normally forbids; it is defensible only because it is transient and tied to playback, like Apple's slider exception. Keep it the only glass on the page, and under Reduce Motion move it without the elastic stretch. Source: HIG-MAT, MLG.
6. **Landscape and direction.** Ayah (which now ships Liquid Glass on iOS 26) shows page direction by the position of the page number, and in two-page landscape shows the surah name and page number. Source: AYAH.

## Recite and Hifz

1. **The mic pill is one glass element that morphs** from its toolbar button into the listening pill and back, grouped with any neighbouring glass so they share sampling. It brightens from within on touch. Source: SUI, MLG.
2. **Only real state loops.** The pill animates only while the microphone is genuinely live. Source: HIG-MOTION, GLASS_STUDY.md rule 10.
3. **Fixed page geometry in hidden mode.** Hidden words keep their exact place and every ayah marker stays put, so spatial memory still works. Source: GLASS_STUDY.md (Tarteel reference); TARTEEL notes that distorting spacing "disrupts spatial memorization".
4. **Not by colour alone.** Apple asks that motion is never the only signal, and Ayah lists non-colour differentiation as an accessibility feature. The owner has ruled out marks around words, so provide the non-colour channel elsewhere: counts and a list in the session summary, and VoiceOver labels per word. Source: HIG-MOTION, HIG-A11Y, AYAH, DECISIONS.md.
5. **Counters after, not during.** Keep live mistake counts out of the reading surface by default; show them in the summary. Source: GLASS_STUDY.md. [judgement]

## What not to do

Apple-sourced:

- Glass on cards, rows, grids or the paper. Glass on glass. Stacked or mixed scroll edge effects. (MLG, HIG-MAT, NDS)
- Tinting every control, or a solid opaque fill on a glass button. (MLG)
- Dark gradients or solid strips behind bar items; hard divider lines under bars. (SUI, NDS)
- A symbol and a text label sharing one glass capsule, which reads as one button. (NDS)
- Thin or light weights at small sizes; display serif below Title sizes. (HIG-TYPE)
- Springs with bounce above about 0.4, and animation on frequent small interactions. (SPR, HIG-MOTION)
- Making people wait for an animation before they can act. (HIG-MOTION)
- Hiding or disabling tabs when content is empty. (HIG-TAB)

From other apps:

- Filters that reset on each visit; archives that are not in chronological order. (SPOT)
- Losing the last position when the app is closed. (QAUDIO)
- Guilt mechanics (sad faces, streak flames), glowing green microphone discs, violet gradients. (GLASS_STUDY.md)

Templated or AI-generated tells (my judgement, no source):

- Everything centred, with identical rounded cards and the same soft drop shadow on each.
- Purple-to-blue gradients, sparkle icons, emoji as decoration.
- Shimmer skeletons that loop forever; fake waveforms (also a brief violation).
- Glass used as decoration rather than to separate controls from content.
- Generic headings like "Discover" or "Explore" with no content-specific wording; marketing copy inside images.

## Not verified

- Apple Music hero layout (name over photo, collapse on scroll) and the iOS 26 Now Playing screen: no primary description found; based on use of the apps.
- Apple Books Themes & Settings panel contents on iOS 26: the theme names (Original, Quiet, Paper, Bold, Calm, Focus) and the tap-page-then-menu path are from third-party guides; Apple's iOS 26 guide page did not load.
- Apple Podcasts show-page colour sampling: one host's inference.
- Exact corner radii, margins and sheet radii for iOS 26: Apple gives the concentric formula but no values in the sessions or HIG pages I read. No iPhone display corner radius is given here on purpose.
- Haptics in our TWA on Android and their absence on iPhone Safari: not tested.
