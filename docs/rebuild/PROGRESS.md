# Progress

## 2 Jan 2027: a tap never lost, and no Taraweeh cards on Home

Branch `voice-and-jump`, on top of `evening` cdec30c3. Not released.

- The recording pill takes its tap as a button does (`PillGlass.swift`): on a busy simulator a tap on a recogniser was lost. The finger test presses it ten more times in each theme.
- The owner had the two Taraweeh cards taken off Home: they repeated the pictures of Makkah and Madinah. The switch for them in Settings went too. The archive itself is whole, in Listen. The note of the first and last ten nights (Ramadan only, no picture) stays.

## 2 January 2027, on `evening`, not released

Live is 13cc7a3b (rollback 1876ea66), TestFlight build 21. Everything below waits for the owner's yes.

- **The player's flower** carries the surah's Arabic name in every language (`.pl-art-ar`); left out under 600 px of height, where its heart is 16 px across.
- **Every screen on five sizes of phone** (`gallery.yml`, `PHONE=320x568`): text, places to press, words cut short, anything past the side. Put right: long names go on to a second line, the switches and source links are taller to press, the live heading stands clear of its switch, and on the smallest phones Home's flower, the ayah's line and Listen's "Continue" fit. Measured small but not so: Home's card while it shrinks on a scroll. Left: licence links in Settings, the far years of the year wheel. Phones held sideways were not measured.
- **Duas on completing the Quran:** 25 of 29. Held for the owner: 24750 32393 134756 (they name the Jews), 30181 (its sound drops out).
- **سابقنا / سائقنا:** all three hearings tell them apart, so each dua has the one that was heard.
- **Khutbahs** need no release: the robot translates older ones from 03 to 12 UTC. Held for the owner: 23794 24332 23810 (the site's own misprints) and 24304 (the imam's slip in 2:18, in both hearings).
- **Word timing:** 205 of the 278 surahs that went by the ayah now go by the word (merged from `words-closer`; see below).
- **Recordings that play another surah** (`src/catalog/otherFile.ts`): Makkah 1434 surahs 48 to 52 now open the file that holds them; 1434 53, 1421 70 and 78, and 1422 88 have no right file and are not offered. Their false times are gone, and a copy an older build saved is passed over, not deleted. 1434 48 to 52 were heard whole in their new files and follow by the word; 1434 53 is whole inside file 054 (4.4 to 352 s), which the app cannot cut yet. Left to do: better files for those cut short (1419 13 28 40 41 51, 1422 45, 1423 37 38, 1424 83; 1435 77 cannot be read).

## 1 Jan 2027, late: Home "The day", the settings sheet in Apple's glass, a khutbah that shows its translation (**released 2 January 2027**: `master` = `rebuild` = 13cc7a3b, TestFlight run 53253568831; rollback point 1876ea66; the next release needs a new yes)

## 2 Jan 2027: 205 more surahs followed by the word (branch `words-closer`, from 97261371; not merged, not released)

- New times from a second aligner (`scripts/align/second.py`), each let pass by the unchanged judge (`clips.py`): 205 of the 278 surahs in `byAyah` are out of it, 73 stay. How, what it was measured on and what failed: `scripts/align/README.md`.
- **For the owner, files of Taraweeh to replace:** Makkah 1434's 48 to 53 each play the surah before them, and 54 opens with 53; Makkah 1421's 70 plays 72 and 78 plays 77; Makkah 1422's 88 plays 87. Nine more stop early (listed in the README).

## 1 Jan 2027, late: Home "The day", the settings sheet in Apple's glass, a khutbah that shows its translation (branch `evening`; rollback point 1876ea66)

- **Home:** the Surah/Juz bar and the two place cards gave way to the surah of the day (Friday Al-Kahf, evenings Al-Mulk, otherwise Ya-Seen) as a large flower with its Arabic name in its heart, four small ones, and the Taraweeh of both mosques with their years (`screens/Day.tsx`). The owner chose it ("Number 2 is amazing"). Juz stays in the index and the page picker.
- **Settings sheets on the iPhone:** `Choices.tsx` hands the rows to the shell, which draws them in Apple's sheet with glass buttons (`ChoiceSheet`, RootView.swift); the page keeps the real controls and does the presses. Elsewhere the web sheet, frosted.
- **Khutbah:** the controls melt away four seconds after the last touch while it plays; the first tap only brings them back.
- **Mended:** a comment left open by the clean-up of bbfece25 had switched off the frosted surah list on the live site; `tests/css-comments.test.ts` watches for it.
- **Imams' pictures:** the large portraits are stored with the app (`*-big.webp` in the precache), not held in memory. Opening one offline has not been looked at.
- **Ten more qunut duas** in English and Urdu: 226 of 237.
- Merged with `voice-and-jump` up to 379408dc: the slide along the bar is measured from where the finger came down (film of run 53249888349 watched: 247 to 434), and the welcome keeps Continue after a word of Al-Ikhlas.

## 1 Jan 2027, night: the recording pill's light, and a ruler to change place (branch `voice-and-jump`; on the web since 1 January 2027, `master` 1876ea66; rollback point 9285cab7)

The owner: redesign both "as far as it can go", a sample first, then "make the both features and add to Al Mauiza", and yes to the live site and a TestFlight build once the checks pass.

- **The pill** (`src/v2/voiceLight.ts`, `ios/.../PillGlass.swift`): clear glass, gold with the voice, white with breath and letters (`src/recite/brightness.ts`, and the same sum in `Ear.swift`). The key stays at the left and becomes a square. Where WebGL is missing the app's earlier glass stands.
- **The picker** (`src/v2/reader/Ruler.tsx`, `Picker.tsx`): a ruler of the whole Quran that opens up under a resting finger, larger pages, the middle one sharp, the place kept between juz, surah and page. The title pressed, slid and let go opens the page at once. "Back to page" for 8 seconds after a jump.
- **The search** (`src/mushaf/places.ts`) takes a name however it is spelt, 18:10, juz 5, page 312 and Arabic.
- **Check:** `voice-jump.yml` drives it in Chromium (every size, real recitation) and with a finger in Apple's simulator. It found that the iPhone's bar had no slide, its button being made before the page has a number.
- **Smaller again, in five colours:** the pill is 140 by 48, and its colour is chosen under More settings, Colours.
- **The reading card:** each tab has only its own settings and its own sizes, glass or glow is chosen there, and nothing scrolls (owner). On short phones the tiles and rows are smaller and the ink's preview is left out. The translations' long list still scrolls.
- **A slide that ends before the ruler is there** (a slow phone; seen on the simulator's film) was lost and left the picker open. The ruler now takes it up when it comes. This fix came after 1876ea66.
- **Not checked:** a real iPhone or Android phone in the hand.


## 1 Jan 2027, night: drawings, one language, the switch (branch `iphone-native`)

- Owner's words: "3" (the drawing Above in place of the ink paintings), "Continue test flight" (the OK for ONE TestFlight build; `master` still needs its own), one language at a time, a switch that does not lag, Memorisation mode on the card's first screen.
- `public/above-*.webp` are drawn by `scripts/places.mjs`. `titleOf` in `khutbah.ts` names a khutbah in the menus' language: in English its own title, else its first topic, else its kind. `Thumb.tsx` is the key of the reading card's and the settings' switches.
- The iPhone app opens the live site when it has internet: screens of a TestFlight build stay the old ones until `master` is released. Widgets and the app's own buttons do not wait for that.
- New Fridays translate by themselves; new Witr duas are not proven to. Look at `tools/auto.py` before Ramadan.

## 1 Jan 2027, evening: the owner's list, on branch `iphone-native` (nothing released; `master` and TestFlight each need a new yes)

- [x] Surah player: Apple Music's arrangement (face and name, speed, back, play, on, more, the bar, elapsed and left, AirPlay, list), and the surah list as a glass panel with search, the one playing lit. Our own skin, not Quranify's.
- [x] Khutbahs and Witr duas: scrolling without lag (the drum was drawn again on every scroll event), a better design, sharp photos, Makkah and Madinah apart, search by date, topic and sheikh, a Liquid Glass search bar.
- [x] Khutbah player: the same Apple controls as the surah player, better type; "AI translation, not official" taken out.
- [x] Photos of reciters and imams there at once: kept on the phone ahead of time.
- [x] Makkah and Madinah "splash paint" art from the earlier artifact: on the daily prayers, and where a khutbah has no word by word.
- [x] Home's lower half: khutbahs, duas, left half heard, practice; one left edge, no cut bars, no empty gaps.
- [x] Widgets: more kinds, more choices, a design of our own (the surah's flower, the month, Makkah and Madinah from above).
- [x] Widget tap: passes on both iPhone systems (53221062183); offline Home passes (53214720769).
- [ ] Siri action: Shortcuts lists both, but in the simulator a tap there has not opened the app. Try it on a real iPhone.
- [x] Record button: a microphone that drops within 8 seconds is opened again once; the page stays and says why when it cannot (`useRecitation.ts`). Not yet tried on a phone.

Kept on purpose: the line under a khutbah's words that says AI translated it. No volume slider: the web cannot set the iPhone's volume. Pictures: `scripts/evening.mjs`, `evening.yml` (branch `evening`); khutbahs heard: `scripts/khutbah/see.mjs`.
Not tried on a real iPhone: any of this, Control Centre buttons, tinted and clear widget styles, widgets in Arabic.

## 1 Jan 2027, night: four things only an iPhone app can do (branch `iphone-native`, not released)

The owner asked for these so that Apple does not take the app for a website in an app.

- **Widget** (`ios/Widget`, `ios/Shared/Place.swift`): place and next ayah. The page sends `place` (`src/native/iphone.ts`), the app keeps it in a Keychain entry shared with the widget (an App Group was refused by Apple's automatic signing). An ayah too long for the space is left out, never cut.
- **Daily reminder** (`Reminder.swift`): the Settings row Android has, now on the iPhone too.
- **Siri, Shortcuts, Spotlight** (`Intents.swift`): phrases need the app's name in them.
- **Own screens** (`OwnCopy.swift`, `scripts/inapp.mjs`): shown only when the live site cannot be had and nothing of it is kept. Given to the page as one web archive under the live site's address, so saved data is the same data. Following by voice was not tried in that copy.
- Checks: `iphone-native.yml` (simulator), `iphone-sign.yml` on branch `iphone-sign` (Apple's signing, sends nothing).
- A new `master` release and a new TestFlight build each need the owner's new yes.

## 1 Jan 2027, evening: your turn, and a recording timed over a part (released 1 January 2027, `master` = `rebuild`; rollback point c173df42)

The branch holds all that is released (c173df42).

- **Repeating goes on outside the player** (`src/v2/again.ts`): it ended as soon as the player was left, so nobody could repeat ayahs over the Mushaf. A tick that comes late (screen off, a busy phone) is told from a reader who goes elsewhere.
- **"Your turn after each"** in the player's sheet, under Repeat: after the reciter the same ayahs run once more in silence, the words still lit. The old app had it; the rebuild had dropped it. The player and the Mushaf's bar say whose turn it is. Checks: `tests/v2-again.test.ts`, `scripts/player.mjs`, `iphone-moves.yml -f words=true`.
- **Al-Husary's teaching recording was wrong in 44 surahs, in the released app too:** the aligner had read only the first part of each file (Al-Kahf: 7 minutes of 57). All 114 timed again: 110 by the word, 2, 4, 16 and 18 by the ayah; the second listener heard every surah and none is astray. `build.py` now decodes the whole file for every voice, and `whole.py` holds each timing to its file's length: nothing else is short (Makkah 1432 and 1435 are named because the prayer goes on after the surah).
- **Al-Juhany's Hafs was a hollow whisper on one speaker, in the released app too:** its two channels are opposites and cancel (`channels.py`; the only one of 132 voices and years, one surah of each looked at). It plays from mp3quran's copy now: the same recitation to 0.01 s (`same.py`, every surah), and An-Nisa whole, where ours was five minutes short. Surahs 2 and 4 differ and were timed afresh; whoever had downloaded those two before hears the old file with the new times. Every tool takes one channel where two cancel; his words, timed again, hold in 111 surahs, before 59.
- **Two listeners:** a surah goes by the word when the sound's rise (`times.yml`) or the second listener (`clips.yml`) says it fits: 7,586 of our 7,862, before 7,336.
- **`odd.py`** lists ayahs far longer or shorter than with every other voice (134 in some 230,000) and hears them: a repeat by the reciter, or times gone astray. Nearly all are repeats, long pauses or opening letters. Left as it is: Al-Husary's Qalun Ta-Ha, whose tape reads to ayah 14 and begins again at 4, so the light waits at 9 from 1:36 to 5:37.
- **No flash on the way back to an ayah:** a recording opens up to a quarter of a second before the place asked for; for that moment the Mushaf had no word to light and the whole page went bright, 0.2 to 0.8 s at each repeat (iPhone film). The shell's clock now says the place asked for until it is there (`settled`, `follow.ts`), for the Mushaf, Home and the player alike. Checked in `scripts/player.mjs` and `scripts/iphone/words.js`.
- **Seen once, not explained:** in `pinched.mjs` (hurried) the page stopped answering to pinches after the last of 16; 0 of 48 runs since. The check now says what lay under the fingers.
- `accept.py parts` lost the `byAyah` list; new surahs now go by the ayah until they are heard.

## 1 Jan 2027, afternoon: the words again, closer (released the same evening)

The owner: "continue, find things that need work". Only timings, their loader and the tools; no screen changed, so it merges into `speed` without trouble.

- **Ayahs lit in the breath before (in every released version):** the listening check first moves starts out of the breath (`snap.py`) and then listens, but only Al-Dosari's moved times had ever been taken in. 22,132 starts in 48 recordings are now the ones that were heard, and 1,134 more in the three years released this morning; mostly 0.1 to 0.7 s, at most 1.5 s. `accept.py ear` takes them from the check's own output from now on.
- **Opening letters (Alif Lam Mim, Ha Mim...):** the aligner looked for the written letters, not their names, and left the ayah about a tenth of a second in a third of the recordings. `opening.py` aligns the names: against the published times of 25 others the start is a second or less off in 77% of such openings, before 15%. 473 mended, 99 still short (left as they were). New recordings need it run after `align.yml`.
- **Published words (mp3quran):** one word without a time cost the whole surah. It now costs itself (`mp3quranWords`): 64 surahs back, Al-Hijr for nearly every voice ("لو ما" in 15:7 is one word of theirs, two of the page's).
- **Our own words where the published ones part from the sound:** Baleelah 58 surahs, Al-Qarafi 39, Al-Qasim 16, and 1 to 4 each of fourteen more. A file of ours for such a voice holds only those surahs; named in `HEARD`, it is followed first.
- Makkah 1420: 94 surahs by the word. Every Taraweeh year has now been heard.
- **A second listener (`clips.py`, `clips.yml`):** cuts a surah at its word times into clips and has each written down by a Whisper model that is not the aligner. Times half a second late: 0 of 50 surahs pass; known good ones: 25 of 28. It can clear surahs that the check by loudness cannot judge (short ayahs, no breath between them).

## 1 Jan 2027, later: the owner's phone faults (released 1 January 2027, `master` = `rebuild` = c173df42; rollback point 5aef1f2e)

- Listening: a recogniser that fails is replaced with the microphone kept open; the cause is noted on the phone. Why it stopped on the owner's phone is not proven.
- Large ayahs: the voice turns the page in place, with no whole-screen slide (the page cut in half).
- The place kept follows recitation and listening to the last ayah, and goes on to the next surah (18:110 then 19:1).
- Home: the glass under the lit word goes by the paper, not the phone's theme.
- IndoPak on Apple: the space before a pause sign took over two spaces of room, and stacked signs scattered. `Indo` in `QfPage.tsx` and `.ip-stop` in `reading.css`; about 5,000 words. Chrome was right already and is unchanged.
- iPhone: the microphone pill was empty on the owner's phone. Not reproduced in the simulator; it is now drawn as it is laid out, and again when the app comes back or light turns to dark.
- New check: job `voice` in `fit.yml` (`scripts/voice.mjs`).

## 1 Jan 2027: one look for every page (branch `speed`)

**Released 1 January 2027, `master` = `rebuild` = 5aef1f2e; rollback point f5c49dab.** The deploy was started by hand: a last commit with [skip ci] stops it. Left: the Mushaf's first opening is empty for about 0.8 s in the simulator; the fold itself has no usable film.
- **Page changes:** a screen whose code is fetched late (Fath, khutbahs, one ayah, who led) is fetched before the slide, not during it (`later` and `lateScreen` in `Shell.tsx`); an empty page flashed before. Out of the reader, the iPhone's tab bar is asked back only once Home is built.
- **Closed iPhone Duo:** the playing bar keeps to what the side tabs leave free (`above` in `RootView.swift`); it ran under them.
- **Reader to Home, iPhone:** opened from a page without tabs (Exam), or with Reduce Motion on, the reader's bar lay over the tab bar for a second (filmed). `footStands` in `Islands.swift`: it goes as the tabs come.
- **Lists:** no `content-visibility` in the app's lists. After a jump WebKit left the rows empty until the next scroll; the light pictures had shown it all along.
- **New Fridays** translate by themselves: `tools/auto.py` in the repo `mauiza-khutbah-timer`, and its README.
- **Small things:** the heading that folds in says all of the large one; long reciter names whole; Arabic years in line and names once; one key colour by night; the reading card gold, not blue; labels in sentence case.
- **Test pictures:** the light ones come from Linux WebKit, which knows no font palettes and leaves the last medallion off page 604. Chrome and the iPhone draw it.

The owner: exam, settings "look like boring AI made web"; every page Apple level, glass wherever possible; "remove anything duplicate or useless".

- **`look.css`, last in `Shell.tsx`, is the look:** neutral ground, blue and violet light at the top, one large title that folds into a fixed bar, a round glass way back, groups on panes, first action in ink, gold only for what is chosen or on.
- **Choices:** `Keys` / `Seg` (`settingsParts.tsx`), one grey track and one pale key that slides. Exam, Fath, My mistakes and Settings share it.
- **Exam:** the surah or juz is chosen on Home's own window and row (`SlideBox`). **Settings:** a live sample of the ayah in the chosen paper, ink, size and cursor.
- **Where to start again (`stopped.ts`):** stop at ayah 5 and Home lights ayah 6. "I stopped here" in the ayah's card does the same by hand.
- **Recordings and khutbahs of 29 to 31 December:** the Presidency's own list stopped at the 28th; `worker/src/prayers.mjs` now also reads the two mosques' channels. Live. The monthly job runs from `rebuild`, so that file must reach it.
- **Flowers:** each is worked out in its turn, those in sight first (`SurahMark.tsx`); all 114 at once held the page up.
- **Removed:** Home's old city section, the 3D scenes, their ten pictures, unused panels, buttons and about 400 style rules. Nothing of the reader's stored data.
- Films: `iphone-moves.yml` with `look`. Pictures: `gallery.yml`, which now names any flower not drawn (`BARE`).

## 31 Dec 2026, night: words everywhere they can be, and the full player (branch `words-player`, with `speed` in it)

Owner, 31 Dec: word by word for every reciter, each page and feature looked at, above all the full-screen player; and "once all done push to play store, link and TestFlight", which is the OK for ONE release of this work once it is finished, checked and filmed.

**Released 1 Jan 2027: `master` = `rebuild` = f5c49dab, the preview and TestFlight build 14 from it. Rollback point b4476ef9. That OK is used.** `speed` must merge this before its own release.
Two checks that run on `rebuild` failed after the release because they were out of date, not the app: Download and delete (the app's own question before removing; passes with the corrected script, run 53122349732) and iPhone moves (the theme is in Settings, Look). Both corrected on `words-player`, taken from `speed`.

- **Player** (`AyahStage.tsx`, `Playback.tsx`, `PlayerScreen.tsx`): the word being said is lit, from the audio clock at each frame; a tap on a word plays from it. Where only ayahs are timed no word is lit. Another reading (Warsh, Qalun...) is shown in its own verified words and font; before, the player showed Hafs under it. One ayah back or on. One sheet sets the speed (0.5 to 2), the repeat (surah, this ayah, a range; 2 to 10 times or until stopped), the sleep timer and a translation under the ayah (new key `v2-player-meaning`). The phone stays lit while it is followed, unless a sleep timer is set.
- **Words**: nine readings by Al-Husary and Al-Maasrawi taken in from `fath`. Al-Juhany's Hafs recording is aligned inside its published ayah starts (`scripts/align/inside.py`, workflow Words inside ayahs): 59 surahs by the word, 54 by the ayah where the first words heard parted from the published starts, 4 not at all. The check by ear cannot promote those 54, as it hears only where ayahs begin. The same method against Barhaji's known words: median 0.056 s off, 82.5% within 0.3 s. Taraweeh: 1429 97 surahs by the word, 1444 Madinah 111, 1445 Madinah 114; 1420 was still being heard (`times.yml` run 53085153853).
- **Cannot be done yet**: Al-Budair 14 and 21 (by the ayah); eleven of Al-Maasrawi's readings have no verified text here; no word is shown for them.
- **Found and mended**: in new Chrome a scroll gives a promise, which React took for a clean-up: the player fell at the next ayah (new code), and so would leaving "Find a date" in the daily prayers (live since before). My mistakes had lost its styles in 7f2d2ac4. Home's "Left half heard" stood half off the side in Safari (`hs-lift`). Surahs left half heard kept English names in Arabic.
- **The quit after fast page turns** was the iPhone TEST build's own print (`tell` in `Islands.swift`, inside `#if DEBUG`): not in TestFlight's build. Mended.
- The player asks again for its times and words until they come; before, one slip of the network left it without words.
- Before the first ayah (the basmalah) the player was blank: the first ayah now waits there, dimmed. A surah that says it plays and has never moved is set going again, three times at most (`engine.ts`); never one that has sounded, as a phone call holds that one still.
- **Long stalls in the iPhone simulator** just after it starts: WebKit waits on its own graphics process (`RemoteImageBufferSetProxyFlusher`, up to its 15 s limit) while the phone brings up Now Playing. Opened 18 times on a settled simulator: none, worst 1.25 s; on 10 fresh starts worst 1.4 s, the version live before 3.2 s on 5. `iphone-moves.yml` input `first` measures it. Worth watching on a real iPhone.
- **Merged from `speed` up to d7446913.** Later commits there (a new look for every screen) are NOT in this release.
- `scripts/gallery.mjs` on Linux WebKit draws no font palettes: the dark printed page looks as if its black letters were missing there; on iPhone they are not.

## 31 Dec 2026, night: the iPhone tester's list (branch `speed`, NOT on `rebuild` or `master`)

`rebuild` and the TestFlight build of 03:45 UTC stand at 798e2c5e, without any of this.

- **Continue:** the reader waited up to 4 s for printed page words that the other views never have (`ayahLight.ts`). Now 0.5 to 0.75 s in WebKit, every view; Home fetches the page beforehand (`warmReader`).
- **Tajweed in large type:** `Verses.tsx` draws the King Fahd letters with the tajweed palette, in the large, translation and words views.
- **Continue card:** the word lit follows the reader's own cursor, glass or glow.
- **View switch:** a CSS thumb, settled in 0.13 to 0.28 s. The translation view opens with its own page; its neighbours follow.
- **Reader's bar:** real widths, not `flex-basis` (Safari leaves the basis out when it measures the pill). 13 to 15 px clear at each end from 320 px up.
- **Settings card:** papers on the card itself, tajweed one tap, Colours its own row, no Theme sub-page.
- **Flowers:** all 114 drawn 0.7 to 2.3 s after Listen opens, none missing while scrolling.
- **Player's flower** (`movingRose`, `rose.ts`): full 3x; each ring kept as a picture, only the ayah recited drawn live. Opens from a bud, a ring swings when an ayah ends, rings lean with the tilt.
- **Portraits:** fetched 1.5 s after the start (`faces.ts`); the large files at the head of a page and for the khutbahs (the Presidency's are 192 px).
- **Khutbahs and Witr:** follow the reader's theme (variables at the top of `khutbah.css`).
- **Reciters:** sort by name, Makkah first, Madinah first, played lately, most surahs (`inOrder`, new key `v2-reciter-order`).
- Checks: `scripts/tester.mjs` in the Tester list workflow, each part on its own Mac; Check branch now runs types, build and four parts of the tests side by side.

**Every screen looked at, and put right** (pictures from `gallery.yml`, light, dark and Arabic):
- The page's settings card is half a screen high, so the page above it is the preview. Ready-made looks, and the reader's own (`looks.ts`, key `v2-looks`).
- Settings is a first page with five sections behind it: `#/2/settings/look`, `reading`, `practice`, `sound`, `offline`. Every choice kept (`tests/v2-settings.test.tsx`).
- My mistakes had lost all its styles when Me was redrawn; they are back from git, and an empty list leads to Recite.
- A reciter's page has Play by the name, and a biography closed to two lines. A surah's page shows each reciter's face.
- Words in capitals over the headings are gone; filters are one sliding line; buttons are 44 px high; the flowers on the screen are drawn first.
- Arabic: weekday letters, and surah names on Home before the catalogue has come.

## 31 Dec 2026: Listen opens on the flowers (released 31 Dec 2026, `master` b4476ef9)

The owner looked for the sample's flower Listen page in the release; it had not been built. Now `src/v2/screens/Flowers.tsx`, under Studio: the surah left half heard, those heard lately, and all 114 in the voice playing or played last. A flower is gold as far as that surah has been heard in that voice (`v2-history`), an outline beyond; nothing is shown that was not heard. Surahs / Reciters is a switch; Reciters is the old page whole, with its filters. A tap on a flower plays it and opens the player.

- Listen opens at Studio the first time (new key `v2-listen-tab`; `v2-lib-tab` is left where it is, unread), then where it was left.
- A studio reciter's photograph is as wide as the phone.
- Checked by `scripts/flowers.mjs` in the Above workflow. Released with the owner's OK, which covered this once.
- Speed of Listen's switch on the simulator (`iphone-moves.yml`, `listen`): the released app gave 6, 38, 45 and 46 frames a second on macos-15, this one 12 to 50. One run proves nothing there; compare several of each.

## 30 Dec 2026, night: the approved Home, the player and glass (branch `listen-player`, with `home-above` in it; released 31 Dec 2026, see the end of this section)

The owner approved the other session's Home ("give all this design to the other agent making it into the real app"). Built from `~/mauiza-ig/handoff-2026-12-30`.

- **Madinah as it lies** (`src/v2/above.ts`): one camera, straight above. The theme is always the reader's; the hour only moves the light. What stands still is kept as pictures, and Madinah at rest with nobody reciting is not drawn again.
- **Umbrellas**: on Home they open on arrival and stay open; in the player they open with the sound and fold on pause.
- **Opening** (`opening.ts`, `markLines.ts`): the logo's line becomes the mosque, 1.75 s. A touch ends it (this replaces the rule of 26 December that a tap does nothing). Off Home, and with Reduce Motion, the logo shows and fades.
- **Last ayah** (`Continue` in `Home.tsx`, `ayahLight.ts`): the reader's paper and ink, the ayah last followed or pointed at (new key `v2-last-ayah`), else the bookmark on that page, else the first ayah that begins there. A new reader is told of none.
- **Player** (`PlayerArt.tsx`, `rose.ts`): a petal for each ayah, as wide as its length in that recording; hold a petal and go round to find an ayah.
- **Glass**: the player's and Home's controls are in `HOSTS` (`native/glass.ts`), so Apple draws them on iPhone; the app's own glass elsewhere.
- Checked by `scripts/above.mjs`, `player.mjs`, `opening.mjs` in the Above workflow, in Chromium and WebKit.
- **Found by the wider checks before release and mended**: in Arabic and Urdu menus the last ayah's words stood in reverse (each line now has its own `dir`); Home's kept pictures are drawn again after the app has been out of sight; Next showed as Previous in Apple's glass; tab names were cut in dark on iPhone (`TabIcon.swift`).
- **Release**: the owner's words of 30 December, "Please complete all the work and push it to test flight and Play Store", are the OK for this one release of `master`. The next one needs a new OK.
- **Known**: on the macOS 26 simulator the screen can stand still for some seconds; seen on 26 December already, before this work.

Open: never tried on a real phone. The Presidency's recordings send no CORS header, so the picture cannot move with those voices. A studio reciter's list has the surah drawings too (`SurahMark.tsx`), from the one timing file the app keeps for him, never asked for surah by surah.

## 30 Dec 2026: the top of Home is "Above" (branch `home-above`, not merged)

- The owner's pick is in the app: `src/v2/above.ts` (the drawing, the sun, the colours), `AboveScene.tsx` (the switch, the pull, the last three recorded prayers), `above.css`. Continue and everything below it are as before.
- The owner's rule: the hour never changes light or dark. The page keeps the reader's setting (Auto, Light or Dark); the hour changes only the light, shadows, lamps and umbrellas. `tests/v2-above.test.ts` holds this at every height of the sun.
- `scripts/above.mjs` (workflow Above) takes both mosques at five hours in both themes, with the phone set to the opposite theme.
- In Chromium the drawing is made on the processor: with a graphics chip made in software it ran at 1 frame a second, now 61. Not yet looked at on a real phone; the iPhone simulator shows it right in both themes.
- Open: the Presidency's host sends no CORS header, so its recordings cannot be measured in the app and the drawing stays calm while they play. It answers recordings whose host allows it. The levels would have to be made on a server.

## 29 Dec 2026, evening: reciters by the word, other readings, khutbahs (branch `fath`; `rebuild` and preview at b6a0a45)

- By the word after a full check against the sound: Al-Minshawi, Abdul Basit, As-Sudais (114 surahs each), Ash-Shuraim (90, the rest by the ayah), Al-Juhany in Ad-Duri (1 and 78-114 so far), seven Makkah years. Ids that passed stand in `HEARD` (`src/mushaf/data.ts`).
- While a reciter of another reading plays, the Mushaf shows that reading's own words (`src/mushaf/readings.ts`, `data/readings`, `public/fonts/readings`). Six readings have a text; Qunbul and ten more do not.
- Khutbahs: 80 by the word on `fath`, 75 of them on the preview. 24366 is translated but held until a doubtful word is heard.
- Under way: sound checks of Al-Muaiqly, Al-Afasy and Badr Al-Turki, the rest of Al-Juhany, then 17 recordings and the remaining Taraweeh years.
- Not tried on a real iPhone. No scholar has read the khutbah translations.

## 29 December 2026, night: the imams' portraits (branch `new-ui`)

- The owner confirmed that haramain.info's biographies, portraits and weekly list of imams may be used, and asked for the latest pictures at the highest resolution, Al-Dosari's excepted. Nine Makkah imams are now stills from this month's 4K prayers on the channel the owner named, @Emam_moathen (1000 to 1160 wide); the other 23 from haramain.info at its largest square (720). Nothing is enlarged by software. `scripts/imam-portraits.py` makes them again.
- No source found has them at 8K.
- Then, at the owner's word: a bookmark opens with its ayah lit for six seconds, the month bar in Me is the squared one, and word by word is IndoPak where IndoPak is chosen.
- The owner's go-ahead for the Play update was given again on 29 December, and that the pictures of @Emam_moathen may be used.
- `smooth-check.mjs` had failed since the new Home: it still asked for the old Home's drawn scene, its mosque switch and its play button. Those three are gone from it.

## 28 December 2026, night: the new look (branch `new-ui`, from `rebuild` at c9fe330)

The owner approved the prototype and asked for it in the app. On 29 December they asked for the link to be updated: `rebuild` was moved to 8e50b67 and the preview shows it. `master` is untouched and no IPA was sent.

- **Home** (`screens/Home.tsx`, `home.css`): the Continue card, one window of surahs or juz with a bar (`SlideBox.tsx`), Makkah and Madinah, the Presidency's daily prayers, then what was there before of kept surahs and practice.
- **29 December, the owner's asks:** the squared bar for surahs too (its knob is Apple's clear glass, kind `lens`, with the number written on it: seen through it the number was washed out); each juz by its Arabic name (`data/juz-names.json`, cut from the pinned text, checked by a test); an ayah held in the reader can be bookmarked, Home opens on it and lists the marks; Makkah and Madinah are their names in light (design 3 of 4), so the pictures are gone; the khutbah film stands in the mihrab arch under the phone's bar; the number of an ayah has a drawn frame (`Verses.tsx`). A slanted scroll of the years changed the mosque: `dragX` (`spring.ts`) now wants more sideways than up or down, and a drag the page took over is no swipe.
- **IndoPak, zoomed (29 December):** the large ayahs are in IndoPak when an IndoPak print is chosen (`indoPage` in `qf.ts`); all 77,429 words of the source match our layout. A page joins the scroll only once its words are there. Without internet they are in the app's own writing. Not yet in IndoPak: the word-by-word view.
- **TestFlight 1.0 (7)** went out on 29 December from 35d03ec. `newui.yml` films on `xcode-27` too: GitHub is often short of the other Macs.
- **Me** (`screens/Me.tsx`): the days read as a calendar, then plain rows.
- **Recording pill** (`ListenPill.tsx`): one button that slides across. In the iPhone app Swift draws all of it (`PillGlass.swift`); the page sends only the loudness.
- **Glass:** Apple's own in the iPhone app for the pill, Continue, the surah bar and the tab bar (`native/glass.ts`, `Islands.swift`). On the web and Android the app's `Glass` and travelling `Lens`. The prototype's raised piece on the tab bar was refused by the owner.
- **Vibration:** the Taptic generators are kept ready in `WebModel.swift`; a tick for each surah, juz, year, mosque and tab that passes.
- **Listen:** as it was, but the ring dial is now one scroll of years (`screens/YearScroll.tsx`), a design the owner approved the same night. The year that plays is lit by the recitation's measured loudness.
- **Opening** (`opening.ts`): the line of a voice gathers into the spine of a book, which opens.
- Settings, turning pages and the player are unchanged.
- No longer on Home or Me: the season's greeting, the search button (it is in Listen), bookmarks (they are in the reader's Go to), the strip of prayer times, the shelf of imams (both behind Every day and Imams), the lists of all 114 surahs and 30 juz (in the reader's Go to).
- **Merged from `fath` (up to ec80e7c):** the IndoPak in 16 lines, the zoomed Mushaf as one endless scroll, Urdu word meanings, and the khutbahs.
- **Khutbahs** (`screens/Khutbah.tsx`, `#/2/khutbah`, opened from Home under Daily prayers): 2,872 in the list, from the Presidency. Two (24434, 136468) have their words with English and Urdu; a model wrote those translations and nobody has checked them. No permission has been asked for translating them.
- **Seen on the iPhone simulator, 29 December:** Apple's glass on the tab bar, the surah bar, Continue and the pill. That film showed two faults, corrected after it: a cream band under the clock on Home, and Continue's arrow drawn filled.
- **Tab bar** (`TabBar.tsx`, owner, 29 December): the prototype's plain bar with its icons, a name and a light for the open tab only, no raised glass. In the iPhone app the same icons stand in Apple's own bar (`TabIcon.swift`).
- **Witr duas** (`#/2/duas`) have their own row on Home. The lock screen for khutbahs has not been tried on an iPhone.
- **iPhone bar, filmed 29 December on iOS 26.4** (run 52475463261): light and dark right. Its icons must stay 30 points or less (the names were cut short at 36) and be set for each look (`AppTab.dress`): Apple's bar ignores an image that holds both.
- Pictures, measures and films: `newui.yml` (`scripts/newui.mjs` for the web, `Taps.testNewLook` for the iPhone).

## 29 December 2026: khutbahs of the Haramain (branch `fath`, not on the preview)

- Two places, each with its own list and search (owner, 29 Dec): `#/2/khutbah`, 2,872 khutbahs, and `#/2/duas`, 266 Qunut and khatm duas. Found by sheikh, topic, title, mosque or year in Arabic or English. New khutbahs come from our own feed (`khutbah-feed`, branch `khutbah-live`) on top of `public/khutbah/list.json` (`scripts/khutbah/list.py`).
- Three have their words, lit as he says them: 24434 (Eid, sound), 136468 (Eid, video), 132374 (Qunut, video). Word by word, sentences or Arabic only; English or Urdu; glass or glow.
- Seen in a browser by `scripts/khutbah/see.mjs` (job `khutbah` in fath.yml). Not tried on a phone: the lock screen, and the list's scroll in Safari.
- 43 khutbahs can be heard from the Presidency's own Urdu interpreters, two in English too, from our server (feed field `sounds`), beginning after the adhan where that is known (speech recognition found it; not all listened to).
- Not done: words for the rest (77 more have the Presidency's Arabic), light mode.
- The entrance on Home is with the redesign (branch `new-ui`).

## 28 December 2026, evening: the Presidency's daily prayers

- haramain.info refused the use of its recordings, so none is listed or played. The daily prayers come from the Haramain Platform of the Presidency of Religious Affairs (haramain.prh.gov.sa): 11,907 prayers since August 2018, Fajr, Maghrib, Isha and Jumu'ah, heard in the player or seen as video, with the imam's name and photograph. The owner said the app may use it; no reuse terms were found on the site.
- The newest prayers come through the audio Worker's `/prayers` (`worker/src/prayers.mjs`), live since that evening as version 52171454; before it, d518bda7. All older ones come from a file a month, made by `scripts/prayers.mjs` in the preview repository's `build.yml`, which GitHub starts every five hours or so, not every 15 minutes as written there. **Before 2.0 goes to `master`, move that job to this repository.**
- haramain.info's adhan and prayer videos are gone from every screen.
- Still haramain.info's: the week's imams, biographies, and the portraits on the home, player and imam screens. The owner is to say what was refused.
- Their list names no surahs, and has no Taraweeh, Dhuhr or Asr.
- Al-Dosari: all 114 surahs timed. Run 52428112654 moved ayah starts out of the breath before them (`scripts/align/snap.py`) and all 114 then passed the check against the sound. All of them are in `data/timings-dosari.json`.

## 28 December 2026: Fath, One Ayah, Who is reciting, and words for 27 more recordings (branch `fath`)

- **Fath** (Me, `#/2/fath`): recite from memory; the imam says the next word when the reader is stuck. **One Ayah Every Ramadan** (press an ayah, `#/2/ayah/s/a`). **Who is reciting?** (search, `#/2/who`). All on the device. Design, measurements and known faults: `docs/superpowers/specs/2026-12-28-fath-ayah-ear-design.md`.
- **Word times from mp3quran's API v4** for 27 recordings, each surah held against our file by its sound (`scripts/check-times-by-ear.py`, workflow `times.yml`). No licence is stated: ask them before release. Fetched while listening, never stored.
- **Al-Afasy (Quran.com) 30, 37 and 78** no longer light: those times belong to another recording. A tester found it.
- **Under way**: our own aligner on the recordings mp3quran does not fit (`align.yml`, `commit=false`; branch `align-beside` only sets two published files aside for that run and is never merged). Each surah passes the sound check before its words light.
- **Not merged**: the tester's patch of 28 December, on `tester-28dec`. Strict mode waits for the owner (licence notice in every language, 134 MB, privacy page).
- **Owner to decide**: sound server deploy for Barhaji's 502s; Al-Budair's Al-Kahf may be another sheikh.




## 25 Dec, night: the iPhone Duo, on its own simulator

- **27 Dec, two reports from the owner's iPhone (branch `reader-fixes`):**
  - A page stuck part of the way (again): the trigger is still not found; 40 of 40 swipes rest right in the old app too, also with the page swapped under the finger. With the finger's end hidden from the page (`testTurns`, last three) the old app stays 69 to 84 px off for good; now a page with no finger moving it for 3 s goes back by itself (filmed). Also: only the touched page's own fingers count, and a new first finger settles an old swipe.
  - Reciter on a mistake's card read on: `src/v2/replay.ts` waits until the recording is at the words before its end can count, and stops when the page is left. The cause, seen in the old app's log on the simulator (52171825478): it stopped the reciter with a toggle, which ran again before the pause was told, `play(), pause, playing, pause`; an even number of times left the recitation going. Now a plain pause (one play, one pause a press, 52175968691). Finger test `taps.yml -f hear=true` (add `-f site=<full sha>` for older pages).
- **Open and on its side it shows two pages**, the spine on the fold; open and upright, or closed, one page. Seen in pictures (runs 51852427145 and 51860699758), closed and opened and closed again. Not on a real Duo.
- **Turning:** `App.swift` (`Turning`) lets only an iPad and the Duo's inner display turn; every other iPhone stays upright (iPhone 18 Pro seen). `Info.plist` still says upright alone.
- **iOS 27 SDK:** `ios.yml` builds with Xcode 27 on the `xcode-27` runner; install `AlMauiza-ipa-xcode-27`. With that SDK the app fills the Duo's screens and Apple's tab bar goes to the side, so the web page now keeps off the clock and the bar (`env(safe-area-inset-right)`, 84 px). The Xcode 26 builds are spares.
- **Pictures:** `iphone-duo.yml` and `scripts/iphone/duo.sh`. Neither `simctl` nor XCTest opens or turns a Duo; `foldctl` (MIT, pinned, only in that workflow) does. GitHub often has no `xcode-27` Mac and drops the job after 15 minutes: run it again.
- **Not checked:** half open (foldctl never saw 90 degrees), Arabic, a recitation playing, and the gold name's new place on an open Home.

## 25 Dec 2026, day: iPad app (branch `fixes-25dec`)

- **Open, first: writing missing on a page.** iPad Pro 13 simulator (run 51812675626, `taps-reader`, `_mushaf_50-00` and `-01`): page 50 without the ends of ayahs 4 and 6 and most of a line of ayah 7, still so after a tap. Six other iPad pictures of the page are whole. Cause not known; looks like WebKit leaving patches unpainted. `ink.yml` opens pages 50, 3 and 255 twelve times each on iPad and iPhone and compares them (`scripts/iphone/ink.py`).
- Live on the preview (75214bd): a second finger no longer leaves a page part of the way through a turn; Home's switch stands lower and still when the playing bar comes (real app: foot 83 to 139, switch 454 both times); the tab bar turns into the reader's bar (16 of 16).
- On the branch, waiting for its film: out of the reader its bar grows in to the tab bar (`data-bars`, Shell.tsx, glass.ts).
- Unexplained: the Pro Max simulator stood still twice (light/dark on Home; back from the home screen). `taps.yml` now records what the app was doing.
- Owner's answer: wait for the iPhone 17 Pro Max test, and make a proper full-screen iPad app.
- Done in code: device family 1,2 and all four ways up on iPad (`ios/project.yml`); the tab bar stays at the foot (`RootView.swift`, `PAD_TOP=1` in debug shows Apple's place at the top); upright iPads and unfolded phones use the width (`shell.css`, 700 to 1023 px); labels say device, not phone.
- The playing bar blinked out before becoming the pause button: its stand-in gave up after 0.8 s, now 2.5 s. Not yet filmed.
- Outside links froze the page's tabs on return: fixed in `WebModel.swift`, link test (`taps.yml`, `link`) still waiting for a Mac.
- Waiting on Macs: 17 Pro Max taps, iPad pictures (`taps.yml`, `pad`), film, iOS build. Then: iPad taps, merge to `rebuild`, a new IPA.
- The Mushaf could be pulled up out of its place in the app (34 px of bottom room under a 100dvh reader): fixed, live. "Translation and Tafsir Size" (`meaningSize`, five steps) in the reader's card, the tafsir sheet and Settings: live.
- Out of the reader the tab bar is asked back just before the new screen is drawn; filmed on macos-15 (run 51825675533): its glass stands behind the reader's bar for about 0.15 s, half a second before.
- The reader's panel: no focus ring on any panel; Reading, Translation and Words change once the pill has landed (`GLIDE`), and the panel keeps its height. `scripts/switch.mjs` (job `stand` of `fit.yml`) at a quarter of the speed: longest wait 156 to 655 ms before, 45 to 60 after, the first tap 132.
- Out of the reader the glass lay empty over the tab bar for half a second: the tabs' names are now on it (`nameBar` in Islands.swift). Needs a new app file (ios.yml run 51836892624) and is being filmed (iphone-moves.yml run 51836896763).
- iPhone 17 Pro Max on macos-26 (run 51819675155, before the video repair): first, reader and rest pass but for the frozen page after Live; away and listen never got a Mac. Asked for again on macos-15.
- The film on macos-15-intel (run 51836896763) stood still for two minutes on the way into the Mushaf; the same step takes 6 s on Apple's chip. Do not judge motion or standstills on the Intel Macs.
- Way out of the reader (owner's film of file 4: names twice, a seam, Home there between two frames): one glass grows (`growBar`), filmed good on macos-26 (51840941388). On the owner's phone the slide never plays, and in the simulator it brought Home's headline in twice, so the iPhone app has no slide there now: Home clears out of the page's colour (`liftFrom`). That last part is live (d44335ca) but not filmed: run 51844871338.
- The bar above the page (owner: late, no motion): it names the page as the finger lets go (`aim` in `Bars.tsx`, `onAim` in `pageTurn.ts`); scripts/title.mjs, 4x slower: name 626-666 ms before, 5-9 ms now. The phone's own glass cross-fades the words (file 5, never filmed). IndoPak: the name still follows the page, its pages are its own.
- File 5 = run 51843453081 (macos-15-intel, SDK 26.2, commit 282fc118).
- File 6 = run 51846497760 (macos-15, SDK 26.2, commit 302c300f). Out of the reader the real tab bar grows from the reader's bar (`RootView.swift`), and the page fades off Home on every platform (`fadeOut` in `Shell.tsx`). `bar=true` of `iphone-moves.yml` takes stills of the way in only; the film of the way out is run 51849367542, not looked at yet.
- Verse drift: Madinah 1447, part of Madinah 1441, Makkah 1438 and part of Makkah 1435 vary in bitrate, so a seek missed by up to 28.7 s (Madinah 1447) and 43.7 s (Makkah 1438) in Al-Baqarah. They now seek by frame (`exact.ts`, `public/seek`, `seek.yml`). Dosari, Buayjan, Turki Abdulaziz and Shuraim vary too and are NOT done; Dosari's files differ in size from the catalogue's.
- Makkah 1435: its MP3 headers count too few frames, so 43 surahs were timed only to about 60%. Being remade: run 51849239989, which commits to `rebuild` itself; publish the preview afterwards. By size against timings, Makkah 1431, 1437, 1415 and 1428 (surah 25) and Fares (2, 39) look odd too and are not looked into.
- Printed pages offline: twelve files at a time instead of four, started after 2.5 s, and the words go on from the page reached (`keepPrint.ts`). Not tried on a phone in plane mode.
- **Owner's test of file 7 (25 Dec, 21:08), fixed in code, NOT yet seen in the simulator:** (1) the now-playing bar lay across the tabs, and came back grey: it was Apple's `bottomAccessory`; now `nowBar` in Islands.swift, which the reader's play button turns into (no exchange); it no longer draws in on scroll. (2) Saved surahs could not be removed: the shell had no `confirm()` panel, so every question was answered no. (3) Privacy page opened under the settings' glass with no way back: now an SFSafariViewController. (4) Held links showed the web address: `allowsLinkPreview = false`. (5) Text and buttons could be selected: off in the shell and in standalone. (6) Settings' switches were exchanged web to Apple: `.sh-seg2` stays the web's, drawn like Apple's. (7) Glass setting hidden in the iPhone app. (8) Listen's switch hopped behind its slide-in: whatever holds glass does not slide in (enter.css). (9) Zoom stretched without the words moving: page logic passes 56 of 56 (scripts/pinched.mjs, 51873866869); suspected cause is iOS taking the fingers (its own zoom, or text selection), both now off; not proven. Checks: taps.yml `found` = testFound, iphone-moves.yml (one Mac light, one dark).
- Makkah 1431, 1437, 1428: the timing tool stopped at the first damaged MP3 frame. It now decodes with ffmpeg (scripts/align/build.py `whole`); 54 of 1431 ends at 6:07 of 6:12. Re-timing: 51874191107, 51874199785, 51874204990. An Android session works on branch android-26dec.
**File 8, later the same day (read this before the entry below).** The candidate is 9b45827, not published yet.
- bf05624 joined the iPhone and Android work. Its check and page fit passed; the Android parts passed on it except the downloads rerun, which was still out.
- Zoom (bc73b06): fingers that rest, or whose lift is never reported, let the words glide to their size. 18 of 18 pinches passed by finger on the simulator. Not proven on a real phone.
- The light film of cd55cf0 showed an empty now-playing bar over the player's buttons after a visit to the reader. Cause: `glassWhenDrawn(true)` named the reader's bars again after the shell had put them away. 5426564 sends the title away before the tab bar is asked back (`titleOff`); 9b45827 makes the shell refuse a second bar, and `SAY now` fails if other glass lies on it.
- Listen's switch held the screen for 178 to 704 ms on the test Mac. 5426564 draws the first faces, then the rest, and makes the table of who led only when it is opened. New timings are in the film's `moves.txt`.
- Running on 9b45827: film 51887588036, finger test 51887597962, app builds 51887594039. Page fit 51887182576 is on 5426564, which differs only in Swift. The IPAs of 51879079186 are out of date.
- Then: watch the film, push to `rebuild`, publish the preview, send file 8, tell the Android session the final commit so that it reruns all its parts and the owner can upload the Internal testing package (branch `play-test`, never merged, never for production).

- **File 8, state on 26 Dec (fixes-25dec 9561c69, with android-fix2 21031cf merged in; not on `rebuild` or the preview):** films 51874519638 (macos-15 light, macos-26 dark): the now-playing bar stood 8 above the tabs in all 32 readings, no grey. The same films showed, mended since and NOT yet seen: the settings' switch flashed white as it landed (`.seg-app`, one sliding key), Home's switch turned gold as Home left (web's own shown under the slide), Home's glass lay over the Mushaf on the way back (`glassWhenDrawn`), and pills stood empty before their words (`arrive`, `showNow`). Finger test 51874549025: question before removing, held word, way back from the privacy page all right; six pinches of seven did nothing, perhaps begun on the title's glass: the new test pinches the page itself (`FIELD`), with words that can be picked out and without, and saves and removes a real surah. Runs to read: film 51879059254, fingers 51877597774 (older), 51879068134, 51879074575, app 51879079186, check 51879083628, fit 51879087655.
- **Timings, 26 Dec:** 1437 was never wrong (files at a higher bitrate; four decoded and compared). 1435: 77 82 86 87 88 90 91 93 95 96 99 100 101 redone (run 51878584047); 101 now ends 40.4 of 43.2 s, 87 62.4 of 64.7; 77 ends at 201 of 350 with the mended decoder too. 1438 and 1440 spot checks right. Al-Budair 73 and Al-Juhany 73 not checked.
- **From November's release, stored but not shown in 2.0:** tapped stumbles, favourite surahs, the wird plan. The owner is to be told before the Play update.
- **REPAIRED 26 Dec with the owner's yes (Worker 202fa514, back with `npx wrangler rollback 644ed11f-db6e-4696-a6c2-083f73ca71ca`): each file's link is kept in `worker/src/links.js`, the site is asked only when a kept file is gone. 128 routes and Ramadans answered the same before and after.** What it was (found 26 Dec, night): Dosari, Al-Bu'ayjan and Al-Qarafi fail for readers, in the Play app and in 2.0.** The Worker finds their files by reading tilawatalharamain.com, which answers 500 "Bandwidth Limit Exceeded" since at least this night. Only Cloudflare places that still remember the links serve them (Toronto had all of Dosari; GitHub's machines got 502 for every one). It may heal when that site's month turns. Nothing was deployed.
  - Dosari: only surah 1 has a byte-identical copy (archive.org `fatiha-yaser`); the rest are on media.altilawat.com, whose file names only the Worker's memory holds. A mend: the Worker keeps each link it has found for good, and uses it when the site fails.
  - Al-Bu'ayjan and Al-Qarafi: the Saudi Center publishes both whole with permanent links (`storage.cms.itqan.dev/media/uploads/assets/192/recitations/100/001.mp3`, `.../197/recitations/102/001.mp3`; CORS open), but they are OTHER recordings than ours (Al-Fatiha 60 s against 45, 67 against 34), so not swapped unasked.
- **Timings, second look (26 Dec):** 60 surahs of Makkah 1435 were still timed on 60% of the file (only those with a long rest had been remade); remade with 81, 106, 109 of 1431, merged. "The last word lies inside the file" does not catch this: compare each surah's pace with the other years. Of 45 timed reciters only 1435 has files whose header lies.
- **Timings, third look (26 Dec, morning), OPEN:** in Makkah 1432 and 1435 about 66 surahs have their last ayahs stretched by up to two minutes (`python scripts/align/endings.py` lists them; `all` also shows ayahs in the middle). Two causes: the prayer stands between two ayahs (1435, 71 before ayah 28, by the listener's scores), or the file goes on after the surah (1435, 92 ends near 1:40 of 3:09). `ctc.py` now lets "anything else" stand before every ayah and after the last. Second trial: 1437 (known good) unchanged, 1435's 66 right, 61, 71 and 92 still wrong. `heard.yml` writes out what is said (`SAID` lines) to settle it. Nothing remade has been committed since.
- **iPad (26 Dec):** Pro 13 and mini seen on 14 pages, both ways up, all right but one: on the mini the reader's buttons were missing after a turn (1 of 2). `glass.ts` looked for half a second only; it now goes on while a bar is away (84e0fbf, unit test; not yet seen on an iPad). The iPad test had passed with the welcome page alone; it now needs all 34 pictures. So had Android's `sizes`.
- **Candidate for file 8:** 84e0fbf plus the timings. Film, finger test, iPad, check and fit are queued on it; then the Android session does its last full run and the Internal testing package.
- **New tests:** `update.yml` (the November build used, then this one at its address), `iphone-moves.yml` input `cut` (a recitation whose connection breaks off, with the Mushaf open).
- **Play update approved by the owner, on a condition (26 Dec 2026): "do it after its ready and all test passes no bugs or issues".** It covers one push of the finished 2.0 to `master`, and signing the 2.0.0 AAB for them to upload. Not before all of: (1) file 7's film clean and the preview published; (2) check, fit, recite, offline, Android and testers runs green on the very commit; (3) the re-timed Makkah years measured and merged; (4) an old install's stored data (master of 6 Nov) opened in the new build with nothing lost, and `start_url`, scope, manifest id, asset links and privacy.html unchanged; (5) no known fault open. Keep e056540 as the way back. If any fails: do not push, tell them.
- **Hold file 6; standing rule (owner, 25 Dec): nothing is sent or published before that very movement was watched on film.**
- Owner's film of 16:25 (player to Mushaf) and three pictures, mended in the commit "The player's Read opens the page being recited": page 2 slid to 27; play button grew over the bars (`arrive`, only out of a stand-in now); now-playing bar dark on the way back (two glasses; it now cross-fades, cause not proven); system zoom off in the app; no 40cqh under the last ayah; `.rd-toast` 12px clear. Check 51851608732 passed. NOT published, NOT filmed: film 51851607957 (follows the owner's steps), app 51851618047 = file 7 if the film is right.
- **Next to look at: film 51853906448 and app 51853909598 (commit d58b612) = file 7.** They replace the runs named above. On film 51851607957 (macos-15): player to Mushaf right, bars in one row; the now-playing bar's colour right but its names blurred in the cross-fade, so it now changes in one frame (`uncovered`). To see on the new film: that change; the player's scroll bar and buttons rising WITH the player (`from`, `data-slid`, `slides`); the moon on Home's bar from the first frame (`iconOf`, ids); Read opening the recited page; `.rd-toast` 8px or more above the bar. Web check 51853277440 passed.
- **Film 51853906448 (macos-15, d58b612) showed:** the now-playing bar's change clean; the player still opened page 2 first (looked up by ayah, not word; fixed in 3803b6df); the player's glass bars there BEFORE the player (now the web draws them during the slide and the shell takes over when it ends: `lent`, `swap`); the tab bar showing through the reader's bar on the way back (`giveWay`). The large ayahs end 42px above the bar (scripts/end.mjs, was 294). iPad after Live: alive 3 of 3. The next film, on the newest commit, has to show all of these before file 7 goes out.
- **Slips into a like verse (owner, 25 Dec: "major").** `search()` in `src/recite/ears.ts` followed any unique match in the Quran and took back the slips just called. Now, once 8 words were heard in the passage (`SETTLED`), a match in another surah or over 60 words away marks the word due and the page stays; it goes along only from the passage's end or into a surah begun from its first ayah. Tests: tests/recite-slip.test.ts (six pairs, no model needed), and real audio in recite.yml (2:172, 16:115, 16:116, 2:174).
- **Film 51856047618 (macos-15, 41fd0e2):** right: Mushaf to Home (one bar each, sharp), the way-back pill 18px clear, the player opens page 27 and stays, its bars rise with it. Wrong, mended after it: a page turned by hand while a surah plays was pulled back at the next ayah (`detach`, `left` in PageScreen.tsx); the player's bar went blank for a frame or two as Apple's glass took over (`swap` in Islands.swift); its slider turned from ink to gold. Real audio 51858019071 passed: slip marked, page stays. The next film has to show those three; then publish and send file 7.
- **Film 51862467439 (macos-15, becbe8a9):** the player's bar keeps its words and its slider is gold from the start: right. The turned page still went back. Proven cause (scripts/turned.mjs, which logs who changes the address): React draws the `hashchange` before the "left" state set beside it, so for one frame the follower ran on the new page. `left` in PageScreen.tsx is now a ref set at once; by key and by finger the page stays (51866272241).
- `origin/rebuild` (iPhone Duo, 8b78fb2) merged at a79d684f; check 51866276860 passed. **Waiting on film 51866280808 and app 51866284618 = file 7.** If the film is right: push to `rebuild`, publish the preview, send the file.
- **Timings that end long before their file (26 Dec):** file size against the last timed word: Makkah 1431 (38 surahs), 1437 (1, 2, 3, 6, 9, 13, 90) and 1428 (25), as 1435 was. Being remade by align.yml from `fixes-25dec`; it commits to `rebuild`: merge, then measure again before publishing. Makkah 1415 and Fares are right: their files differ only in bitrate.
- Makkah 1435 remade and live; 77 is right, its file runs on 2.5 minutes after the last ayah. Dosari: exact seeking, timings for 1 and 36 added (he has 40 surahs timed). iPhone 17 Pro Live: `TAP ALIVE` three times (51849244353).
- Android: Play still opens `master` of 6 November; the new app (2.0.0, 26122401) is built unsigned only. Testers were given the preview link.
- Live freeze: iPad `TAP ALIVE`; iPhone 17 Pro `Listen false` on 519c62e2, which is before b27fafe. Again on current code: 51849244353 (iPhone), 51849249355 (iPad).
- Missing words: seen only in simulators on Intel Macs, the same words each time (iPad Pro 13, iPhone 17, iPhone 17 Pro Max). On Macs with Apple's chip page 50 is whole on iOS 26.0.1 and 26.5, and page 293 on the Pro Max. `ink.yml` run 51830243093 opens the same iPad on both kinds to settle it.
- After a video (Live, or a prayer's film) the switch stayed on the screen and the tabs died, on every device. Cause, from WebKit's source: a frame from a site not in `WKAppBoundDomains` marks the page as away from its own site, the next change of screen copies that to the main frame, and from then on iOS keeps the page and the shell from each other. Web repair live in 519c62e2 (`Video` in Haramain.tsx loads `own.html` after each video; `frame-src` has `'self'`). Being proved in the app without any Swift change: `taps.yml -f live=true` runs 51833908369 (iPhone 17 Pro) and 51833912131 (iPad Pro 13). The next app file also names YouTube in `WKAppBoundDomains`.

## 25 Dec 2026, night: the owner's last fixes and the full device round (branch `fixes-25dec`, not yet on `rebuild`)

- **Fixed:** one print for every page offline (`keepPrint.ts`); panels under Makkah and Madinah slide in (`arrive.ts`); dim on by default; tab bar and reader's bar become each other (`Islands.swift`); play button in Recite as well; welcome pill faster; the bars come while the opening lifts (`opening.ts`); no pink wave as the microphone opens; surah list in frosted glass (the scrim fades its colour, never its opacity, or glass blurs nothing).
- **Seen on film (iPhone moves) and mended:** the tab bar lay empty for over a second and the reader's bar opened too high. `env(safe-area-inset-bottom)` holds the tab bar's height for a while after it has gone: the reader uses `--home-bar`.
- **Sizes:** `testers.yml`, 39 devices, 19 pages, plus an agent's reading of 18 of them. Mended from it: the year cut on an open Duo, the light's edge beside the rail, Settings' choices over their words, the Exam's tabs, the place switch on a flip's cover. Linux WebKit's faults are not the app's: palettes ignored (black on black), raised tanween.
- **Rounds:** `press.yml` takes `devices` as a JSON list (iPhone SE, Max, Duo, iPads in WebKit; Android sizes and the Fold in Chromium) and `mac` (Apple's WebKit). `taps.yml` takes `device` and `mac`. Six iPhone rounds of about 2,050 presses, Android rounds of about 1,795. Until round 5 a playing recording hid a dead button in WebKit: the clock moved and passed for an answer. Round 5 and 6 are free of it.
- **Open:** Linux WebKit stops (`WPEWebProcess`, SIGABRT) with a recording playing, most often Mushaf then Listen: 2 in 257 rounds with the slide, 0 in 502 without, and twice inside the player, so the slide alone is not proven. Apple's WebKit: 0 in 416 rounds of the other ways (run 51747227775, machine 1); the Listen way is run 51756427528, the whole press test run 51766201098.
- **Open:** on the iPad sizes a header button on Makkah's page sometimes takes over 5 s in Linux WebKit, which draws the scene without a graphics chip. The same run on Macs will tell.
- **Left:** the film of the bar (run 51758906571), taps in the real app on the SE and 17 Pro Max, then `rebuild`, the preview and a new IPA.
- **Owner:** the iPhone app is built for iPhone only (`TARGETED_DEVICE_FAMILY` 1); an iPad runs it in a window.

## 25 Dec, early morning: the store film and pictures for foldables, tablets and laptops

- **Being made** (owner asked): a film in English and Arabic for Google Play (30 s, 2560x1440, `scripts/panels/wide.js` set `film`, workflow Film, sound laid on locally) and connected pictures for foldables (6), tablets (8) and laptops (8). Workflow Wide pictures draws them from the bare screens of Store pictures.
- **Google Play shows Android phones**, not iPhones, says nothing of price ("No adverts. No account."), and has no added words on tablets and laptops, as Google's page on preview assets asks. The App Store set keeps the iPhone. The owner's first Google Play phone set stays until they choose.
- **Mended from the captures:** on an open fold the greeting lay over the Kaaba; in Arabic on a wide screen the scene faded out over the Kaaba, the dome and the mark (the fade was built for left to right only). Both on the preview.
- **iPhone run 51720195329** finished: no crash in any part. Its offline part is red only for the simulator's microphone (0 of 15 words by stream, 15 of 15 given by hand).
- **Not a fault after all:** the Makkah/Madinah pill of glass left behind after the live page. The tests open a debug build at START_URL, and `WebModel.swift` then sets `limitsNavigationsToAppBoundDomains` to false; opened that way on the live link the shell never reached the page at all (web bars, no script run). Opened as a reader opens it, the pill went each time, to Me, to Me and to page 2 (workflow iPhone glass, run 51742418311). Not tried: a live picture truly playing, since YouTube refuses the simulator.
- **App Store film:** Apple's page asks for footage of the app itself, 15 to 30 s, so it is filmed in an iPhone 17 Pro Max simulator (workflow iPhone preview, `scripts/iphone/preview.js`), not drawn round a phone. The app is for iPhone only, so no iPad pictures are asked for.

## 25 Dec, night: connected store pictures; the all-night iPhone run

- **Store pictures:** `scripts/panels` draws one 3D scene (three.js, in GitHub Actions) and cuts it into eight: App Store 1320x2868, Google Play 1080x1920, English and Arabic (Arabic runs right to left). The screens come from `scripts/store-shots.mjs <lang> raw`; the glass over the words is laid by `glass.py`. Workflow `panels.yml`. Not in the repo: the finished sets are in the owner's Downloads, "Al-Mauiza Store Pictures". The older `store/play-2.0` pictures (1080x2340) are taller than Play's two-to-one limit; use the new ones.
- **iPhone run 51720195329** (one Mac, parts one after another): looks, offline (King Fahd pages, saved surahs, plane mode and dead connection) and pressing every button on Home, Me and Settings all went through, no crash. Its pictures showed two real faults, both mended: a strip of sky with a hard edge under the clock on Makkah, Madinah and Studio (`haramain.css`), and Home's glass bars lying on the Memorisation map (`src/native/glass.ts` stopped looking before a slow sheet had risen). The part "away" stopped on the welcome of a wiped phone: the test's fault, mended in `Taps.swift`, not yet run again.
- **Open:** Recite given sound through a stream in the simulator follows 0 of 15 words, handed the same sound directly 15 of 15. Only a real iPhone's microphone settles it. Safari's engine still stops itself now and then in the button test (last: Playback speed).

## 24 December, evening: the iPhone app from the owner's own phone

- Owner's bug list from the phone is in the code (docs/release/BUGS_FIXED.md, last rows). Build add0189 (`Al-Mauiza-NEW-24-Dec-2.ipa`, given to the owner to test) opens and runs in Apple's simulator; pictures of Home, Listen, Me, the reader and the player seen in light, dark and Arabic.
- After that build: the now-playing bar's words in the light theme (2693e6d), not yet compiled or seen. It needs another IPA.
- `taps.yml` puts a finger on every button in the simulator, `iphone.yml` part `bars` films the bars for flashes. Neither has run yet: GitHub is short of Macs. Read them first.
- Not seen on any iPhone: the welcome, the Memorise note as Apple's sheet, whether the bars still flash, the tab bar drawing in on a scroll by finger, the surah's name in Control Centre.
- Speed: `perf.yml` now measures both versions on one machine; this version and `before-final-cycle` are about equal.
- Then: the last full round on the final commit, `final.py`, the 26-point report.

## 24 December, afternoon: the pinch, downloads, what is still open

- **Done:** two-finger zoom (`src/v2/pinch.ts`): stretched while held, set once on letting go, every word flies to its place. Measured by `look.yml` with `only=^pinch$`. Weak spot: 83 to 200 ms on letting go back to the printed page (QfPage is mounted and measured then).
- **Done:** downloads on all 8 hosts, both engines (run 51620374844). Staggered tanween in the font. The Me circle. Uncaught errors on a full device (bf1dcd7).
- **Open, Listen crash in Safari's engine:** about 1 in 60 rounds; the engine stops itself (SIGABRT). Nothing mended. Run 51633079957 prints its own reason (`SAID` and `WHY` lines in the job logs).
- **Mended, to be confirmed:** a skip on the player's slider was undone by its own rounding (9487fbc). Break it run 51634425466, `offline`: "the skip holds". The lost-internet message itself was right all along.
- **Then:** Press, Speed, Store pictures on the last commit; update and run `final.py`; the final report. `final.py` still calls the crash mended: it is not. Lower the accuracy marks of the earlier cycles for the tanween.

## 24 Dec, morning: the page crash is fixed (3b91825)

- Cause: the mini player was a named part of the screen slide. Without the name: 0 crashes in over 800 rounds on six machines (freeze run 51588144233), where the version before still crashed.
- Running on this commit: Press everything, Personas, Break it, Hard conditions, Ayahs alike, iOS build, and the preview build. Passed already: Check, Page fit, Offline proof, Flicker, Phone testers.
- Later the same morning: three of 18 press runs still stopped (Listen tab). The cause is the browser: Chromium 143 crashes, Chromium 161 does not (0 in about 350 rounds of the build that crashed). All checks moved to today's browser (b65f9dc) and everything started again on it: those are the runs to read. The Safari live page went through in the last run.
- Next: read those, add cycle 11 to the scores, fill in and run the report generator (final.py in the scratchpad), then the morning report.

## 24 Dec 2026: the final cycle

- State, scores and what is left: `../release/FINAL_RELEASE_REPORT.md` (84 of 100), `../release/RELEASE_PROGRESS.md`, `../release/REMAINING_OWNER_ACTIONS.md`. Dashboard: `../release/qa.html`.
- The Arabic app had shown the words of an ayah in reverse in Large ayahs (preview only, 23 to 24 December). Cause: `unicode-bidi: plaintext` on lines made of boxes. Text rules for Arabic must leave alone whatever sets its own `dir`. `scripts/order.mjs` measures it.
- A stylesheet loaded late stays loaded: a class name must belong to one screen (`tests/v2-welcome.test.ts`).
- Next, once the owner has given the keys: accounts and cloud saving, a TestFlight build, then the whole regression again.

## 23 Dec 2026, ninth batch: each tab its own, and speed

- The mark's tab holds only the Quran (practice, khatm, bookmarks, surahs read often, the juz); Makkah and Madinah only their own recordings, live stream and Taraweeh; Studio only studio recordings (`QuranPanels`, `here` in `Sanctuary.tsx`).
- Building a scene blocks the page for about 0.3 to 0.5 s on the laptop, and happened at every return to Home. Each is now built once (`worlds.ts`), the others in a worker (`sceneWorker.ts`), and the scene starts after the slide.
- While screens slide the dock and mini player stand on solid ground (`transitions.css`): a photographed bar loses its blur. A page that opens has no mini player over it.
- Madinah's umbrellas folded to 8% of their width at night and could not be seen; now 24%. They also stood outside a phone's frame; a near row now stands before the dome. They open only while something plays (owner), and move with the voice.
- The mark moves with the recitation (`uMk` in `scene.ts`). A host that does not let its audio be read gives no level, so there the scenes keep their own slow wave.
- Back at Home the mark gathers straight from its own loose points; the ribbon's opening plays once per launch.

## 23 Dec 2026, eighth batch: the opening, the flight, the recordings

- Home's opening: the Quran opens, then the ribbon flies in and is laid left to right, as in the owner's film (`mauiza-reveal/film.js`, ported to `markBody(k, time)` in `src/v2/mark.ts`), then one light. 5.4 s the first time, 2.6 s after that.
- The mark's shapes for each door (heart, grid and the rest) are gone; its floor is still water with a reflection, and Studio's is sand dunes, so neither shares the Kaaba's rings.
- Leaving the mark, its points fly to the header and the logo there turns solid (`uGo` in `scene.ts`, `data-coming` in `haramain.css`).
- The page's bar has the surah list (`.rd-list`), one tap instead of two.
- Four or more recordings of one reciter go behind one row and a sheet sorted by reader (`Takes` in `Browse.tsx`).
- No blur on Home's title as it comes in: an iPhone drew a pink line at its edge. Not confirmed on a phone yet.
- Surahs the length check turned away are listened to in CI (`scripts/align/heard.py`, `heard.yml`), beside recordings known to be right. The aligner's own model cannot transcribe: it failed the known ones too.

## 23 December 2026, seventh batch: Home opens on the mark

- Home has a first stop before Makkah: the Al Mau'iza mark in the scene's own points, its ribbon a solid body in gold measured from the logo (`mark.ts`, `markShape.ts`). The app always opens there; within a visit Home stays where it was left. The small logo in the header goes back to it.
- Its parts are doors: Read, Hifz, Recite, Hifz exam and the Hifz map. Held, the pages' points turn into what is behind the part; let go opens it. Nothing is written on the mark itself (owner): the headline names the part held.
- "Start Hifz journey" asks where to begin and how many pages a day, sets the daily goal and opens Hifz. After that the button continues at the last Hifz page.
- Between the mark, Makkah, Madinah and the Studio the points move as they always have: the owner did not want the ribbon between them.
- Not seen on a real phone yet. The still picture for browsers without WebGL (`public/scene-mz-*.webp`) is to be made from the scene.

## 23 December 2026, sixth batch: smooth moving about

- Back returns to the place a list was left at (`places.ts`), also when the list is still loading, and its rows do not slide in a second time (`data-back` in `enter.css`). The open tab tapped again goes to the top.
- A face flies from the link tapped to the head of that person's page and back (`face` in `places.ts`), for imams, muadhins and reciters.
- Screen slides move only transform, opacity and filter: a shadow in the same keyframes had put them on the main thread. Taps during a slide now count.
- Mini player, player artwork and imam portrait: the finger writes to the element itself (`swipe.ts`); before, each move redrew the whole app. The pull no longer jumps at 140 px, and a finger that stopped before letting go is not a flick.
- Sheets can be caught while still rising, and spring back when a drag is interrupted. Play and pause turn into one another; a new surah's name slides in.
- `scripts/smooth-check.mjs` (workflow Look) checks these in a real browser. Two checks that were failing by themselves are repaired: Look had no WebKit installed, and the offline check pressed a button removed with the reader's redesign.
- Home no longer jumps a second after opening (owner's screenshots): the play button's place is held while the first prayer feed loads, later openings show the last known prayer at once (`remember` in `haramain.ts`), Live stays put, and the "was prayed" note sits beneath the scene. The tail of the j in the title is no longer cut.
- Surah list redrawn to the owner's sample (`GoTo.tsx`, `reader/goto.css`): recent pages (`recent.ts`, this device only), surahs under their juz, one search for names, meanings and page numbers. Its book button opens Choose Mushaf: each of the three prints shown by its own last page (`reader/Mushafs.tsx`).
- Clear glass with "Match cursor to theme" came out brown (it fell back to the paper's gold): it stays clear.
- The owner kept the present design (23 December) and asked for it to lean to our own theme: pale gold and the dome's green on the app's ground, "Prayer by Prayer, From Makkah" as the headline, the play button at the end of its pill. He was also shown three new looks and three Taraweeh archives; the archive is still his to pick.
- Not seen on a real phone yet.

## 23 December 2026, fifth batch: one glass in every view

- `Cursor.tsx` is the glass behind the word being read in the printed page, large ayahs, translation and words, in reading, Recite and Hifz: it glides along a line and cross-fades to the next. Read words are blue and those to come grey in all of them (Hifz had no trail, translation had no glass).

- Long scroll (translation, words) while a reciter is followed: read words blue and coming words grey on every page joined, not only the one being read.
- The printed page cannot be dragged up or down. The browser tab shows the book alone on clear (`tab-mauiza-192.png`); home-screen icons keep their ground. 8K cut-outs in the owner's Downloads/Al-Mauiza Logo.

## 23 December 2026, fourth batch: page slides, custom theme, reading options

- Jumps (picker, arrow keys, the voice) slide the page as a swipe does; the page is fetched while the picker rests on it and drawn in its first frame (`readyQf`, `drawnQf`, `warmPage`). All V4 `@font-face` rules go in at once. Nothing new is stored: the Quran Foundation's font terms need a Developer Console account for that; the browser's own cache already keeps pages (7 days) and fonts.
- The page number rolls. New Home, Translation, Words and settings icons, drawn here.
- Custom theme: Green, Rose and Blue papers, three inks, page edges, eight glass colours (whole app), cursor glass or glow and in the theme's colour. Reading and Screen: follow my recitation, hide controls, keep screen on, Arabic headings.
- Memorisation switch back to its size. A paint-less fixed strip (`.edge`) stops iOS 26's blur over the top bar; not yet seen on a real iPhone.
- "Advanced Tracker" from the sample is left out: the app has one tracker, and a second switch would do nothing.

## 23 December 2026, third batch: vibration, the samples' glass, plain buttons
- Vibration everywhere it fits, from one place (`src/v2/feel.ts`, `haptic()` in `src/native/shell.ts`), with a switch in Settings. Works in Chrome on Android and so in the Play app. Safari has no vibration: only a tap on a real switch ticks (`Switch.tsx`); drags there need the native shell in `ios/`.
- Reader glass measured from the owner's samples: listening pill, the word's lens (`--lens` in `glass.css`), bar hairlines. The words view colours what was read and shows the font's own medallions.
- The owner asked for the glass on round buttons to go: `material.css` is deleted. Do not bring it back. Glass stays on the dock, bars, switches and sliders.
- `scripts/look.mjs`: `phone-light` and `phone-dark` picture every screen, `haptic` counts vibrations on the real controls.

## 23 December 2026, second batch: the reader redrawn, Arabic menus, voice
- Reader (Read, Recite, Hifz) rebuilt to the owner's samples: top pill, picker by juz, surah or page, settings card, word view (`src/v2/reader/`, `bars.css`). The Exam is reached from the card in Memorisation Mode.
- Recite: a glowing stop pill, read words coloured, the rest grey. The place search takes nothing from the Basmala or the Isti'adha (3:36 and 2:67 matched it), and a place found by listening calls no slip until three words were heard (`ears.ts`, `locate.ts`).
- Al-Burhaji out of step after a seek: his files are VBR and have no accurate seek table. `src/player/exact.ts` opens them at the exact frame (Worker `?from=`).
- Menus in Arabic: `src/v2/jsx.ts` stands in for React's JSX runtime and says each phrase on its way to the screen, from `words.json`, the names in the catalogue and the shapes in `words.ts`. A phrase it does not know stays English. The layout does not turn round.
- Recordings start sooner: hosts on screen are connected to ahead (`connect` in `playTime.ts`), and every play button has `data-warm`.
- Haramain feed: haramain.info answered with one recording on 23 December; the Worker now fills a short answer from the home page and its last good copy.
- Openings follow the theme; glass on switches; the mini player comes and goes.
- Copyright review written for the owner, outside the repo. Nothing was changed for it.

## 23 December 2026

- Opening: plain DOM outside React (`src/v2/opening.ts`), so the app loading beneath cannot make it jump; Arabic name at the bottom. App icon stays the book alone.
- Motion: tabs slide side by side in the dock's order; sections, rows and cards slide in from the side reading starts at (`src/v2/enter.css`).
- Mushaf: pages turn under the finger (`src/v2/pageTurn.ts`), the neighbours drawn ahead. The Look workflow films it (`LOOK swipe`).
- Tafsir in Arabic, English, Urdu, French and Hindi; the sheet scrolls instead of running over its buttons.
- Haramain: the Worker takes a prayer from haramain.info or from its blog, whichever has it first; Home says when a prayer is prayed and not posted.
- Al-Maasrawi in 19 riwayat, Al-Husary in 4. Surah cuts: `scripts/masrawi`, table `worker/src/masrawi.json`.
- Open: Hifz page 604 contrast, three small tap targets, WebKit blanks the Haramain scene for a frame or two on a theme switch.

## 22 December 2026, ninth batch: bars on a computer, square corners
- The glass blur has its own twice-clipped element (`.g-pane` in glass.css): on iPhones it was sometimes drawn as a rectangle behind the pill. Blur removed where it added nothing. `scripts/corners.mjs` (job in Look) films the corners in WebKit on a Mac.
- The bars take their `view-transition-name` only during a screen change (`transitions.css`): a permanent one switched the blur off in Chrome.
- `mobile-agent-testers` is installed as a Claude Code plugin; its cloud half is the repo `mushaf-testers`.
- The Go to list no longer slides sideways: its rows fit it, and panels that scroll up and down are locked to that.
- Liquid Glass UI (owner's reel, MIT): only its lens engine is taken, as the full kit needs React 19 and Tailwind. `Lens.tsx` puts it on the mosque, Listen, Go to and settings switches; `liquid/scrub-lens.tsx` is ours, on the same engine: the iOS slider (white capsule, clear glass while held), used by the player's position and by `GlassRange.tsx` for the ayah size (reader panel, Settings) and the Ramadan years. Loaded 0.7 s after a page opens; none under reduced motion or transparency, where the choice jumps.
- "Today in Makkah" and "Side by side" moved from Home to the Haramain tab, where they replace its plain list of the day's prayers. Dhuhr and Asr still open their video there.
- A read of all of `src/v2`, the player and the recogniser found 20 faults, all fixed: Back went nowhere after the page turned itself; a stream that died could not be restarted; a tap while offline left the old surah playing under the new name; the next surah now starts with nothing awaited (locked iPhone); the microphone could stay on after leaving; slips vanished when the microphone was restarted, and went unmarked in a surah begun on the next page; a page turned by hand while reciting bounced back and counted a slip; the sleep timer; "Hear it" the second time; Recite's runtime kept for offline; older saved audio and half-finished downloads can be removed. Tests: `tests/v2-faults.test.ts`. Not tried on a phone: the locked-screen follow-on and the microphone race.
- Design faults fixed from CI screenshots: the time machine by day, pause signs floating into the line above in Large ayahs (WebKit), the play pill cut short, the wordmark over the Kaaba, "Fajr in" under the dock, double arrows, selects and switches, the live dot. A lens on a tinted panel was black (`liquid/under.ts`).
- The tab bar has the same glass lens as the switches (`Dock.tsx` is now a host; its own spring code is gone). A lens on a glass surface reads that surface's `--g-tint`, and re-reads its colours at each press.
- Usamah Abu Zaid (`abu-zaid`) and Khalifa Al-Tunaiji (`tunaiji`, verse timings for all 114) added; sources and why in `LICENCES.md`.
- `simulator.yml` photographs the published preview in real iOS Safari (free Mac runner). Playwright's WebKit draws no backdrop blur, so corners and glass are judged there: round, blurred, both themes.
- Large ayahs in Safari: a pause sign follows a space in the text, so the font had no letter to hang it from; `.vs-stop` lowers it for display only.
- A mouse pulling the mini player started the browser's own link drag; it now swipes between surahs as on a phone.
- The tab bar and mini player grow with the window (`--bar`, 1.15 to 1.75).
- Haramain's title keeps to the left half, clear of the Kaaba and the dome.
- Yasser Al-Dosari's photo replaced everywhere by the owner's (`dosari-2.webp`: a new name, as photos are cached for a year).

## 22 December 2026, eighth batch: a computer's window, open-mushaf fixes, no Classic page
- IndoPak opens as two pages on a wide screen (its own numbering, 1 and 2 facing).
- While a recitation is followed, the facing page dims with the lines around the one being read.
- Recite and Hifz have the Translation view: this page's ayahs, each with its meaning; in Hifz the meaning stays as the cue while the words are hidden.
- The Classic page is removed at the owner's request; a stored choice of it reads as King Fahd. It was also the offline page: with no internet the page now shows as Large ayahs, from the app's own text.
- From 1200 px the screens take the window (1440 px of layout), and grow 1.15 to 1.6 times on larger monitors; the player has two columns.
- `scripts/look.mjs` (workflow Look) takes stills of all this in about two minutes.
- Those stills caught a page drawn without its stylesheet after `ReadingPage` left the reader; `QfPage` and `Verses` now import `reading.css` themselves.
- Six solid logo ideas are with the owner (not in the repo); no icon changes until one is picked.

## 22 December 2026, seventh batch: the owner's phone notes
- Reader: the strip behind the clock takes the paper's colour (`tintEdge`).
- Back to Home from Hifz could be an empty screen: scroll restoration is off, panels further down move without fading, and a hung screen transition is dropped after 1.5 s.
- Reciter of the day removed. A Ramadan's page is Play, download, find, and one line of imams.
- The moon is gone everywhere but the theme switch: the scene's disc earlier today, now the crescent beside a year heard in full.
- Dock: the glass lens stops at the ends of the bar.
- Pages 1 and 2 no longer draw empty surah banners below their last line; the 21 pages ending at line 14 name the next surah in line 15, and the page after opens with its basmala instead of a second banner.
- Player: one screen tall, tools under the play button, never over it.

## 22 December 2026, sixth batch: sounds, a clean Makkah scene, Al-Juhany complete
- Press sounds on Recite and Hifz links and the microphone button; a fuller opening sound. It plays only while the logo shows: a browser that blocks sound before a touch (iPhone) opens silently unless the logo is tapped (`sounds.ts`).
- Makkah and Madinah: the moon disc, the loose dust and the near side of the arcade no longer hang in the picture. The Kiswah and every other body gather in grains with their lights instead of appearing (`scene.ts`, `uGrow`).
- The dawn and dusk sweep is back on iPhone: pictures stand in for the live scene while it runs (`theme.ts`).
- Al-Juhany, Ad-Duri: At-Tahrim (66) found on archive.org, so 114 of 114. How it was checked: `scripts/refresh-catalog.mjs`.

## 22 December 2026, fifth batch: mistakes turn red at once
- A wrong or missed word is called about 0.4 s after the reader stops; before, it waited for the next word (`judge.ts`).
- Changed vowels: a small network of ours on the model's fourth layer (`vowel.ts`) catches about half, endings included (one in fifteen before).
- Figures, and what is still missed: `RECITE_JUDGE.md`. Not checked on a phone.

## 22 December 2026, fourth batch: translation view, offline, downloads, biographies

- **Translation view** (`src/v2/TranslationView.tsx`): the Mushaf as one long page, each ayah with its reference, menu and meaning. Button in the reader's top row; also in the display panel and Settings.
- **Reading offline**: `mushaf-layout` is precached, the reader's translation is kept by itself, Settings shows what is ready. The King Fahd and IndoPak prints stay online and fall back to the Classic page.
- **Listening offline** (`src/v2/downloads.ts`, `SaveAll.tsx`): download a whole mushaf, a whole Ramadan, Juz 'Amma or one surah. A lost connection is waited out, the queue survives closing the app, space is checked first.
- **Biographies**: `data/bios.json` for the reciters without a Haramain profile. Phones show one or two sentences, then "Read more".
- **Portraits**: seven added (see LICENCES.md). Ali As-Sudais still has none.
- **Badr Al-Turki** had stopped working for everyone (the centre changed its links). The Worker is already repaired and deployed; the new app goes straight to the centre.
- `scripts/offline-check.mjs` runs in CI with the network cut off.

## 22 December, after the owner tried it on an iPhone

- Hifz came back from Recite with its lines narrow and cut off: the page was measured before its font was in use. It now measures again when the font arrives (`QfPage.tsx`, `scripts/fit.mjs`).
- The place shows from the first telling sounds, and a wrong word turns red (`judge.ts`; figures in `RECITE_JUDGE.md`).
- Not checked: the new build on a phone, and how long a phone takes to compute.

## 22 December, second night: recitation, reader, exam, settings, scenes

**Built** (branch `rebuild`)
- Recite: a new judge (`src/recite/judge.ts`, how and how well in `RECITE_JUDGE.md`), a soft sound on a mistake, an opening sound.
- Reader, Recite and Hifz redesigned; Large ayahs; Exam; Settings page with streak, language, theme, accent, paper.
- Studio scenes: the Makkah Gate by night, the Cave of Hira, a sky of 114 stars. Night scenes drawn at full resolution and less white. Lanterns in Ramadan.
- State of the 100 ideas: `IDEAS.md`. Speed: `SPEED.md`. Decisions: end of `DECISIONS.md`.

**Known limits**
- (Vowels: see the fifth batch.) A dropped shadda is not marked. Measured on professional reciters with edited audio, not on learners.
- Nothing was checked on a real phone: microphone, sounds, tilt, pinch, hold to hear, heat, smoothness.


## 22 December: Home redesigned to the owner's picks

**Built** (branch `rebuild`, not `master`)
- New scene (`scene.ts`, `sceneGeometry.ts`): Kaaba, Green Dome on its white base, open mushaf. It answers the reciter's voice, on iPhone too in WebKit.
- Home: three-way switch, name that fills, five arches, large and small panels, Taraweeh rings, studio reciters. Rings also in the Library's mosque tabs.
- Sky, moon phase and last-ten-minutes seconds follow the mosque's real time.
- Fixed: dock labels too pale by day, the next ayah's letters cut off in the player, a name off-centre in small round avatars, a blank Home without WebGL (still pictures in `public/scene-*.webp`).

**Not done**
- IDEAS.md lists the ideas still part done or not started.
- Known faults left: Recite shows 100% before reciting; mosque names differ between screens; Listen opens a page titled Library; the surah page has no back link; the desktop player is sparse.
- Nothing was checked on a real phone. Frame rate, sound reaction and heat need a real iPhone and a cheap Android.

## Morning summary for the owner (night of 21 to 22 December)

**Built overnight**
- Sheets stop 56 px below the top of the screen (was 24), so Settings' title is no longer cut off at 1280 px; the 1280 px and keyboard-walk notes are logged below.
- Light theme: text on the dark ink buttons was dark on dark. Seen in the be4083b shots on the empty player ("Taraweeh from Makkah" unreadable) and the play/pause button. All seven such buttons now take `--on-ink` (cream on paper, unchanged at night).
- The player's bottom bar keeps "Up next" on one line.
- Round 9, more reciters with word timings: four new reciters, `qdc-afasy`, `qdc-sudais`, `qdc-husary`, `qdc-minshawi`, tagged "Word by word". They play Quran.com's own files and take Quran Foundation's word segments for those exact files. Our existing copies of these sheikhs are unchanged and get no QDC timings. Details below under "QDC word timings".

**Unverified**
- QDC timings are checked by machine only: duration, every word present, starts rising, the end inside the file. **Not one has been checked by ear.** The brief asks for a spot check by ear at three points of a long surah before these are called word-timed. Please listen to Husary and Sudais on a long surah (e.g. 18 or 67) with the Mushaf open. If the box is off, set their `granularity` in `TIMED` to `'ayah'` (data.ts), or remove the `QDC` entries.
- Seen in the ac72d79 shots (run 50759947363): the empty player's button and the play button read cream on ink, "Up next" fits on one line, and Settings at 1280 px shows its grabber and title. Check for 972cad4 was green (run 50760301742). The preview was rebuilt (mushaf-preview run 50760585067, green). No QDC reciter is in the shots yet.
- Unchanged from before: the ayah stage in a player shot, iPhone WebKit's Glass Lab crash, the VBR seek drift on Burhaji.
- Search's monogram avatar (Ali As-Sudais, no photo) shows its Arabic name pushed to the left edge of the circle in the iPhone shot. Not fixed; the cause is not found.

**Next**
- Your ear check of the QDC reciters (above). Then add more from the same route: Shuraim (10), Abdul Basit (2, 1), Shatri (4), Rifai (5), each one line in `pairs` (check script), one `SOURCES` entry and one `QDC` row.
- The Burhaji CBR copy (Round 9, the drift fix).
- The Recite summary card has no shot yet. Add one to `scripts/shots.mjs`.

## Now

Phase 1 (foundations), started 9 December 2026 on the owner's go-ahead. The owner answered questions 1, 2, 3 and 6 (see DECISIONS.md); the rest follow my recommendations.

### Done in Phase 1 so far

- Preview storage isolation (`src/storage/ns.ts`); production names unchanged and tested.
- Quran text integrity test (`tests/quran-integrity.test.ts`): SHA-256 pins on every Quran and translation file, ayah-by-ayah cross-check against Tanzil (4 known alef variants listed exactly).
- CI on every `rebuild` push (`check.yml`). Preview auto-built from `rebuild` by `notyousha/mushaf-preview` `.github/workflows/build.yml`.
- Design tokens, spring motion, Glass in tiers A/B/C, reading page with ink-fitted bubble and hidden mode, listening pill: all on the hidden Glass Lab, `https://notyousha.github.io/mushaf-preview/#/lab`.
- Microphone test, `#/lab/mic`.
- The 2.0 shell at `#/2`, rebuilt screen for screen from the prototype (`docs/rebuild/prototype/`, the owner asked for "same to same"): Home, Library (time machine), full Player, Mushaf, Recite, Hifz, Middle-ayah challenge, plus Reciters, Search and surah pages. Real catalogue, playback, saved position and printed pages throughout. Instrument Sans and Serif self-hosted (OFL).
- Finding: Library tabs (Makkah, Madinah, Studio) with imam photos and a year grid; a page per Ramadan (surahs with who read them, filter by imam, surah finder); a page per person; search across names (either script), Hijri and Gregorian years, mosques and surahs.
- Dock lens moves on Apple's reposition spring (damping ratio 1, response 0.4 s; WWDC 2018 *Designing Fluid Interfaces*): lifts evenly, stretches only along its travel, never overshoots, and can be dragged with momentum. The owner said the old one went "too much to the right": it grew to 1.22 times its width while moving.
- CI screenshots on WebKit (iPhone 14) and Chromium (Pixel 7) on every push (`.github/workflows/shots.yml`, artifact `shots`). 9 Dec baseline: bubble centred on its word within 1 px (2.8 px worst) and inside it on both engines; scrolling at 16.7 ms p50 and p95 with the CPU throttled 4x on the old app, a reciter page and the lab; no page errors.

- Lock-screen controls (next, previous, seek, follow-on at the end of a surah).
- Motion: page changes use the View Transitions API (push, pop, up for the player, page turns); bottom sheets track the finger, rubber-band and close on a projected flick; Apple's sheet curve.
- Six Mushaf papers (White, Cream, Gold, Grey, Dark, Black) and text size, in a solid panel from the Aa button.
- Apple review fixes: scroll edge fades under the dock and the Mushaf bars, focus rings in the app's cream, errors announced, Reduce Transparency and Increase Contrast honoured, names never break at the hyphen.
- Home Haramain cards carry real photos (Kaaba centred; the Prophet's Mosque at night). Licence unconfirmed: see LICENCES.md.
- Madinah 1441 (2020) restored from a second archive, with who recited each surah; Worker deployed 9 Dec (version bfe5854b). Makkah 1443 still withheld (mixed item). See DECISIONS.md.
- Recognition test page `#/lab/recite`: Tilawa v3 lite, on device, al-Fatihah. Owner's iPhone (iOS 18.7, Safari) on 9 and 10 Dec: followed all of al-Fatihah to 1:7:9, no false mistakes, 0.25-0.27 real-time factor, 1.6 s load from the phone. He found each word slightly late: the bubble now glides in 170 ms (was 420) and the mic sends every 40 ms (was 100); the model's own step is 320 ms. Fixed: the bubble stopped gliding after its first line change (also in the player).
- Recite and Hifz follow the voice (10 Dec), on the owner's go-ahead from that test: `src/v2/useRecitation.ts`. Recite moves the bubble, marks confirmed mistakes red and unsure words amber, a faint line under the word expected next, and turns the page. Hifz reveals each word as it is recited. Passage = the page's first surah from its first ayah to the surah's end. First tap downloads the model (48 MB, once), second listens; later it preloads from the phone. Not yet tried on the iPhone.
- Reciter pages show studio recordings only; the Ramadans an imam led are under his mosque tab (`#/2/library/makkah?imam=...`), because a Taraweeh night is shared with other imams.
- Lock screen shows the surah's own artwork (drawn on a canvas, offline) and the mosque and Ramadan for Taraweeh.
- Dock lens glides to Mushaf, Recite and Hifz too (the dock stays mounted and slides away). Search lights the Library tab.
- New logo (owner's pick, 10 Dec): الموعظة in Cairo ExtraBold, cream on night with a gold rule. App icons under new names (`app-cairo-*`), header wordmark, splash, lock-screen fallback. Board: https://claude.ai/artifact/8vgxnnv5VhCdYKEkjUDVb4. `store/twa-manifest.json` (Play icon) still points at the old `mark-512`: owner's call with the next Play release.
- Quran app teardown, public sources only: `COMPETITORS.md` (Tarteel, Next Ayah, Nextayah, Recite Quran, Khushu and more; latency, features, gaps).
- Reciter photos: HD sources found for 16 of 32 (`hd-photos/sources.json` in the session; 9 with a Commons licence), cut out and framed alike by `.github/workflows/photos.yml` on the `photo-sources` branch. Warm white chosen by default; not yet in `public/`.
- Design research with sources per screen: `DESIGN_RESEARCH.md`.

### Still to do in Phase 1

- Owner test of Recite and Hifz with the voice on the iPhone.
- Owner pick: warm or pure white behind the reciter photos.
- Owner review of `#/2` on the iPhone.
- Owner decisions: the source and licence of the two Home photos; whether to re-check Makkah 1421 and 1422 (they match the Madinah archive to the second); whether to fill Madinah 1415, 1423, 1437 and 1443 from the same archive.

### How to deploy the audio Worker

No CI deploys it. It lives on the owner's personal Cloudflare account (workers.dev subdomain `mushaftarteel`), not ICNL's. Run `npx wrangler login` in `worker/`, then `npx wrangler deployments list` must find `mushaf-audio` before `npx wrangler deploy`.

### Honest limits on `#/2` today

- Recite and Hifz follow one surah at a time. On a page holding several (e.g. 604), they move on to the next surah once the last word of one is heard, without closing the microphone (10 Dec), and in Recite a tap on a word in another surah follows that one. Tested in code with the engine mocked; not yet tried on the iPhone, where the real engine ends one session and starts the next mid-stream.
- The Mushaf bubble follows a recitation only where timings exist: word timings for Muhammad Burhaji and the Makkah years aligned so far (the alignment campaign is still running), ayah timings for the nine mp3quran reciters. Untimed reciters get no listen button on the page rather than a wrong bubble.
- A Mushaf page is 15 lines of 42 px; in Safari with its toolbars the last lines sit under the floating tools and the page scrolls a little. Installed (full screen) it fits.

### The Haramain pages (haramain.info), 20 December

On the owner's request ("everything": LICENCES.md). Routes on `#/2`:

- `#/2/haramain` (and `/makkah`, `/madinah`): Makkah | Madinah toggle with the sliding thumb; the page's gold and green are registered colours (`@property`), so the switch animates them over 1.4 s and swings the glow across (`--dir`); title swap with blur; Play the latest recording; Watch Live; today's strip (five prayers, Saudi time, who leads, progress lines, next prayer counting down, past prayers playable once posted); the serving imams as arch portraits; "Earlier This Week" (who led each prayer each day, each cell playable); Jumu'ah, Taraweeh, Tahajjud and other prayers of the last nine days; link to the day archive.
- `#/2/haramain/imams`, `#/2/haramain/muadhins`: arch grids, serving and former imams, by mosque.
- `#/2/imam/<haramain id>`: arch portrait, names in both scripts, Play the Latest, Complete Quran (when the app has his studio mushaf), biography card with source and facts, his prayers this week (with Watch for the video), his Ramadans and studio recordings from the existing person page. The app's person pages link here ("Biography and this week's prayers").
- `#/2/muadhin/<id>`: portrait, names, his adhan videos of the last nine days.
- `#/2/live/makkah|madinah`: the Saudi Broadcasting Authority's stream in a `youtube-nocookie` frame (the video haramain.info finds live, else the channel's live stream), with an Open in YouTube link and an offline message.
- Home: a "Today in the Haramain" card.

Data: `data/haramain.json` (33 imams, 41 muadhins) and `public/haramain/` (74 portraits, 360 px WebP, 944 kB, runtime-cached, not precached) from `scripts/build-haramain-people.py`. The scraped `lead` lines were a 404 message and are dropped. 24 imams link to people the app already had (`roster`); ids stay stable.

Prayer times are worked out on the device exactly as haramain.info does (Umm al-Qura, Fajr 18.5°, Isha 90 min after Maghrib or 120 in Ramadan, their per-mosque minute offsets, rounded up): Makkah on 21 Dec 2026 gives 05:33, 12:20, 15:23, 17:45, 19:14, as their site (`tests/haramain.test.ts`).

Freshness: the Worker's `/haramain` (deployed 20 Dec, version df5cb751) asks haramain.info's `/api/recent/`, again with `?again` when it is STALE or empty, then the home page's embedded copy (the API answered with no recordings for hours on 20 Dec), and keeps the last answer with recordings for 14 days so an empty answer cannot wipe the days; cached 2 minutes. The app asks every 3 minutes while a Haramain or day page is open, and again on coming to the front (over 90 s since the last) and on going back online. Worst case from haramain.info posting to the app showing it: their cache (about 20 s) + 2 min Worker + 3 min app poll, so about 5.5 minutes with the app open; at once on opening. The Saudi day turns at 21:00 UTC everywhere.

`/salah` (the day archive) now merges the live feed (Dhuhr, Asr, Jumu'ah, Taraweeh, Tahajjud, Eid; one per mosque, day and prayer, the live feed's version winning) into the Blogger posts, and the Blogger path reads Ramadan nights (Taraweeh and Tahajjud, one prayer a part with its own imam), Hijri-titled posts and short month names. Recent days are cached 2 minutes (was 15).

The hero scene (`src/v2/sceneGeometry.ts`, `scene.ts`, `listen.ts`, `HaramainScene.tsx`; plain WebGL 1, no library) is a port of the prototype the owner approved on 20 December after judging the first version not realistic (Kaaba see-through, dome looked generated). Prototype sources are kept in `docs/rebuild/scene-prototype/`. Geometry in metres: the Kaaba at 11.03 x 12.86 x 13.1 m with the hizam's script pattern, the door and sitara, qanadil, corner edges, shadharwan, the Black Stone's silver frame, the Mizab, Hijr Ismail and the Maqam Ibrahim; tawaf turning counter-clockwise; three tiers of 64 lit arches; six minarets; the clock tower. Madinah: the Green Dome on a pointed two-centred profile (arc radius 1.8 x the drum's) over an octagonal drum with lit windows, the finial and crescent, the silver dome, the roof domes, the parapet, the two-tier facade, four minarets with three balconies, umbrellas that open over about 2 s while a recitation plays, and worshippers in rows. Correction from the owner, applied in the app (the prototype copy still has the old side): the door, the sitara and the Maqam sit left of centre on the door face as you face it (s = -2.35), and the Black Stone on the left corner (-KW, +KD). Solid bodies (the Kaaba box near black, the dome's lathe and base dark green) are drawn first with depth writes and polygon offset, then the points with the depth test and no depth writes, so nothing is see-through; the bodies fade with the morph as in the prototype. While a recitation plays: beat rings over the floor and worshippers, a shimmer on the gold, noor rising, the umbrellas opening, the camera 14% closer. Real level and beats only for audio from our mushaf-audio Worker (it sends CORS): the player's own element is untouched, because createMediaElementSource on it is permanent and would silence every later surah from a host without CORS (and can stop on a locked iPhone); instead a second, inaudible element plays the same Worker file at the same place into an AnalyserNode (`listen.ts`). It is off on iPhone and iPad (a second playing element can take the lock-screen controls) and under Save-Data, and costs a second download while the hero is on screen. Everywhere else the scene knows only that something is playing: a gentle constant level and no beats. Points: about 31,000 on a large screen, 16,000 on a phone and 8,000 on the Home card, thinning dust and floors first (to a fifth of them) before any building point; pixel ratio capped at 1.5 on a phone and lowered when frames run slow; no frames off screen or hidden; one still frame under Reduce Motion and on the card; no WebGL leaves the gradient. CI shots now also play a Makkah 1440 surah from the Worker and open the hub, recording each audio element's progress (`report.json` scene.desktop-playing / iphone-playing). Not yet seen on the owner's iPhone.

### Dock: Home in the middle (Round 1, 21 December)

Five tabs: Mushaf, Listen (the studio and reciter library, `#/2/library`), Home, Haramain (hub, imams, muadhins, live, daily prayers), Recite. Hifz leaves the dock: it is a mode of Recite, reached from Recite's header (the eye icon) as before; the Challenge is unchanged. New Listen (headphones) and Haramain (dome) icons. The native iOS wrapper's tab enum (`ios/Sources/AlMauiza/Model.swift`) is updated to match the names the web publishes; not built (no Mac here). Recite's segmented Recite/Hifz/Challenge control from the brief is not built yet.

### Player: previous and next surah (Round 5, 21 December)

Large previous and next surah arrows either side of the controls, the 10 s skips now smaller beside play. They go to the next released surah by the same reciter (`Player.near`, from the same released list as the lock screen's next and previous), and are disabled past either end with the reason in the label. Hover and focus rings for the website. Not yet done from Round 5: long-press seek, artwork swipe, the verse stage, ayah ticks, up next, another voice.

### Word following after a tap (Round 9 bug, 21 December)

The owner saw the bubble run ahead of or behind Sheikh Burhaji after tapping a word. Findings:
- In read mode a word tap did not seek at all: it toggled reading bare. Now, while a word-timed recitation of that surah is followed, a single tap on a word plays from that word; a tap on bare paper still toggles bare, and double-tap still zooms.
- The seek lands 20 ms past the word's start (`src/v2/follow.ts`). Landing exactly on it read back as 5959.999 ms for a 5960 ms start and boxed the word before. Checked against every word of Al-Fatiha and Al-Baqarah in Burhaji's data (`tests/follow.test.ts`); no gap in that data is 20 ms or shorter.
- After the leap the bubble reappears on the new word rather than gliding from the old one (`ReadingPage` `leap`).
- The likely cause of drift that lasts: Burhaji's files (`/b/{n}.mp3` through the Worker) are VBR with a Xing header (frames from 80 to 224 kbps, checked on Al-Baqarah). Browsers seek a VBR MP3 by the Xing table's 1% steps and then report the time asked for, not the time of the audio they landed on, so after any seek (a tap, the slider, resuming a saved place) the reported time and the voice can differ by up to seconds, in either direction, until the next seek. Played from the start without seeking, the time is exact. The fix is a constant-bitrate copy of the 114 files (re-encoded, hosted where the Worker can serve it); not done tonight: it needs about 3.5 GB through this laptop and a host to upload to. Until then the timings themselves (from QUA, same recording: the last word of Al-Baqarah starts at 7,792 s, which fits the file) are not the problem.
- Not checked by ear, and not checked in WebKit.

Limits: a Jumu'ah khutbah, and a prayer posted with no surah named (all of Ramadan 1446's daily posts on the Blogger feed have blank passages), are not listed, because the player names a recording by its surah. The live feed covers nine days; older days come from the Blogger feed only (Fajr, Maghrib, Isha, Jumu'ah, Ramadan nights). Not yet tried on a real iPhone or in the Play app.

### Theme: Mushaf paper, dawn and dusk (Round 2 item 6, 21 December)

`src/v2/theme.ts`: Automatic (the phone), Light or Dark, stored as `v2-theme`; the resolved theme sits on `<html data-v2-theme>`. Light ("Mushaf paper") is warm off-white with ink type and the gold and green deepened to read as text (tokens.css, glass.css, haramain.css; hairlines in shell.css now use `--fg-rgb`, white by night and ink by day). Changing it runs a View Transition: `@property --sweep` 0% to 136% over 1.05 s on `cubic-bezier(.5,.05,.2,1)`, the radial mask rising from the foot to light and falling from the top to dark (transitions.css). Reduce Motion, or no View Transitions, switches at once. The moon to sun icon is `ThemeButton.tsx` (bite slides off, rays turn in, 0.6 s), in Home's header; Settings has Automatic / Light / Dark. The point cloud has a day mode (`uDay` in scene.ts: pale points turn ink, gold and green keep their hue, deepened), switched at once inside the transition so the sweep reveals it. The Mushaf's automatic paper now follows the app theme. CI shots run light, with `-night` shots and `v2-sweep` caught 480 ms into the dusk sweep. Chromium shows the sweep correctly; Playwright's WebKit (iPhone emulation) draws the old snapshot at a third of its size and the new one unmasked, which may be the emulator's device-scale handling: **not yet seen on a real iPhone**.

### Home, "the Sanctuary" (Round 1 and Round 2 item 2, 21 December)

`screens/Sanctuary.tsx` heads Home: the live scene of the chosen mosque (same stored choice as the Haramain tab) with the Makkah/Madinah switch and the local time, then one-tap cards: Continue (last recitation, a mataf ring for progress where the duration is known), next prayer (countdown, the scheduled imam's face), the latest prayer (plays it), Watch live (both mosques), Taraweeh (tonight's in Ramadan, otherwise the archive of that mosque) and Continue reading (the last page read, now saved as `v2-last-read`). A card with nothing real is left out. Then the Salah dial: a 24-hour ring, midnight at the top, five beads at the computed times, the hand at Saudi time, the arc from the last prayer filled, the next bead pulsing (still under Reduce Motion); a bead or the list under it shows who leads and plays the recording once posted. Then "This week in" the mosque: the schedule's imam for each prayer as faces linking to their pages. The old "Today in the Haramain" card is gone (the scene replaces it). On a phone the hub's scene now looks 16 m (Madinah) above the subject, so the Green Dome sits below the Arabic title (`lift` in scene.ts).

### Recite tab, three modes (Round 7, 21 December)

`ReciteModes.tsx`: Recite · Hifz · Challenge as a segmented control at the top of each (in the Mushaf bar for Recite and Hifz, where the title was; above the Challenge's heading), remembered as `v2-recite-mode`; the dock's Recite tab opens the last mode. Session summary card and the memory calendar are not built.

### Player, rest of Round 5 (21 December)

The ayah stage (previous fading upward, current, next dimmed below; a tap plays from that ayah) where the recording is timed; ayah ticks on the scrubber and, while dragging, a bubble with "Ayah 12" and its first words (from the pinned layout); the artwork follows a sideways drag and changes surah past 90 px or on a flick, the neighbour's name peeking; Up next (a sheet of this reciter's next surahs). The mini player's progress is a ring round its play button and it swipes between surahs (`swipe.ts`). Long-press seek not done; the rest of Round 5 is below.

### Player, Round 5 finished (21 December, night)

- **Voices** (bar, was "Other years"): "Hear this surah from another imam", a sheet of every Ramadan (Makkah, Madinah, with who read it) and every studio reciter with this surah; the ayah carries over where both recordings are timed (the other's timings are fetched on the tap), otherwise it starts at the beginning. Reciters with two recordings show which. "Every Ramadan of this surah" links the time machine.
- **Repeat** cycles Repeat, Surah (the old loop), then on timed recordings this ayah 3 times and 5 times ("Ayah 2/3"). It reads the audio clock every 50 ms so the jump back lands before the next ayah's first word; a seek away or another surah ends it.
- **Save for offline**: arrow at the player's top right, a progress ring while saving (tap to stop), a tick when saved (tap to remove, with a confirm). The existing chunked IndexedDB downloader (`src/v2/downloads.ts` wraps `CatalogSource.fetchSurah`; the engine already plays a saved copy first). Jobs outlive the screen. Not offered for daily prayers.
- **Haramain artwork**: Taraweeh years and daily prayers show the still scene of that mosque, lit by day for Dhuhr, Asr, Jumu'ah and Eid and by night otherwise (`HaramainScene` `day` prop), the imam's arch portrait where known (haramain.info id through `voiceId`, or the daily prayer's `imamId`, now the prayer reciter's `photo`), and "Isha · 20 Dec 2026 · Masjid al-Haram" or "Ramadan 1446 · An-Nabawi". The where-tag now also names the mosque for daily prayers (it said STUDIO).
- **Shared element**: the mini player's tile and the player's artwork share `view-transition-name: np-art`, so the tile grows into the artwork on the rise and shrinks back.
- Sleep "end of surah" was already there (10 Dec). Speed already had 0.75 and 1.25.
- Seen in CI shots (8c7e2e8, run 50737779328): desktop shows the Madinah scene with the Green Dome in the art and the caption; iPhone WebKit drew no scene in the art (the gradient shows; WebGL in CI WebKit is unreliable), so **the scene in the art is unverified on an iPhone**. No arch portrait in the shot: Madinah 1446's Al-Fatihah has no single imam id. Long-press seek is still not built.

### Round 8: Listen, Search, Settings, states (21 December, night)

- Listen (Studio tab): chips All, Haramain imams, Complete, Downloaded; "Recently played" first (`v2-recent-played`, ids of the last 12 studio recordings played, written in Shell's `play`); reciters as arch portraits. Downloaded says honestly when nothing is saved.
- Search groups: People, Surahs, Years, Prayers, then In the meaning. Prayers matches prayer names in English or Arabic (links the daily prayers) and haramain.info imams not already among People (links their page). Recent searches and suggestions were already there.
- Settings sheet as grouped lists: Appearance (theme, glass, photos), Haramain (default mosque, the same stored choice as the Haramain tab; card tilt), Practice (daily goal), Downloads (storage meter of saved audio against free space, each reciter with surahs and size and Remove; a skeleton while reading, an error with Try again). Text size and paper stay in the Mushaf's Aa panel; notifications left out (no permission flow exists).
- Long sheets now scroll their body; the grabber and Done stay put (Sheet.tsx). Done was dark text on dark in the light theme; fixed. Light sheets are thicker (0.92).
- Daily prayers load behind row-shaped skeletons. Other loading lines (the Haramain feed note) were already honest sentences with Try again.

### QDC word timings (Round 9, night of 21 December)

- Source: `api.qurancdn.com/api/qdc/audio/reciters/{id}/audio_files?chapter={n}&segments=true` gives the file's `audio_url`, its length in whole seconds, and per ayah `[word, startMs, endMs]` segments. Licence: Quran Foundation terms, as `qf.ts` (LICENCES.md).
- Catalog: `scripts/refresh-catalog.mjs` routes `qaf`, `qsd`, `qhs`, `qmn` point at `download.quranicaudio.com/qdc/<path>/<n>.mp3`; all 114 measured for each. They sort after the original copies, so tapping a sheikh still opens our recording first. The new one sits in his switcher.
- Gate: `scripts/check-qdc-timings.py` (ffmpeg reads each file's real length) keeps a surah only if the API's `audio_url` is the catalog URL, the lengths agree within 1.5 s, every ayah is there, every word our layout has gets a start, starts rise through the surah, and the last segment ends inside the file (0.1 s grace). Kept 337 of 456: Mishary 56, Sudais 92, Husary 96, Minshawi 93. Mishary's data often skips a word. Sudais 3, 4 and 5 differ from their files by 38 to 98 s. Minshawi 9:15 has no word 1.
- What the data does: entries without times (`[1]`) are dropped, and a word read twice (Husary 2:2) keeps its first start, so the box waits on the newest word through a repeat.
- App: `src/mushaf/data.ts` `QDC` (ok lists), `qdcSurah` (the same reading as the script), fetched a surah at a time in `loadSurahTimings` and registered `word`. At runtime a file other than the one we play gives no timings. Test: `tests/qdc.test.ts`. The CSP already allowed both hosts (`tests/csp-hosts.test.ts` passes).
- Not checked by ear (see the morning summary).

### Website check at 1280 px, keyboard walk, Round 7 extras (21 December, night)

- Shots now run at 1280 x 800 too (Home, Listen, Studio, Search, Settings, daily prayers, Mushaf, Haramain, imams). Seen at b0544d2 (run 50740547981): Studio's arch grid five across, Search, Home; Settings at 1280 showed the two faults fixed in be4083b (selected segments dark on dark in the light theme; the light sheet see-through).
- Keyboard walk (`report.keys` in the shots artifact, `keys-*.png`): Tab through Home, Studio, Haramain, Search and the Mushaf at 1280, 24 stops each. Every stop is on screen and shows the gold ring; the order follows the reading order (Home: header icons, mosque switch, cards, dial beads Fajr to Isha, prayer chips, this week's faces; Mushaf: back, title, bookmark, tools, Recite, dock). Search starts in its box (autofocus), so the first Tab goes to the suggestions. No skip link; the dock is last everywhere.
- Recite summary card: pages, words, % right and minutes listened (summed over the stretches the microphone was on); up to four ayahs with slips: in Hifz each restarts the test from that ayah ("Recite again from"), in Recite each is heard. Mistakes stay word colour only on the page.
- Memory map: opens with today's Hijri date, held and due counts, the last four weeks as cells labelled with the Hijri day (shaded by pages last recited that day), and a ring on pages held but not recited for three days; each page's label names the Hijri date it was last recited.
- Known, not chased: iPhone WebKit's Glass Lab shot crashed again (PAGE CRASHED at `lab`, then "Unable to preload CSS" on the next page) in two of three runs tonight. The Playwright WebKit sweep oddity was not looked at again.

### Website pass, started 21 December

Shots now also run at 1024 and 1600 px wide (Home, Listen, imams). Hover states on the new cards, dial chips, queue and header icons; focus rings come from the shared `:focus-visible` rule (gold on paper). Every new gesture has a click twin: the artwork and mini-player swipes have the previous/next arrows, dial beads are buttons with a list of chips under them. Player art shrinks on short screens (`34svh`) so the controls stay above the bar; its close chevron was invisible on paper. Not yet: a full keyboard walk, the 1280 px check (1440 is the desktop run), Listen filters, Search groups, the Settings sheet as grouped lists (Round 8), and the QDC timings route (Round 9). The Dosari player shot showed no ayah stage or ticks (no timings came back for that recording in CI), so the stage is **unverified in a shot**.

### Reading page, 9-10 December

- Catalogue at 45 reciters; gaps and the ear checks still open are listed in `scripts/refresh-catalog.mjs` overrides.
- Mistake marks: wrong, skipped and added words in red; tashkeel slips (Tilawa Pronunciation Mode: `short_vowel`, `missing_shadda`) in yellow; a whole skipped ayah is marked; reciting another surah shows where you are. Real tashkeel slips are untested on a voice; the owner should try it.
- Desktop: two-page spread from 1100px, wider home and library. Hifz follows the chosen paper (dark or light).
- Surah band: name fitted to the cartouche by width and height, centred on its ink.
- Rows 2.5em apart plus measured extra room for the 2.4% of row pairs that would still touch (`scripts/line-gaps.py`, `data/line-gaps.json`).
- iPhone: words sat up and down. Two causes, both fixed: rows centred each word box (now baseline), and WebKit carried a first-glyph mark offset to the whole word in 5,842 words (now a ZWNJ after each word, stripped on copy). Checked on CI WebKit (Linux), not yet on a real iPhone.
- Still open: on iPhone the small waqf signs sit higher than on Android (clear of the next line).
- 10 Dec: words passed over unheard (two heard words behind) now mark red and fill in on Hifz. Tilawa 2.4.0. Note: the engine's capability list reports the tashkeel classes as "unsupported" on both v3 tiers; that list is informational and Pronunciation Mode still runs, but yellow marks are unproven until a real slip is recited.
- 10 Dec: preview opens #/2 by default and installs as "Mau'iza 2.0". 12 new portraits; Al-Salimi, Al-Zahrani, Hani Al-Rifai, Al-Banna still without one.

### Recite bar and motion, 10 December

- Recite and Hifz bar after the owner's sample: session mistake count, mistakes a page with accuracy, Mushaf, hide/show text, mistake colours (pen, red when on), start over, microphone.
- Read words in one solid colour (Safari left some gradient-filled words grey on dark pages).
- Type sizes on Apple's Dynamic Type scale; Home resume tile concentric with its card.
- Motion: mistake card exits the way it came; underlines draw in; counts pop; finished-page note; playing year shows moving bars; empty player has a button.
- Recognition model: the cache is checked directly, storage asked to persist; the download note shows only when the model is absent.
- Tapping a reciter opens his studio recordings (one recording: its surahs); Taraweeh only from the Makkah and Madinah cards.
- New type: Figtree (interface) and Newsreader (titles); screens open with sections rising in turn.
- Hifz words rise into place; finished page vibrates (Android) and counts a no-mistake streak (`v2-streak`); page turns lift like a leaf; Haramain cards follow the tilt (Settings, off by default, `v2-tilt`).
- Not yet tried on the owner's iPhone.

### Several surahs on one page, on the real engine, 10 December

- `src/recite/follow.ts` (moved out of the worker) runs one microphone through one surah at a time. Audio that arrives while one surah's session closes is now held (up to 20 s) and given to the next, instead of dropped. Commands run in order, so a stop or new start during a switch can no longer open a second, leaked session, and of two quick taps the last wins. `tests/recite-follow.test.ts`.
- New CI job "Recite on real audio" (`recite.yml`, runs when `src/recite/` changes): the real Tilawa v3 lite model on page 604 (112, 113, 114 back to back) for Al-Afasy, Al-Husary and Al-Sudais, paced at twice real time, through the same follower and a copy of PageScreen's moving-on rule. Run 48674647558: all three moved on to 113 and then 114; every word heard except Al-Afasy's first two of al-Falaq (قل أعوذ). Holding the audio made no difference on these recordings (results identical with it off): the old session closes in the pause before the next surah.
- Found: false tashkeel (yellow) marks on all three professional reciters: 112:1:3 and 114:1:4 (Al-Afasy, Al-Sudais; 114:1:4 twice), 114:3:2 (Al-Husary). Owner decision: keep Pronunciation Mode or turn it off until it is tuned. Not changed.
- Not tried on the iPhone with a voice. The run is recordings from files, not a microphone in a room.

### The 21 ideas, 10 December

- Hifz: hold the eye to peek at the hidden text. Hifz smudges on Safari fixed (hiding is instant, no colour transition).
- Home: Continue reciting; today's practice (daily goal ring, weakest ayahs, Test me from a random ayah of a page already recited); seasonal greeting (Umm al-Qura; Ramadan, Eid, Dhul Hijjah, Friday Al-Kahf).
- Recite/Hifz: a session summary when the microphone stops; slips counted per ayah on the device (`src/v2/practice.ts`).
- Mushaf: long press an ayah to copy or share it, and for a playing surah with timings, Play from here and Repeat x3. Tap the title for Go to (page, surah, juz, bookmarks). Bookmarks are a list with notes (`src/v2/bookmarks.ts`; the old single `v2-bookmark` key is read, never deleted). Automatic paper follows the phone's light/dark. Fifteen-line skeleton while a page loads.
- Follow along by ayah: any recitation with ayah timings colours the ayah being recited and turns the page. Every `data/timings-<id>.json` is registered automatically at ayah granularity (`src/mushaf/data.ts`), so each file the alignment campaign commits works with no code change. Word level stays hand-registered.
- Player: sleep timer (end of surah, 15, 30, 60 min). Find: recent searches.
- Foldables: two-page spread on Galaxy Z Fold / iPhone Duo inner screens (viewport segments or a near-square wide viewport), bar and controls kept off the fold; page-turn view transition. CI shoots a 673x841 fold viewport.
- Not done, with reasons: share as an image card; a waveform from real loudness (needs every MP3 decoded); app icon variants (a PWA/TWA cannot switch icons); a dedicated compare-years control (the surah page already lists every year).
- Unverified on a real device: peek, vibration, tilt, Automatic paper switching at sunset, the fold spread on real hardware.

### The next 20 ideas, 10 December

- Hifz: memorisation map of 604 pages (gold fades over ~3 weeks), revision queue ('N pages due'), 'Hear it recited' for the session's worst ayah, swipe down at the top of the page to uncover a line. `src/v2/practice.ts` keeps page memory and the khatm.
- Mushaf: ۞ quarter-hizb and ۩ sajdah marks in the margin (sajdah ayahs underlined), paper edges thicker on the side read, a ribbon on bookmarked pages, double-tap a word to enlarge it.
- Listening: the ayah being recited, large, in the full player (timed recordings only); 'Back to <reciter>' after turning away while following; the next surah's first 256 KB fetched 20 s before the end (a warm start, not true gapless). Speed was already there.
- Motion: reciter photo flies from Home card to his page (view transitions); mistake shake; a gold light crosses a finished page. The dock lens already followed the finger.
- Home: khatm read in order (starts at page 1, moves only one or two pages on), reciter of the day (complete studio recordings in turn, by date).
- Search: English meaning (Saheeh International via Tanzil, licensed for this free app), 20 results, each opening its page.
- Not done: the surah name flying into the page title (only the photo transition is built).

### Free phone testers, 10 December

- `scripts/testers.mjs` + `.github/workflows/testers.yml` (runs on pushes touching `src/`): the mobile-agent-testers idea without a paid model. Five persona phones in real WebKit and Chromium (iPhone SE with Safari text at 150%, Pixel 7 dark + reduced motion + Arabic locale, iPhone 15 Pro Max Urdu locale, a 280 px folded Fold, iPad mini landscape) visit nine screens; each is checked for sideways scroll, elements off the screen, tap targets under 28 px, cut-off text, axe WCAG A/AA and console errors, plus a tap-to-hide walk-through. `REPORT.md` is the job summary; screenshots are the `testers` artifact. axe-core logged in LICENCES.md.
- First findings, fixed: the reciter page's name ran off a 375 px iPhone SE (now scales with the screen; under 360 px the photo stacks above it); the Ramadan header's back link collided with the place label (the label now takes its own line after any back link); the Home header pushed Settings off a 280 px screen (the Latin name gives way under 340 px); Hifz/Recite controls pushed the microphone pill 30 px off a narrow screen (it wraps onto its own line). Tap-to-hide works on all five. No serious or critical axe violations. Still to check: a 70 px pill overflow reported on iPad landscape that the screenshot does not show.

### Tab bar on every screen, centred listening pill, AI testers, every iPhone, 10 December (evening)

- **Tab bar stays on the Mushaf, Recite and Hifz** (owner). The page's tools, the recite and hifz controls and the printed page's last line sit above it; the printed page's height now reads `--pg-bottom`, the same room as the page's padding (it assumed 120 px before, so the bars covered the last lines). Tap to read lowers the tab bar with the other bars (and the native one through `publishChrome`). Over light paper the bar is light glass with black labels; in Arabic and Urdu the lens follows the mirrored tab order (`Dock.tsx` `slot()`).
- **Listening pill, as in the owner's reference video:** while listening the tools blur away and the pill glides to the middle of the bar, wider; stopping brings them back. The pill itself is clear glass with a specular rim that takes the voice's colours, and a dark-glass button. Not seen on screen yet (no test browser has a microphone).
- **Printed pages:** the text-size buttons did nothing there (the page always fills the screen); the sheet now says so and offers Classic. The microphone tip lets taps through and the download hint fades after about 8 s. Microphone errors name the cause and the next step. The settings sheet is the thick material (86%).
- **Paid AI testers** (`notyousha/mushaf-testers`, from pierridotite/mobile-agent-testers): web only, Haiku, 60 turns, personas hafsa and ibrahim added. Round 1 (2 testers) $0.06, round 2 (4) $0.10; owner's API balance about $4.65. Reports decrypt locally with `bash scripts/collect.sh <run id>`.
- **Free phone testers now cover every iPhone screen** (SE, 13 mini, 15/16, 15 Plus, 16e, 16/17 Pro, Air, 16/17 Pro Max) and iPhone Duo closed (466x678), open (669x951, a third-party estimate until Apple publishes points) and open sideways, plus the five earlier personas.
- **Left for later (owner, 10 Dec):** a language setting (v2 is English only; an AI tester with a German phone asked for it) and the Mushaf swipe direction (a tester expected the opposite; not confirmed). Not done: Ramadan imam names for years without `data/voices.json` (only Madinah 1441, Makkah 1446 and 1447 are published), so the player says the mosque, not a guessed imam.

### Apple feel: tap to read bare, haptics, press motion, scroll thumb, 10 December

- **Tap the page to hide the bars** (read mode), as Apple Books does: the top bar and the glass toolbar glide off on the sheet spring and back on the next tap. A tap on a word waits out the 320 ms double-tap window so zoom still works; a tap that only closes a card or panel does not toggle; any key brings them back. Reduced motion: fade only.
- **Haptics** through one helper, `haptic()` in `src/native/shell.ts`: the native app plays the real Taptic patterns; Android vibrates; iOS Safari (no Vibration API) flips a hidden native `switch`, which plays the system tick on iOS 18+ inside a tap. Used the way Apple does, not on every tap: a selection tick for tabs, segments, switches, options and slider detents (one listener in `Shell.tsx`); medium on press-and-hold of an ayah; success or warning when a recited page finishes; light on grabbing the scroll thumb.
- **Every button presses in and springs back**, not only the 65 that had `.press`: a zero-specificity rule in `glass.css` using the `scale` property, so it stacks on any positioning transform.
- **Scroll thumb** (`ScrollThumb.tsx`): on pages several screens long, a thin bar shows on the trailing edge while scrolling and swells into a glass capsule you drag to fly through the page, like iOS.
- **Native app**: the glass bar sinks away on a spring whenever the web app owns the screen (Mushaf, player, challenge; `publishChrome`), a lens glides behind the selected tab, tab changes tick, and the bar's glass is interactive.
- Checked: `tests/native-haptic.test.ts` (4) and `tests/v2-nav.test.ts` pass locally; type-check, screenshots and the iOS compile in CI. Not yet felt on a phone: the iOS Safari switch tick and the native haptics need a real iPhone.

### Native iPhone app for real Liquid Glass, 10 December

- `ios/`: a thin SwiftUI app that shows the v2 app in one WKWebView under a **native** Apple Liquid Glass dock and now-playing bar (what the owner asked for after the reels on xtool). It uses the bridge already in `src/native/shell.ts`.
- Web side wired (`src/v2/Shell.tsx`, `Dock.tsx`, `shell.css`): the v2 shell now publishes its active tab and now-playing state and hides its own web dock and mini-player when a native wrapper is present. Type-checked in CI.
- Native side (`ios/Sources/AlMauiza/`): full-screen web view, a custom glass tab bar + now-playing strip (`GlassEffectContainer`, `.glassEffect`), taps drive `location.hash`, microphone granted for Recite. Points at the preview URL; change to production once v2 ships to master.
- **Builds in CI (10 Dec).** `.github/workflows/ios.yml` runs on GitHub's `macos-26` runner (Xcode 26.6) on any push touching `ios/`: XcodeGen (`ios/project.yml`) makes the project, `xcodebuild` compiles it unsigned, and the run uploads `AlMauiza.ipa` (about 58 KB; bundle `com.almauiza.quran`, name "Al Mauiza", iOS 26, microphone text set). It compiled first time; the first build's warnings showed the mic-permission delegate would never be called, fixed in 22a727c. The xtool files stay as the no-Mac alternative.
- Install route chosen: **SideStore** with a free Apple ID (LocalDevVPN + iloader once from a computer; SideStore re-signs every 7 days over WiFi). No Apple credentials in CI. Steps in `ios/README.md`.
- **Not yet run on a phone.** Waiting on the owner's one-time SideStore setup. Still to do: an app icon (none yet), and point `startURL` at production when v2 ships.

### The Haramain's daily prayers, 10 December

- New screen `#/2/salah` (Home card "Daily prayers"; `#/2/salah/YYYY-MM-DD` for any day, with day before and day after). It lists Fajr, Maghrib and Isha from Makkah and Madinah, each with the imam and the passage recited, and plays it in the normal player, named by the first surah recited.
- Source: Haramain Recordings (haramain.info), which posts every prayer as it is prayed, back to 2006. Its feed has no CORS, so the audio Worker reads it (`worker/src/salah.js`, route `/salah?date=`; deployed 10 Dec, version 99dfedcd). Today's page refreshes every 15 minutes, so it updates daily on its own. Nothing is copied: audio streams from Quran.com's CDN (`mirrors.quranicaudio.com/haramain`, since about 2023) or archive.org (older years).
- Surah names in the posts come in 566 spellings over 3,000 posts; all read correctly (`tests/salah.test.ts`). Measured live: 2020 onwards almost every prayer; 2012 and 2016 lose posts whose passage was left blank ("Surah "); 2008 mostly links to dead blip.tv files.
- Find a date (owner asked, 10 Dec): a calendar under "Find a date" with years to scroll (2006 to now), months, and the month's days; days with prayers you can play are marked, others are greyed out. Each month shows its Hijri months ("Shaʻban to Ramadan 1441 AH"), and the day its Hijri date. Plus a "Go to a date" box. Worker route `/salah?month=YYYY-MM` (version 9a19840a).
- Left out, honestly: Jumu'ah (a khutbah has no surah to name it by) and posts with a blank passage. A daily prayer is never saved as the Continue position.
- Owner: haramain.info says "All Rights Reserved"; we link and credit, never rehost. Worth asking them (LICENCES.md).

### IndoPak in Recite and Hifz; Makkah 2022, 10 December

- Every script now works in Recite and Hifz. Tajweed already did (King Fahd glyphs in colour). IndoPak keeps its own 610 pages there too: its words come from the IndoPak page shown, the voice and the recitation turn IndoPak pages (`turnTo`/`goIp` in PageScreen), and the bar shows the IndoPak page number. Checked: IndoPak's 77,429 words have exactly our keys in our order.
- The Quran Foundation data types 2:181's ayah number (١٨١) as a word; `loadQf` now never keys a number, so Recite does not wait for it (test in `v2-qf.test.ts`). Our layout was right.
- Makkah 1443 (Ramadan 2022) is back, from haramain.com's `MakkahTaraweeh1443`; Madinah 1441 now really plays its own recording (see DECISIONS.md, 10 Dec).
- Long surahs align: haram-1438's run (48625033032) aligned Al-Baqarah and the other long surahs with the checkpointed Viterbi, 18 min for the Al-Baqarah shard.

### Recite and Hifz on the King Fahd page, 10 December

- Recite and Hifz now use the King Fahd page when the script is King Fahd or Tajweed (IndoPak keeps the Classic page there: its 610 pages are a different pagination). Marks ink the colour glyphs through palettes (mark colours mirrored from tokens.css and `.pg-dim` in `QfPage.tsx` `MARK_INK`), with the dotted line and shake; hidden words rise in; lines are ruled while hiding.
- The 1441 print breaks 37 of its 604 pages differently from our layout (around 2:181, 5:77-90, 6:131, 55:17-68, 68:16, 69:35; word keys themselves agree). On the King Fahd page the word list now comes from that print (`keyLines` in PageScreen), and following and the voice turn pages with `qfPageOf('v4', ...)`. Mistake text still comes from our layout only.
- Seen in CI screenshots (c8cc032, Android recite and hifz page 604). Not yet tried with a live voice.

### Following lands with the word; more reciters timed, 10 December

- The follow bubble read the audio clock from `timeupdate` (about four times a second) and then glided for 420 ms, so it trailed the voice by up to two thirds of a second. It now reads `audio.currentTime` every frame while playing (`useBoundaryClock` in PageScreen, snapped to word and ayah starts so React renders only on a change) and uses the 170 ms glide on both pages.
- The Mushaf's play button shows only when the page can follow the playing recitation (word or ayah timings for that surah).
- Nine studio reciters now follow ayah by ayah from mp3quran.net's own published timings, fetched a surah at a time at runtime (`loadSurahTimings` in `src/mushaf/data.ts`): Muhanna, Bukhatir, Qatami, Al-Jileel, Salimi, Matroud, Az-Zahrani, Idrees Abkar, Al-Banna (mujawwad). Each surah was checked against our file's real duration (`scripts/check-mp3quran-timings.py`); 952 of 1,020 passed and only those are used. CSP and privacy page updated. **Owner:** mp3quran states no licence (LICENCES.md).
- Researched other sources: Quran Foundation publishes word timings for its own 14 reciters' files (not the files we stream, so they would mean new catalogue entries); no one publishes Taraweeh timings, so our alignment stays the route there; YouTube captions are translations timed to other uploads, not usable.

### King Fahd page, 10 December

- Mushaf reading has a Script choice (page panel): King Fahd (default), Tajweed, IndoPak, Classic (the Amiri page). The first three load online from the Quran Foundation: page words from `api.qurancdn.com/api/qdc` (mushaf 19 = QCF V4 1441 Madani, 6 = IndoPak 15-line, 610 pages) and fonts from `verses.quran.foundation`. Code: `src/v2/qf.ts`, `src/v2/QfPage.tsx`.
- The whole page fits one screen: 15 equal rows between bar and dock, type sized so the widest line fills the width. V4 palettes are inked to the paper (plain inks the medallions too). IndoPak keeps its own page number and moves the app's page to the ayah at its top.
- CSP and `privacy.html` list the two hosts. Offline falls back to Classic per page. Nothing is cached by the app or the service worker.
- **Owner step:** create a Quran Foundation Developer Console account; then fonts may be cached for offline and the online loading can go (credit line already in the panel).
- Unverified: CI's WebKit (Linux) ignores CSS `font-palette`, so its iPhone shots show the font's default tajweed colours; Chrome shows the palettes correctly. The Quran Foundation's guide lists Safari as supporting them; check on a real iPhone.
- Also: the reading bubble sat near the top of the page since the margin-marks change (lines became positioned); fixed by summing offsets to the page. Reciters now open straight on their fullest studio recording, with a switcher when there are several.

### Speed and design pass, 10 December

- Start-up no longer loads the 2.6 MB layout (surah start pages come from the divisions table, checked equal on all 114); the layout loads on pointerdown on anything that opens a page.
- Home, library hub, person pages and Search are memoised, so the ~4 Hz player clock no longer re-renders them; ReadingPage is memoised with stable props. Progress bars glide; long surah lists use content-visibility.
- apple-design review fixes: legible Recite/Hifz status note, disclosure chevrons on rows that open a screen, a centred empty player with both ways in, softer press on large cards, larger margin marks.
- Owner decision needed: Fares Abbad (word level) and Al-Ajmy (verse level) timings came from QUL, whose pages say "Licence: Not yet confirmed" (as for Budair and Juhany, which already ship). They are picked up automatically at verse level on the preview. Fares is not registered word by word.

### Alignment on Actions, 10 December

- `.github/workflows/align.yml` runs `scripts/align/build.py` on up to 8 runners and commits `data/timings-<id>.json` to `rebuild`. Launch: `gh workflow run align.yml --ref rebuild -f reciter=<id> -f surahs=all` (ids from `data/catalog.json`, or `haram-YYYY` / `nabawi-YYYY`). Nothing is registered in `src/`.
- Pilot (juz 30, 8 shards each): 5.4-7.1 s of compute per MB on a runner (0.09-0.17x real time), about 10x the laptop; 2.5-6.5 min wall clock per run; no failed surahs. Committed: `timings-husary.json`, `timings-haram-1447.json` (37 surahs each).
- Accuracy, measured: Fares Abbad's juz 30 against QUL 14's word segments for the same file: word median 0.08 s, p90 0.26 s; verse start median 0.18 s, p90 0.48 s. One reciter, short surahs only. `review.py` flags 5.9% of Husary's verses and 22.7% of Makkah 1447's (mosque echo; no ground truth for Taraweeh).
- Limit, corrected the same day: torchaudio's forced_align segfaults (exit 139) once its trellis passes 2^31 cells (T x (2L+1)). Measured on Makkah 1447's full run: every surah up to 2.03e9 cells aligned, every one from 2.65e9 crashed. The first guess, a 9 GB memory limit, was wrong. `ctc.py` and the plan now refuse above 2^31 cells: surahs 2-7, 9-12 and 16 nearly everywhere, often 17-18, and more for slow reciters (Abdul Basit mujawwad loses 25 surahs). That is about 41 GB of the 91 GB studio catalogue and 28 GB of the 69 GB of Taraweeh. Lifted on 10 December by the checkpointed Viterbi below.
- QUL: Fares Abbad (QUL 14) is the same file on all 114 surahs (same URL, 0.000 s) with word segments on all 114. Al-Ajmy (QUL 19) the same on all 112 we carry, verse-only on most, surahs 67 and 74 overrun. Not registered.

### Segmented alignment for long surahs (built 10 December)

The surahs `ctc.py` used to refuse (above 2^31 trellis cells: surahs 2-12 and 16-18 for most recitations; about 41 GB of studio audio and 28 GB of Taraweeh, close to half of everything) are now aligned.

- The limit was never the model. Emissions for a two-hour Al-Baqarah are about 360,000 frames x 61 tokens, under 100 MB. The limit is torchaudio's `forced_align`, which keeps a back-pointer for every frame and trellis state and crashes once that passes 2^31 cells: 360,000 x 51,000 is about 18e9.
- Built: `viterbi()` in `scripts/align/ctc.py` (about 60 lines), numpy, vectorised over states. The forward pass keeps the score row only every K = sqrt(T) frames; the backtrack re-runs each stretch from its checkpoint to recover its back-pointers. It copies `forced_align`'s topology (blank between tokens, no blank skip between repeated tokens), float32 sums and tie order. `align_words` uses it only above `TRELLIS_CELLS`; `ALIGN_TRELLIS_CELLS=0` forces it on any surah.
- Evidence: `scripts/align/test_viterbi.py` compares the two paths frame by frame on 26 cases: random and spiky emissions from 5 to 3,000 frames, targets with runs of repeated tokens, T equal to and just above the minimum frames, and a blank that is not token 0. Every path is identical. It passed locally (torch 2.15, torchaudio 2.11) and runs on every push that touches `ctc.py` (the `viterbi` job in `align.yml`, with the pinned torch pair).
- Cost: memory for Al-Baqarah is about 122 MB of checkpoints, 31 MB of back-pointers for one stretch and 88 MB of emissions, about 250 MB against 18 GB. Time measured on the laptop: 5 ms per frame at 51,000 states (forward plus recompute), so about 30 minutes for Al-Baqarah; cost grows with frames x states, so shorter long surahs are much cheaper.
- `build.py` no longer leaves long surahs out of the plan (the duration and bitrate pre-filter is gone). `refused.json` was never written, so there was nothing to empty. Running `campaign.sh` again picks up only the missing surahs.
- Rejected: cutting the audio into windows and aligning chunks of ayahs into each. It needs a guess of where each chunk ends, and a long pause or an imam repeating a passage (common in Taraweeh) pushes a chunk out of its window and shifts everything after it.
- Not yet checked on real audio: the proof is on synthetic emissions. The emissions themselves are unchanged code, so the path is the one `forced_align` would give if it had the memory.
- One caution carries over unchanged: forced alignment assumes the text is recited once, in order. A Taraweeh surah in which an imam repeats verses will align worst exactly there, long or short.

### Alignment campaign, started 10 December

`scripts/align/campaign.sh` runs `align.yml` for every Taraweeh year (Makkah, then Madinah), then every studio reciter, one run (8 runners) at a time; each run commits its own `data/timings-<id>.json`. Started detached on the laptop on 10 Dec. Log: `C:\Users\yoush\.claude\jobs\d547b99a\tmp\align-campaign.log`. Stop after the current run: create `align-campaign.stop` beside the log. It is safe to restart: covered recitations and published QUL sets are skipped. Fares Abbad (`fares`, word) and Al-Ajmy (`ajmy`, verse, 110 surahs) were imported from QUL instead; their licence is unconfirmed (LICENCES.md).

### Incident, 9 December

The GitHub account was renamed (NotYousha to theequationexpert) at about 21:26 UTC, which took `notyousha.github.io/mushaf/` (the Play app) offline. The owner renamed it back (now `notyousha`) and the site returned the same build (`e056540`). Lesson: the account name is part of the Play app's URL.

## Done in Phase 0

- `AUDIT.md`: architecture, data, audio hosts and CORS, storage, every screen, existing hifz and tajweed code, glass and motion critique with numbers, verdicts, and eleven places the brief is wrong about today.
- `GLASS_STUDY.md`: frame-by-frame study of the nextayah video, plus the three Tarteel screenshots.
- `RESEARCH.md`: web glass techniques, recognition and tajweed models, data sources, microphone in the TWA.
- `FEATURES.md`: 42 features ranked, plus a backend-later list and a do-not-build list.
- `PLAN.md`: phases 1 to 8 (and an optional native iPhone phase) with definitions of done and risks.
- `DECISIONS.md`, `LICENCES.md`, repo `CLAUDE.md`.
- Branch `rebuild` created locally from `e056540`. Not pushed.

## Not done, and why

- Fresh screenshots and the performance baseline: free memory stayed under 500 MB. First task of Phase 1.
- No model or glass technique has been run on a phone yet.

## Next

Phase 1 (foundations), once you approve the plan and answer the questions below.

## Questions for you (Phase 0, section 5F)

Each has my recommendation first.

1. **Which phone will you test on?** Your screenshots are from an iPhone. Real refraction (Tier A) only renders in Chrome-based browsers, so on an iPhone you would see Tier B. Recommendation: an Android phone with Chrome for the Glass Lab, plus your iPhone for Tier B.
2. **Pushing `rebuild` to GitHub.** The laptop cannot run checks, so CI has to. The repo is public, so the docs become public too (reference frames stay local). Recommendation: yes, push `rebuild` and add it to `check.yml`. It never deploys.
3. **Where previews live.** Options: (a) `notyousha.github.io/mushaf-preview/` with isolated storage, as in November; (b) a separate origin such as Cloudflare Pages, so storage can never collide; (c) local only. Recommendation: (a), with the isolation landing first.
4. **Microphone probe in the real Play app.** Testing the microphone inside the installed TWA means a hidden `#/lab/mic` page on `master`. It asks for the microphone only when you tap a button on that page. Recommendation: allow it in Phase 1, hidden, no link from anywhere.
5. **URL routes.** Hash routes (`#/mushaf/604`) keep the app URL, scope and Play setup unchanged and give deep links. Recommendation: yes.
6. **Name on screen.** Today the app shows "Al-Mau'iza". Recommendation: show "Al Mauiza" with "Al Quran" beneath, and the Arabic calligraphy mark as the main wordmark. Store listing and package unchanged.
7. **Themes.** Today: 8 themes x light, dark and system. The brief asks for restraint. Recommendation: Night (default), Paper (the cream), and one Sepia; anyone on a retired theme moves to the nearest one automatically.
8. **Mushaf typography.** Recommendation: approve a short spike comparing Amiri Quran (today) with the King Fahd Complex QPC V2 per-page fonts (the printed look Tarteel and quran.com use). You decide from side-by-side screenshots.
9. **Haramain by night.** No night data exists. Recommendation: browse by year and surah, show the imam where known and "unknown" otherwise; look for a per-night source as separate research.
10. **Unprovable assets.** The Ad-Duri page images (78 MB, unreachable today) and one bundled MP3 have no recorded source. Recommendation: leave them out of the rebuild until a source is found.
11. **Recognition.** Recommendation: prototype on the device first (Tilawa, audio never leaves the phone). If you have a Tarteel API key or its terms, send them and I will compare both in Phase 5.

## Known issues found (not fixed, by design in Phase 0)

- The whole app re-renders about four times a second during playback.
- `npm run catalog` points at a script that does not exist.
- `check.yml` does not run for `rebuild`.
- No Quran text integrity check exists.
- Player secondary buttons are 35 px, under the 44 px minimum.
- Word glass: sized to the word's own ink, glides down to the next line or ayah (it used to fly up: `scale` in the fade applied outside the transform). Dock: a lens caught half way when the bar left the screen is now stopped and wiped. Look sections `glass-fit`, `dock-return`.
- Following: a change of view opens at the word being recited (TranslationView holds it while pages and words arrive). Reciting: a `moved` event sets the glass at once, a `lost` moment keeps it, and the second listener leads when the engine is quiet for 0.6 s. Fading words have room for their ink (Safari cut them); recited words fade in in every view. Look sections `switch-view`, `safari-switch-view`, `recite-moved`.

**Tenth batch, 23 December 2026: the Haramain tab is part of Home**
- The bottom bar has four tabs: Mushaf, Listen, Home, Recite (the iOS bar too). What stood on the Haramain page (today's prayers, the imams, the week, the other prayers, the archive since 2006) is `CityDay` under Home's Makkah and Madinah. `#/2/haramain`, `/makkah` and `/madinah` still work and open Home on that city. The side by side table of both cities is gone, since each tab shows only its own city.
- No wording claims permission from Haramain Recordings any more, on screen or in the docs; a plain credit for the recordings stays. Whether the photographs and biographies may be used is still an open question for the owner.
- Live page: one frame per address, so the video adds no step to the browser's history (the suspected cause of the error on Back; `smooth-check.mjs` has "Back from the live page"). Credit to the Saudi Broadcasting Authority. The adverts are YouTube's and stay.
- The mark: a side of the ribbon follows its arch back and stays inside its outline, so no step or notch shows as the mark sways.

**Last round, 24 December, on `6f2e6be`** (on the preview): Press, Personas, Speed, Break it, Ayahs alike, Download and Store pictures by hand, the push runs of that commit, and iPhone checks 51652259475 (marks film on Al-An'am, two Listen runs). When they are in: fill PRESSED, FOUND, FELL, KNOWN, ALLF, FIXED and the tested commit in the session's `final.py`, run it, look at `docs/release/qa.html`, send the report, and stop the hourly wake-up.

## 24 December, late evening

- Owner tested IPA 3 on the phone. Fixed since: place pill stays, Madinah's slider green, no Home bars over the welcome, slider at the first drag, no bounce past the ends, no stray glass at Recite, microphone always on the welcome's Al-Ikhlas, whole-page mushaf samples, IndoPak marked Experimental, the app's own mushaf page with no internet (`OwnPage.tsx`).
- IPA 4 is `63da53f`, built on macos-15 (Xcode 26.3), in the owner's Downloads. `ios.yml` asks three kinds of Mac; GitHub drops jobs when short.
- Recite in the simulator: 15 of 15 words when the sound is given directly, 0 of 15 through a made-up stream, although a pure tone passes a stream clean. A real voice on the phone decides.
- Waiting: `ios.yml` pictures (opening, sheet, switch, madinah), taps `away`, offline-check on the margins.

## 24 December, night (after IPA 4)

- Done in code, not yet seen on a phone: exact lock-screen seeks (no `fastSeek`), no launch sound, the welcome's Al-Ikhlas through Apple online in the iPhone app (`Ear.swift`, `onlineEar.ts`), one piece of glass between the playing bar and the reader's play button, tabs that change at once in the iPhone app.
- IPA 5 must come from the iOS build of 8907808 or later; then send it to the owner.
- Voice: one try at Al-Ikhlas goes to Apple. The App Store privacy answers and the public page (on `rebuild` only until `master` is pushed) must say so.
- Same King Fahd text offline: the owner has to open a free Quran Foundation Developer Console account (told on 24 December, waiting for "account done"). Fonts may then be cached with a credit; the page's word data needs their Content Sync, still to be checked.
- Then: probe `seek` lines of the iPhone offline run, simulator pictures, taps, and the last full round for `final.py`.

### 24 December, late night: the owner's second round on the phone

- The Quran Foundation account exists (the owner's word; it must stay active). The King Fahd pages are kept offline by themselves and were seen offline in Chromium.
- d86ac9b: lock-screen slider, first drag, welcome's word pill, ribbon after the welcome, no scroll bar, tab order, bar shrinks only under the playing bar, theme change fades. App file 6 is built from it; nothing in it is confirmed on a phone yet.
- The player no longer scrolls, so the app can draw its bar and slider in Apple's glass (a box that can scroll keeps the web's look). Home's switch is placed from the top, one height for all four places and both languages. The reader's card keeps room for a second line.
- Home's glass and the tab bar hung over the player: the shell is now told before the screen changes, not on a timer.
- haramain.info renamed its week schedule to `plan` with Friday apart, so no imam was announced. The Worker reads both (deployed, version 644ed11f; back with `npx wrangler rollback`). Home shows this week and next week; next week appears once announced. A posted prayer opens to Listen or Watch.
- `refresh.yml` failed every Monday since at least 16 November: one source answering 502 stopped it all. It now skips that source. It runs from `master`, so it only takes effect once `rebuild` is merged.
- To be run by hand after a deploy: `iphone-look.yml` (heights, player, weeks, in English and Arabic, filmed in the simulator).

**iPhone simulator, run 51710494673 (macos-26, live link at 022463d), English and Arabic:** passed: Home's switch at one height in its four places (374 English, 384 Arabic), Madinah's year slider green, nothing of Home left behind the player, the player does not scroll and its bar and slider are Apple's, the weeks of imams. Failed: the player's cover was not square (297 by 313), and Arabic Home stood 10px lower than English on a Friday; both changed in 63010b1. The Listen or Watch step was not tested (nothing was posted yet that day); the check now asks for yesterday's. Recheck pending.

**iPhone simulator offline, run 51706065973 (ecadcce):** with the link dead and in plane mode, King Fahd pages 1, 77, 300 and 604 opened with no font missing, and a saved surah played. Recite followed Al-Ikhlas 15 of 15 words when the test sound was handed to the listener, and 0 of 15 when it came as a microphone stream, online as well as offline: the real microphone is still unproven.

## 25 December, morning: the store films

- **Done:** both Google Play films (3840x2160, 30 fps, 30.0 s, effects only, no music or voice), drawn by `film.yml` and muxed by hand with the effects track. Every frame decoded, no jump at the joins, twelve frames of each looked at. Not listened to by a person. In the owner's Downloads folder with the pictures and a guide to where each goes.
- **Done:** foldable pictures redrawn without the fold over the Quran's words.
- **Done:** the English App Store preview (886x1920, 30 fps, 27.3 s), filmed in the iPhone 17 Pro Max simulator, not on a physical phone, and cut by `iphone-cut.yml`. Every change of scene looked at. Not listened to by a person.
- **Done:** the Arabic App Store video, cut by run 51800136045 from the films of runs 51784256581 and, for Recite, 51793075372 (886 by 1920, 27.27 s, 818 frames decoded, -15.9 LUFS), checked by eye and in the owner's folder. Never listened to by a person. `iphone-cut.yml` names the film each language's times were read from: change both together.
- **The Look check was red for its own faults, mended:** it closed Safari before its last Safari picture, so full runs ended there and the ink check of fading words never ran in them (run 51809661383: nothing lost on pages 3, 50, 255 and 582); its dock step pressed the tab that has been the Mushaf since the order changed, where the bar goes away. A missed picture now gives its reason, and `busy=1` says what kept a page busy.
- **Measured there, not mended:** after a tour of the long pages, Chromium on a machine without a graphics chip stood still for 48 s: a new WebGL context waits until the chip's work before it is done, and there it is done in software. Opened directly, Home draws and gives its picture in about a second. Seen in light and dark since at least c2bcb04. Not measured on a real Android phone.
- **Look, first full round with Safari kept open (51809665495):** two of three parts passed. Two panels on Makkah counted as just there; six sweeps alone (51814383379, 51814391462) had none. Cause not proven; the check now says how long the frame was.
- **iPad pictures for the App Store:** `ipad-shots.yml` takes the bare screens from the app in Apple's simulator (iPad Pro 13, English and Arabic, on the live preview), then `wide.yml` sets them (`ipad`, 2064 by 2752, eight in English, seven in Arabic). Look at both before they go in the store folder; retake if the design changes.
- **Failures to load** under Makkah and Madinah were the browser's own English ("Failed to fetch"), in the Arabic menus too: now one sentence of ours (`whyNot`, 54651c4).
- **Store pictures, retaken 25 Dec evening** on 4fbad6b and later: Makkah and Madinah with their latest prayer, the switch clear of the Kaaba. Screens: phones and foldables 51821741074 (all but `hifz`, which no picture uses), tablets and laptops 51822509615. The Smooth check failed once because Settings took 2.2 s to come on a slow machine; it now watches the first frames themselves, and passed twice.
- **Store folder:** the retaken phone, tablet, laptop and foldable pictures are all in it (panels 51823052230, wide 51823578176). Then the iPad: the first screens (51816832814) were thrown away, English and with the welcome over them, as the settings never took; from 51829136696 or later look at `set-ar.png` first (Settings must be in Arabic), then `gh workflow run wide.yml`, look, add two iPad folders and a line to READ ME.
- **Still open:** the app now fills an iPad, so App Store iPad pictures (13-inch) are needed, once its layout is settled. A blank glass at the foot for about 4 s as the reader opened was seen in that run's dark Arabic film; the session on `fixes-25dec` is measuring whether it is real.
- **iPhone bars (run 51748093421):** no crash, every reader button answered, recitation played, the Recite pill followed the voice.
- **Then:** merge `fixes-25dec` when its session is finished, the last full round on the final commit, `final.py`, the 26-point report.
- **Done, 11:45 UTC:** `fixes-25dec` was merged into `rebuild` by its own session (e55f98c, live on the preview). Final report and `qa.html` written again on that build: 84.5 of 100, thirteen cycles. Press everything: 17 of 18 parts passed, the last ended with the known Linux WebKit stop, in the player.
- **Left without the owner:** the Arabic App Store preview (run 51751320649, waits for a Mac); the taps on the iPhone SE and 17 Pro Max of the other session (51771513130, 51771509081). If those change the app, the last round and the report are run again.

### 26 Dec, morning: file 8 and the preview at de23416

- Preview serves de23416 (app code of 84e0fbf); `Al-Mauiza-NEW-26-Dec-8.ipa` is the macos-15-intel build of run 51887594039. The preview build was started before the dark film had been watched; it was watched right after and its bars, pill and reader's buttons were right.
- Home standstill: one light film stood still for 46 s or more (51924514736), one dark film for 6.5 s on coming back to Home (51935219977). In the second the page was waiting inside `getContext('webgl')` for the graphics process (sample files in its artifact). Three long tests, 68 trips down Home, had none. A busy simulator is likely, not proven; never seen on a phone by us. Not fixed.
- iPad Pro 13, mini and A16: 34 pictures each; the reader's buttons stay after a turn.
- Timings of Makkah 1435 and 1432 being made again (51930884988, 51930889371); not in the app yet. Check 1432 surah 20 by hand first.
- Timings, 11:35 UTC: 59 surahs put in (27 of 1435, 32 of 1432), each nearer to the other years' pace than before; 1435 surah 16 and 1432 surah 3 were not and keep the old ones. Still a little long at the end: 1435 surahs 9 (last ayah about 49 s), 16, 23, 31; 1432 surah 16 (ayahs 125 and 127). Two parts of 1435 are still running (71 29 25 24 3 and 66 41 27 18 6). When they are in, that commit is the final one for every test, Android too.
- Timings, 11:55 UTC: the last ten of 1435 are in but surah 29, which was not better. Still a little long near the end in 1435: 9, 16, 23, 24, 29, 31.
- Merged android-native 775aa0a (the Haramain Recordings links open over the app; on iPhone they already left for Safari). The merge is the commit every last test runs on.

### 26 Dec, 12:20 UTC: tests on c51f11a, and a third standstill

- Passed on c51f11a: check, fit 7/7, recite, offline 6/6, testers 8/8, update rehearsal.
- Finger test: two parts failed with "Timed out while acquiring background assertion" (the simulator did not open the app); run again.
- Light film (51943772660, macos-15): told to open the player at 95.1 s, Home stayed on the screen 12.3 s. The samples are in its artifact. The page's main thread was idle 2.3 of 2.8 s, its new content was already laid out, the graphics process was nearly idle, the "Live" dot went on blinking (that is drawn outside the page). So not the wait for a 3D context seen in the dark film of 51935219977, and Shell.tsx's own 1.5 s limit on a page change cannot account for 12 s. Cause not known. All three standstills were in films on GitHub's Macs; the owner has reported none from the phone.
- What would settle it: the same film with a plain page in the same shell (does the engine stop there too?), or a count of the app's own display link beside the page's.
- 26 Dec, sound: the files of Dosari, Al-Bu'ayjan and Al-Qarafi moved to media.haramainaudio.com on 23 Dec. Eight of Dosari's differ in size from the catalogue: seven by a tag, Ya-Sin (36) by 149 kB, so its word timings must be checked.
- **Correction:** the recordings at `assets/192` (Al-Bu'ayjan) and `assets/197` (Al-Qarafi) are NOT the Saudi Center's. Their publishers are a Madinah association of recitation centres and Waqf Ta'zim al-Wahyayn; ours of Al-Bu'ayjan is the Saudi Center's. The owner had said yes to a switch on that wrong word, so nothing was switched; with the links kept there is no need.

### 26 Dec, 12:45 UTC

- Dark film of c51f11a passed and was watched from 66 s on: bars, pill, surahs right. The finger test passed when run again. Android: hold, widget and press passed when repaired (51946091429, only the test script differs).
- Seen by eye, under the watchdog's 3 s: Read in the player holds half-way through its slide for 1 to 2 s, in every film. The owner called going into the Mushaf smooth on the phone (25 Dec), so not changed; ask about Read by name.
- Plain page in the same shell (51946240849): macos-26 ran seven minutes and 67 screens with no standstill. macos-15 still running.
### 26 Dec, Android: all 14 parts on the app code of c51f11a

- Run 51943853120 (c51f11a): back, saves, fonts, sound, screens, theme, upgrade, buzz, sizes, places passed; the pictures of screens (52), sizes (71) and places (11) were looked at and are right. Its cut part passed every check, then the emulator did not shut down and the run was stopped by hand.
- hold, widget and press failed there and passed in 51946091429; cut passed in 51947689588. Both ran 1923efe, which is c51f11a plus `scripts/android-app.mjs` only.
- press: a real fault was found on 6048794. The "Haramain Recordings" links (Haramain, Salah) opened in the app's own page, which ends the recitation. Fixed in 775aa0a; a real tap now shows haramain.info as a second page, and Back returns to Salah. The failure on c51f11a was the new check itself: Playwright makes every page report itself visible.
- hold: the first touch never reached the page, so nothing had been tested. The test now sends another.
- widget: two presses of Previous stayed on the surah once and went back at the first try in the next run. The app goes back only within 3 s of the start; the slow emulator is the likely cause, not proven.
- Package for Internal testing: branch `play-test-2`, 26122400, opens `/mushaf-preview/`, built from 6048794 (nothing under `android/` changed up to c51f11a), signed on the laptop, not uploaded. Never to be promoted; the real 2.0 is 26122401.

### 26 Dec, 13:00 UTC: every reciter asked from GitHub's machines (`hosts.yml`)

- 114 of 114 play for Dosari, Al-Bu'ayjan and Al-Qarafi. All 65 archive.org items are whole, the Ramadans among them. A tenth of the other hosts' files was asked: right, but for Sheikh Burhaji.
- **OPEN, not from tonight's deploy (his route was not touched): Sheikh Burhaji (`/b`) answers 502 in some places.** midad.com refuses (403) GitHub's machine in the US; the Worker there plays only the surahs whose links it remembers. It plays from Toronto. His links are signed for seven days, so they cannot be kept as Dosari's are.
  - The archive.org copies (MuhammadBurhaji, HaramainBurhaji, qurantvapp, quranify) are another, faster performance (An-Nisa ends 1091 s before ours): not a stand-in, the word timings are for ours.
  - Ways out, each the owner's decision: our own copy of his 114 files with midad's permission; or one of the archive copies as the recording, with new timings. Passing links from a place that is let in to one that is not would go round midad's refusal: not done.
- The plain page ran seven minutes on both Macs with no standstill (67 screens each). So the standstills need something of ours, or our load; not proven which.
- Android: all 14 parts passed on the app code of c51f11a (51943853120, 51946091429, 51947689588).

### 26 Dec, 13:20 UTC: c51f11a is on the preview

- `rebuild` and the preview are at c51f11a; the served files hold the new 1435 timings. File 8 (`Al-Mauiza-NEW-26-Dec-8.ipa`) was sent again to go with it.
- Passed on c51f11a: check, fit, recite, offline, testers, update, cut (both Macs), finger test, light and dark films, Android 14 of 14 (four of them on the same app code with a repaired test script). Repeats were needed for the light film (standstill), cut (a Mac dropped) and two finger parts (simulator).
- Light film, 69 to 73 s: leaving the reader, Apple's own bar hung half-changed too. It is drawn outside the page, so that time the Mac itself stalled. It speaks for the Macs in the standstills, without proving it.
- Dosari's Ya-Sin: its word timings (25 Dec) were made after the file was replaced (23 Dec) and fit it. Nothing to do.
- Play update, conditions not met: Sheikh Burhaji in some countries; the standstill not explained.

### 26 Dec, evening: file 9 (c38992d, preview and `rebuild`)

- **In it:** no old glow behind Read in the player; the tabs draw in to one button on scrolling, the now-playing bar beside it at the same moment; the reader's bars come out of the tab bar as the page changes (Read often and the Mushaf tab), the paper laid before the slide; a swipe whose end never comes settles; Android's mini player still on return.
- **Runs:** web side (same `src` as 5adc885): check, fit, recite, offline, testers, update passed. On c38992d: both films passed and watched; bar (macos-26) and cut (macos-15) passed. Full finger test: 67 and 66 steps right, not clean. What failed: the player's arrow missed a tap in each (finger down and up, no click; a second tap closes it), and one swipe never reached the page on a stalled Mac.
- **OPEN: a tap whose click WebKit keeps back.** eab67f0 (`installTaps`, feel.ts) gives the button its click; check passed, finger tests 52031110274 and 52031123940 running. Web only, so a preview publish brings it.
- **OPEN: a page stuck part of the way through a swipe (owner, 12:31):** the likely cause is mended, never reproduced. The owner's phone is the proof.
- **File 10 (owner asked, 26 Dec evening):** `settings` merged to `rebuild`. The now-playing bar goes beside the one button from the first frame: both glasses stand for about 0.8 s while Apple draws the bar in, and the picture test of 4fb67a4 never matched (run 52021806369, look.txt). Sent before the finger test ended, as the owner asked. **File 11:** the second time down lagged again on the owner's phone (tabs turned back before they came to rest); the scroll's own way now decides. **File 12:** wrong on the way up (owner's film): Apple brings the tabs out only at the head of the page, so the bar hopped. Down draws in, only the head brings out.
- **Was next, branch `settings` (Android session), now merged:** Silk recording pill, black and gold by default, on iPhone in Apple's glass; the reading card with Apple's own controls; slow swipes taken for a long press; translations in English and Arabic. Not final.
- **Play update: conditions not met:** Burhaji in some countries, the standstills on GitHub's Macs unexplained, the lost taps.

### 27 Dec: a tester's patch on 627224e, taken in four commits (branch `tester-fixes`)

- **A slip heard again (Recite, Hifz).** The card of a marked word has "Your recitation" and "Reciter", which reads the word before and the marked words where a reciter's words are timed (Husary first), else the ayah. The worker holds the last 30 s of sound in memory (`voice.ts`) and cuts up to 9 s round a slip; nothing is saved or sent, and it is gone when the page is left. The 20 newest slips keep their sound (`withSlip`). The patch's "Sounded like" was left out: it named 2 of 44 wrong words, and one lookup took 4 to 5 s on a laptop short of memory, in the worker that listens.
  - Measured with one word swapped for another in real recitations, four reciters not used for tuning (Ghamadi, Abdul Basit, Hudhaify, Shatri): 44 of 59 swaps were called; the clip held the whole wrong word (34 of 34 in the last run, after the check itself was put right); on the same recitations unswapped, one mark (Shatri, 67:4:9), which cleared itself; what is marked was not changed here. A person's own slips, on a phone, were not tried.
  - `privacy.html` says so, in the summary and under the microphone (owner agreed, 27 Dec).
- **The ayah is kept** when the page changes between translation, word by word and large ayahs, in Read, Recite and Hifz (`stay.ts`). Seen in Chromium at 375 and 1280 px, 2:282 among them. Not seen on an iPhone or in the Android app.
- **Highlighting that came and went:** a server's error was taken for "no timings" and never asked again; and the word-by-word recordings (qdc-*) skipped 119 surahs in which some word has no time. The first is asked again; 110 of the 119 are now followed ayah by ayah (`scripts/check-qdc-ayahs.mjs`). Left out, not the same file or a start missing: Afasy 14, 82; Sudais 3, 4, 5, 28, 29; Husary 52; Minshawi 13. About 45 recordings have no timings at all: the page now says "No highlighting for this recording".
- Dev server: hands out the Recite model, and no longer fails to start ("module is not defined"). The Arabic, French and other wording of 3 new phrases needs a reader's eye.
- **The page crashed on Windows ("Aw, Snap!"), on 627224e too.** Chrome and Edge 159, and Chromium 156, end the page after a few mushaf pages: a Skia fault in letting go of a colour font with two or more `override-colors` (brave/brave-browser#59300, open). Reproduced within 2 to 4 loads with the overrides, never without. On Windows Chromium only, `qfWindows.ts` takes the uncompressed page font (about 107 KB, not 83) and writes the colours into its own palettes in memory; the letters are untouched. After: 12 loads each in Chrome and Edge, all pages drawn, and five views the same as before to the eye (PSNR 69 dB or more). Elsewhere nothing changes. Windows readers who had saved the whole print fetch it once more; the old copies stay in the cache. Take it out when Chromium is mended.
- **"Reciter" did nothing in Aal-i-Imraan** (found by the tester, with a live voice in a desktop browser, where "Your recitation" worked): Budair has no timings for surah 3 and no reciter's words are timed there, so it gave up without a word. Any of the five who has the ayah now reads it (`timedReader` in data.ts), and the card says so when none can be loaded. All 114 surahs were asked: 3 was the only one.
- **"Reciter" reads only the words round a slip in the long surahs too.** One word without a time had cost the whole surah its word times; now it costs its own ayah (`qdcWords`): of 6,236 ayahs, 6,235 have every word timed by at least one of the four qdc reciters. Used for a slip only; following a recitation is as it was, by ayah there. Checked with the recognition model on Husary, 12 ayahs of surahs 2 and 3: 196 words heard, median 0.39 s after their given start, one before it (0.3 s). In Chrome: 2:7, 2:181, 2:282, 3:12 and 67:2 play the words due.

### 29 Dec, evening: reciters by the word, khutabaa.com

- On `rebuild` (4485041) and the preview: Al-Muaiqly, Al-Afasy, Badr Al-Turki, Ash-Shatri and Al-Juhany (Ad-Duri) by the word in all 114 surahs; Makkah 1414 (57 surahs), 1424 (90), 1425 (106), 1426 (112), 1427 (107), the rest of each by the ayah. All 81 khutbahs with the Presidency's text.
- Running on GitHub: `align-queue.yml` (the remaining recordings, two at a time) and `times.yml` (the other Taraweeh years). Finished runs are taken in with `scripts/align/accept.py`.
- khutabaa.com: 888 khutbahs match one of its texts by imam, date and title. Each is held against its recording before it is translated; `scripts/khutbah/own/` holds those being timed.
- Not seen on a real iPhone. No scholar has checked the khutbah translations.

### 31 Dec, speed (branch `speed`, from `listen-player` aa99823a; not on `rebuild`, the preview or `master`)

- **Mended:** the rules for all 604 page fonts were written out for every line and tinted word, then thrown away (`qf.ts`); 20 s of sound was measured in one hold of the page, 125 ms on the laptop (`listen.ts`); the list of reciters was built twice at the start (`load.ts`); a scroll on Home restyled the whole page; the reader drew itself again at each tick of the clock; six portraits of the old home were fetched before the app's code (`index.html`).
- **Measured** (`perf.yml`, 4x slower, two machines, live against 58512969): next page 375 and 368 ms, now 250 and 224; the page held at a turn 127 and 114, now 52 and 38; held on opening the Mushaf again 331 and 272, now 178 and 94; 1219 KB fetched at first, now 1043. First paint, Listen, Me, Settings and search: no clear change.
- `perf.yml` compares with `origin/master` now: the old tag no longer builds. Its "next page" time before this entry stopped at the page turned from.
- **Checks on 58512969:** all ten pass, two after a rerun: one part of Above was cancelled, and `turned.mjs` failed once (a surah picked from the list while a recitation played ended on the voice's page). Repeated 36 times on each version it never came again; the cause is not known, so watch for it.
- Not seen on a real phone. Home's scene still keeps the browser drawing while nothing is touched.
- **Later the same day, sharpness** (the owner: Makkah and Madinah are blurred). Both were held to 2x, and slow frames, the opening's included, took them down to 1x for good. `sharp.ts` now: the screen's own sharpness up to 3x, the first four seconds not counted, never under 2x, back to full after two smooth seconds. Photographed at 3x: live 2x and 1x in Chromium, 1x in WebKit; now 3x in Chromium, at a 4x slower processor too, and 2x in WebKit without a graphics chip.
- **Makkah** keeps the Kaaba, the Hijr and the light on the marble as pictures and lays only the rows at each frame. `scripts/above-same.mjs` compares two versions of `above.ts`, 84 cases in two engines: a third to two fifths less time a frame while the phone is steady, no less while it moves. In Chromium some 14 pixels of 800,000 are rounded differently while the rows turn.
- **Checks on 4f3a1062:** all ten pass, two after a rerun of one part each: the player on a Mac was never started, and a Safari part of Press spent 35 of its 40 minutes installing the browser. `perf.yml`, live against it: next page 386 and 378 ms, now 245 and 259; 32 screen changes hold the page 2543 and 2568 ms, now 1245 and 1383; coming back to Home holds it 34 and 41 ms, was 22.
- **Tools tried:** React Compiler gave nothing and added 34 KB, so it is not in the app. React Doctor 0.9.23 (must be run without `alexa.html`, which is not UTF-8: with it there it scans nothing and still says ok) gave 399 notes, two worth mending: the recordings of a surah were rebuilt at every play, and the map's Hijri formatter. Chrome DevTools for agents found no leak of note.

## App Store: prepared, not submitted (1 January 2027)

- `WebModel.startURL` is the live site. `src/storage/fromPreview.ts` copies a tester's bookmarks, settings, mistakes and voice clips from the preview's names once, in the iPhone app only. Downloads are fetched again. Tried in WebKit and Chromium: 12 of 12.
- `scripts/app-store.py` fills the draft page from `docs/release/STORE_LISTING_*.md` (sections "App Store ..."): texts in English and Arabic, categories, age rating, countries (all but mainland China), content rights, review contact (repository secrets `REVIEW_*`). It never submits. Run it from a job with the `ASC_*` secrets.
- Order: `master` first (live copying, `support.html`, corrected `privacy.html`), then the TestFlight build, then attach that build. Each needs the owner's yes, and so does submitting.
- By hand only: the App Privacy answers and the EU trader question (Apple's API has neither). Pictures: another session, at the owner's wish.
- Risks at review: "Beta" labels inside the app (guideline 2.2), web wrapper (4.2), saving recordings from other sites (5.2.3).
- Done 1 January 2027: live on `master` (61e58c4b; rollback 1f5224d0), a tester's move to the live site filmed in the simulator, build 18 on TestFlight and attached to version 1.0. The iPhone app says "Can be wrong" where Android says "Beta". Left: pictures, the two answers by hand, the owner's yes to submit.
