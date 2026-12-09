# Glass study

Written 9 December 2026, Phase 0. Source: the one reference found in Downloads.

## What I found

| File | What it is |
| --- | --- |
| `Downloads/WhatsApp Video 2026-12-09 at 3.09.05 PM.mp4` | 65.8 s screen recording of the **nextayah** iOS app (a Quran recite and practice app) running on iOS 26, so the glass in it is Apple's system Liquid Glass. 384x848, about 47 fps, heavily compressed by WhatsApp. |

Nothing else in Downloads is a Liquid Glass reference. The other "glass" files there are my own earlier ICNL work (`ICNL Clear Glass Prototype`, posters, logo renders) and are not Apple references. If you meant to upload more than one sample, they did not arrive.

**Limits of this study.** One video, one app, low resolution. At 384 px wide a 1 px rim highlight is half a pixel, so I can describe where highlights sit and how they move, but not their exact falloff. Timings are counted in frames at 21 ms each, so they are good to about plus or minus 20 ms. Key frames are kept in `docs/rebuild/glass-frames/` (ignored by git, because they are screenshots of someone else's app and this repo is public).

## The interactions in the video, in order

| Time | What happens |
| --- | --- |
| 0:00 to 0:01 | Splash: a soft four-point star on a blue gradient, wordmark fades. |
| 0:02 to 0:04 | Mushaf tab, word-by-word view. Three glass elements on screen: header pill (surah, juz, page), a small floating toolbar (search, settings, Recite) and the tab bar. |
| 0:05 to 0:11 | Scores tab. Skeleton placeholders first, then content. The rank counts up from 0 to 87. |
| 0:11 to 0:12 | Tab switch Scores to Profile. The clearest lens frames in the video. |
| 0:14 to 0:29 | Practice and Explore tabs. Explore is a vertical feed of recitation cards; the current word in the card brightens as the audio plays. |
| 0:33 to 0:36 | Scrolling the Mushaf. Tab bar shrinks and fades while scrolling, then returns. |
| 0:36 to 0:47 | Settings sheet opens from the toolbar. Page colour, text colour, sliders, and a segmented control (Reading, Translation, Words) that is dragged back and forth. |
| 0:48 to 1:04 | Recite. Toolbar morphs into a stop pill with a moving iridescent gradient. Page text greys out; words are inked back in as they are recited, with a small bead of light on the current word. |
| 1:04 to 1:05 | Stop. The pill morphs back into the toolbar. |

## What the glass actually does

### 1. Two states: resting and moving

This is the most important thing in the video, and the thing blur-only glass gets wrong.

- **At rest, a selection indicator is nearly solid.** The selected segment in the settings sheet is an opaque white pill. The selected tab is a quiet frosted capsule, only slightly lighter than the bar.
- **In motion, it becomes a clear lens.** The moment the finger lands, the thumb turns transparent, grows, and the labels underneath are visibly bent. In the segmented control "Translation" reads as "Transl on" and "Reading" as "Rea ng" while the lens passes, with the letters near the rim squeezed and shifted. In the tab bar the "Scores" label is magnified and pulled sideways inside the lens.
- **On release it settles back to solid** over about three frames.

So refraction is spent on moments of movement, where the eye is already looking. At rest the control is calm and perfectly legible.

### 2. The lens is bigger than its track

While moving, the tab lens is roughly 1.25 times the height of the resting capsule and pokes slightly beyond the bar's own edge. The segmented thumb does the same over its track. It reads as a drop of glass lifted off the surface, not a highlight sliding in a groove.

### 3. Tint comes from what is underneath

- The tab lens turns teal as it approaches the profile avatar, because it is sampling the avatar's colour. It is not a fixed accent colour.
- The tab bar itself is navy over the navy Scores screen and near-black a moment later over the Profile screen. Same element, no theme change.
- Over the cream Mushaf page the bars are light glass with dark icons; over dark screens they are smoky glass with light icons. Icon and label colour flips with the content behind, so they stay legible.

### 4. Edges

- A thin bright rim, strongest on the upper-left arc and again faintly on the lower-right, as if lit from above left. It does not go all the way round at equal strength.
- Just inside the rim, content behind the bar is displaced. Page text passing under the header pill and tab bar stays recognisable as text in the middle of the bar but smears and shifts in the last few pixels before the edge.
- The centre of the bar is frosted, not clear: text behind it is softened enough that the bar's own labels win.
- A soft, wide, low-opacity shadow below each floating element. No hard drop shadow anywhere.

### 5. Shapes morph; they are not swapped

- **Toolbar to stop pill (0:48).** Icons motion-blur out over three frames. The capsule narrows from about 215 px to about 140 px over roughly eleven frames (230 ms). The gradient blooms in from the right and the stop glyph fades up inside the same capsule. One surface the whole time.
- **Settings sheet (0:36).** The sheet's controls appear first as a faint ghost over the page while the glass is still almost clear. Frost builds as the content fades in. At the same time the tab bar leaves and the toolbar drops into its place. Glass never ends up stacked on glass.
- **Stop (1:04).** The reverse, slightly faster.

### 6. Timing

| Interaction | Measured |
| --- | --- |
| Press response (lens lifts, grows, tints) | 1 to 2 frames, about 20 to 40 ms |
| Tab lens travel across one or two tabs | about 100 to 130 ms |
| Lens settle back to resting size and opacity | about 150 to 250 ms, with a small overshoot |
| Whole tab change, touch to rest | about 300 to 400 ms |
| Segmented thumb tap travel | about 100 ms |
| Segmented thumb drag | follows the finger continuously, reversible mid-way |
| Toolbar to stop pill morph | about 400 ms end to end |
| Sheet open | about 350 to 450 ms |
| Page theme cross-fade | about 500 ms, glass tint changes in step |

Everything is spring-like: fast start, soft landing, slight overshoot on settle. Nothing is linear and nothing waits before starting.

### 7. Things around the glass that make it feel expensive

- Skeleton placeholders in the shape of the content instead of spinners (Scores, Explore cards).
- The tab bar gets out of the way when you scroll the Mushaf and returns when you stop.
- The header pill drops its chevron during recitation: controls that cannot be used right now are removed, not disabled.
- Only one thing loops forever: the gradient in the stop pill, and it means "the microphone is live".
- The content layer is flat and quiet. The Mushaf page has no cards, no glass, no shadows. All of the material is in three small floating controls.

### 8. The recite highlight ("the highlights in the video")

- When Recite starts, all page text drops to a mid grey in one go.
- Each word returns to full ink as it is recited. In the video recited words are tinted violet-blue.
- A small soft bead of light, about one short word wide, sits on the word being recited and moves ahead with it. It is round and bright in the centre with a faint halo. It is a single element; the words themselves are not individually filtered.
- No boxes, underlines or background blocks on words.

## What this means for Al Mauiza

Rules I will build to. Each is checkable in the Glass Lab.

1. **Rest solid, move liquid.** Selection indicators (tab lens, segmented thumb, word bead) are calm at rest and become refracting lenses only between pointer down and settle.
2. **Lift on press.** Scale up about 1.15 to 1.25 and overflow the track while moving; settle with one small overshoot.
3. **Sample, do not paint.** Tint and icon colour derive from the content behind. Where true sampling is too expensive, derive tint from the known page theme and artwork colour, never from a fixed accent.
4. **Directional rim.** Highlight strongest upper-left, weaker lower-right, not a uniform white border.
5. **Refraction lives at the rim.** Centre is frosted and legible; displacement is confined to the outer few pixels.
6. **One surface morphs.** Mini player to full player, toolbar to recite pill, button to sheet: the same element changes shape. No cross-fading between two elements.
7. **Never glass on glass.** When a sheet or the full player arrives, the bars beneath leave.
8. **Three glass surfaces at most**, all small. Content stays flat.
9. **Press response inside one frame**, travel around 120 ms, settle around 200 ms. These become motion tokens.
10. **Only real state loops.** Microphone live, audio playing. Nothing else animates forever.
11. **Bars yield to reading.** Hide on scroll in the Mushaf, return on stop, and (lesson from our own November work) only user scrolls may hide them, never programmatic follow-scroll.

## What I will not copy

- nextayah's colours, its star mark, its gradient palette, leaderboards, XP and streak flames. Your brief asks for restraint and one champagne accent; a violet-pink gradient and a competitive scoreboard are the opposite of that.
- The violet tint on recited words. Our colour language is fixed in the brief (section 12): correct settles back to normal ink, amber for tajweed, red for wrong, outlined red for skipped, grey for unsure.

## Second reference: three Tarteel screenshots (sent in chat, 9 December)

These are functional references, not glass references. Tarteel's interface is flat dark Material: bordered boxes, a bright green microphone button with a glow, no refraction anywhere. Kept as `glass-frames/tarteel-1-dashboard.png`, `tarteel-2-mushaf.png`, `tarteel-3-hidden.png`.

**What they show that we want (the behaviour):**

| Screenshot | Behaviour worth having |
| --- | --- |
| Mushaf, hidden verses on | The words are gone but **every ayah marker stays exactly where it was and every line keeps its place** as a thin rule. The page geometry never moves, so your visual memory of where an ayah sits on the page still works. This is the hifz behaviour the brief describes as "everything except ayah numbers". |
| Same | The hide button opens into a small group with two more buttons: reveal the next word, reveal the next ayah. Peeking is one tap and does not leave the mode. |
| Mushaf, bottom bar | A running count of mistakes, mistakes on this page, and page accuracy as a percentage, always visible while reciting. One large microphone button in thumb reach. |
| Mushaf, top bar | One chip carries surah, page, juz and hizb, with the bookmark inside it. |
| Dashboard | "Test your memorisation randomly from anywhere in the Quran" is promoted as a headline feature. That is the same idea as your middle-ayah challenge, so it is clearly something people ask for. |
| Dashboard | Today's goals as a short list of ayah ranges, a weekly strip, an ayah a day. |

**What I would do differently, and why:**

- **The mask.** Tarteel replaces text with empty lines. Ours is frosted glass capsules over each hidden word, sized to the real word, so you can see how many words are left and how long each is, and each one melts away as you recite it. Same fixed geometry, more information, and it is where the liquid glass earns its place.
- **The dashboard.** Five tabs, a carousel, boxed cards inside a boxed page, a premium badge and sad faces on the days you missed. It is busy, and guilt is the wrong tone for this app. Ours shows one thing first (today's revision, with a single start button), then the memory map. Progress is measured by what you can recite, not by a streak. A quiet "days recited this week" line is enough.
- **The live counters.** Useful after a session, distracting during one. I would keep them out of sight while reciting and show them in the summary, with an optional setting to show them live.
- **The microphone button.** A glowing green disc is the loudest thing on a page of Quran. Ours is a glass control in the floating toolbar that becomes the stop pill, as in the nextayah video.
- **Peek controls.** Keep both (next word, next ayah) and add press-and-hold on any capsule to peek at just that word.

## Open questions for you

- The video shows a native iOS app. On the web I can match the behaviour closely on Chrome (your Play users). Safari and Firefox get the same shapes and motion with blur instead of true refraction. See `RESEARCH.md` section 1.
