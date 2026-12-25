# Faults fixed since `before-final-cycle`

Written from the history of `rebuild`; the reasons are in the commits.

| What went wrong | Fixed in |
| --- | --- |
| A full phone crashed a page or stopped the player | 5ef0328 |
| A microphone taken by a call left a listener that heard nothing | 5ef0328 |
| Links to other sites stranded the iPhone app | 5ef0328 |
| A finger that stopped before lifting was taken for a flick in the player | d0f045e |
| Older backup files could no longer be brought in | 14621ea |
| A reading's second slip counted the first as mended | ada9ee8 |
| A mistake's card showed words still hidden in Hifz | f7bffd2 |
| The iPhone app did not open offline, and stopped when locked | 50b177a |
| The Mushaf forgot where it was left | 94ca889 |
| 45 recordings had the wrong size, so downloads failed their check | 94ca889 |
| iPad Settings lost or overlapped its cards | 05a0271 |
| Buttons cut off on the narrowest phones | 05a0271 |
| Arabic: a surah's banner showed its number, not its name (made in 05a0271, on the preview for about an hour) | dbfbe29 |
| Listening worked its sound filter out again for every sample | ae16428 |
| The welcome and "Who led" shared a class name: Home showed under the welcome, and "Who led" could cover the screen after it (made in 05a0271) | the commit after 3040b8a |
| **Arabic app: the words of an ayah ran in reverse order in Large ayahs, the exam and the welcome.** Each word was right, their order was not. On the preview from 23 to 24 December (ddda437), never in the Play app. The printed page was not touched. `scripts/order.mjs` now measures the order in every view, both languages, two browser engines | the second commit after 3040b8a |
| Pale writing on the gold buttons of the welcome and the notes, dark look | the same |

## Found by the independent review of 24 December, and fixed

| What went wrong | |
| --- | --- |
| Taking back a mark just made could wipe an older mistake in the same verse, kept from before slips were dated | tested |
| Kept mistakes had no colour in Large ayahs, so not offline either | |
| A page finished in Recite was not recorded when it was then recited from memory in Hifz | |
| Words read in Recite could be counted in the Hifz score of the session | |
| Tapping a kept mistake in Hifz also uncovered the next hidden word | |
| An exam's slip on the following page was kept under the wrong page | |
| A copy of one's data left out the chosen tafsir and a single bookmark from the first version, and restoring could hide that bookmark | tested |
| iPhone: the privacy page had no way back; an outside link might have brought up "No internet" (the second was never seen, only read in the code) | |
| Arabic: the small and the large letter stood at the wrong ends of the text size slider (found in the store pictures, not by the reviewer) | |
| With a recording playing, opening or leaving the full player could end the whole page (Chrome's page process crashed, signal 11). **Not closed:** a crash on the way to Listen was later seen in Safari's engine too (about 1 in 60 rounds of freeze run 51626607702, always at the same address), and its cause is not known. What follows is about Chrome: Chromium 143, on which the checks ran, does it on most machines; Chromium 161, today's, 0 times in about 350 rounds of the same build (freeze runs 51602427179 and 51602434985). For readers with an old browser the mini player is no longer a named part of the slide, which ended it on that path; a rarer case, on the way to Listen, was still seen once or twice on 143. Never tried on a real phone | 3b91825 |
| Large ayahs, the exam, Mistakes, the player's ayah, tafsir and the welcome: a loose small meem hung by every staggered tanween, 6,643 of them (4,708 below the word, 1,935 above). The text writes that tanween in two parts and the font drew both. The font now joins them into its own staggered sign; no letter of the text was changed. The 339 real small meems (iqlab, before a ba) stay. Every word of the mushaf shaped before and after: the other 70,786 are drawn the same. Not yet seen by a reader of Arabic | scripts/mend-amiri.py |
| Going to Me, the round face on the bar lost its circle until the glass had settled: the moving glass draws its own copy of the tabs and knew only plain colours. It draws the circle now, with its letter or figure in their own colour | tests/lens-face.test.ts |
| Two fingers held on the page for half a second also counted as a long press: the ayah's card opened and the next pinch did nothing. A second finger now ends the first one's hold | scripts/look.mjs, `pinch` |
| On a very weak device the Kaaba scene took minutes to lower its sharpness, as its own clock ran slow with it. It goes by the wall clock now and steps down within seconds | scripts/look.mjs, `alive` |
| On a full device, saving the listening place every few seconds, and a Hifz record, failed as uncaught errors | scripts/breakit.mjs, `full` |
| On letting go of the player's slider, the skip could be undone at once: the slider keeps whole seconds and was given fractions, and took its own rounding for a new choice. The place skipped to also shows at once now | scripts/breakit.mjs, `offline` |
| Zooming out to the printed page stood still for a moment on letting go: three pages were built at once, and the one shown was measured twice. The page is now kept ready beneath the large ayahs, its neighbours wait, and it is measured once. The longest frame went from 100 to 133 ms down to 50 | scripts/look.mjs, `pinch` |
| Large ayahs followed word by word: marks said to vanish for a moment on an iPhone. Each ayah is now one layer and a word's repainted area is wider. **Not proven:** filmed before and after, no mark dropped out in either | scripts/flicker.mjs, `marks` |
| Zooming with two fingers shook between two sizes on an iPhone in Low Power Mode (owner's film: every other frame at an older size). A transition was begun anew at each move of the fingers; the size is now set outright. **To confirm on the phone:** Low Power Mode cannot be simulated | f67d15b, owner's film |
| Words and their meanings stayed at "need the internet" after one lost request while online. They are asked for again, up to seven times and on coming back online, with a Try again button | scripts/look.mjs, `rejoin` (first four requests refused) |
| The page did not go back to the recitation after a look around. Another view opens at the word at once; after scrolling, 1.5 to 1.7 s | scripts/look.mjs, `rejoin` |
| Rows of long lists stood 34 px to the side and slid in while scrolling. They are in their place; the searched list and the picker draw less | scripts/look.mjs, `lists` |
| Fast swiping: ten flicks froze for 1333 ms in all, now 367 (five times slower machine: 5216, now 3867) | scripts/look.mjs, `flick` |
| The glass colour tinted every bar; it now colours only the word being read | src/v2/glass.css |
| Word timings that failed to load once left the whole surah unfollowed; they are asked for again | 88a1369 |
| Home stood without its scene after iOS took the graphics away, and the light behind it showed as a box as wide as the words (owner's picture). The scene is drawn anew, a still picture standing in meanwhile; the light runs the whole width | scripts/look.mjs, `scene-lost` |
| Zooming out could leave an empty page while the print was still on its way (owner's picture, page 215); its ayahs now stand in. A zoom begun during a turn of the large ayahs was lost, and a new page opened where the last was left | scripts/look.mjs, `zoom-blank` |
| Sheets were see-through, and over a white page in the dark theme their heading was dark on dark (owner's iPhone, first try of the real app); the Memorise note had two buttons doing the same | scripts/look.mjs, `sheet-dark`, `sheet-light`, `sheet-ar` |
| Al-Ikhlas verses in the welcome floated their marks off the letters, broke ayah 4 over two lines and were ruled twice (owner's iPhone); now the printed mushaf's own letters, one line an ayah | scripts/look.mjs, `fresh-*` recite |
| Offline, reciting another surah never turned the page: the app asked the internet which printed page holds the ayah | tests/v2-qf.test.ts |
| In the iPhone app the tab bar lay over the reader's own bar: the reader told the shell to show it | iphone.yml, part bars |
| In the iPhone app every bar flashed when a sheet opened or the view changed: the web's own bar showed for a moment under Apple's | iphone.yml, part bars (film) |
| The welcome's sample mushaf pages were cream letters on white paper in the dark theme | scripts/look.mjs, `fresh-dark` mushaf |
| Control Centre and the lock screen showed the app's name and icon for the surah kept ready under Continue: it was told the surah only after play was pressed | owner's iPhone picture; to be seen again on the phone |
| In the light theme the now-playing bar's words went white on pale glass over a dark picture | simulator picture light-tight (ios.yml) |
| Recite could stand open and hear nothing, most likely straight after a recitation had played (cause read from the code, not yet seen on an iPhone) | tests/v2-faults.test.ts; iphone-offline.yml |
| With no internet a surah's heading read "112 surah": its name font had not come | iphone-offline.yml, picture plane-60 |
| iPhone app: a surah not saved, tapped with no internet, did nothing and said nothing: the reason was written only on the web bar | iphone-offline.yml "a surah never saved" |
| iPhone app: Exam could not be started: the screen ended just above its Start button | taps.yml /challenge; ios.yml picture exam |
| Opening a page flashed the large ayahs for one frame before the print | iphone.yml bars film, frames 628 to 632 |
| Makkah, Madinah, Studio: the whole screen faded at each change, and the iPhone's pill with it | owner's picture, 24 December; ios.yml picture 'switch' |
| Madinah's year slider was gold on the iPhone | owner's picture; ios.yml picture 'madinah' |
| Choosing light or dark in the welcome showed Home's bars over it on the iPhone | owner's picture, 24 December; tests/native-glass.test.ts |
| The player's slider ignored a first drag that did not start on its unseen knob (iPhone) | owner, 24 December; tests/v2-grab.test.ts |
| Empty glass crossed the reader as Recite opened: the play button grew back into a bar that was not returning | owner's picture; to be seen in the simulator |
| Pages could be pulled past their ends in the iPhone app, showing white | owner's pictures; to be seen on the phone |
| The welcome's Al-Ikhlas had no microphone until the voice model was there, and nothing there fetched it | owner; Welcome.tsx |
| The welcome's mushaf samples were cropped to a few lines spread apart | owner's picture; goto.css, sizes were for the reader only |
| With no internet the Mushaf showed only large ayahs: no page, and zooming out never came back to one | owner, 24 December; offline-check 'a page never opened before' |
| Dragging the bar on the lock screen or in Control Centre did not move the recitation | owner, 24 December; the drag used `fastSeek`, which WebKit may land short; now an exact seek |
| The welcome's Al-Ikhlas needed a 48 MB download and several taps before it heard anything, and no glass stood on the word | owner, 24 December; `onlineEar.ts`, tests/online-ear.test.ts; needs the new iPhone file |
| The launch sound is gone for good | owner, 24 December |
| The playing bar melted grey and came back empty between Home and the reader | owner, 24 December; one piece of glass now carries it both ways (Islands.swift, RootView.swift); needs the new iPhone file |
| Home to Listen flickered in the iPhone app | owner, 24 December; tabs change at once there (Shell.tsx) |
| The lock screen's slider could not be moved, second cause | owner, 24 December; WebKit asks the sound begun last whether it can be moved, and the button sounds' AudioContext always says no. It is closed whenever a recitation plays (sounds.ts). Read from WebKit's source, to be confirmed on the phone |
| The first drag of the player's slider stuck, the second worked | owner, 24 December; the knob waited for the sound, now it follows the finger (PlayerScreen.tsx) |
| No glass on the word in the welcome | owner, 24 December; its colour was defined on the mushaf page only (glass.css) |
| The tab bar shrank to one button with nothing playing | owner, 24 December; RootView.swift, needs the new iPhone file |
| Changing between light and dark flickered in the iPhone app | owner, 24 December; one still picture fades over the change (WebModel.swift, theme.ts); the fade needs the new iPhone file |
| Asked for: tabs are Home, Mushaf, Listen, Recite, Me; no scroll bar at the side; the ribbon draws the mark after the welcome; the King Fahd pages are kept for reading offline | owner, 24 December |
