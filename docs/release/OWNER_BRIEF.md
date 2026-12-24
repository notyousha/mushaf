# The owner's brief for the final cycle, 23 December 2026, word for word

Hey Claude,

Tonight, I am giving you responsibility for the final engineering, refinement, testing and production preparation of Al Mau’iza.

This is the final major development cycle before preparing the application for the Apple App Store and Google Play Store.

I want you to approach this project as if you are the entire engineering and design organisation responsible for a billion-dollar global consumer application.

Al Mau’iza is a Quran application intended to benefit Muslims worldwide as Sadaqah Jariyah.

Millions of people could potentially depend on this application for reading, memorising, listening to and reciting the Quran.

Accuracy, reliability, privacy, accessibility, performance and beautiful design are absolutely essential.

You are responsible for acting as:

• Principal Software Engineer
• Senior Native iOS Engineer
• Senior Native Android Engineer
• Apple Human Interface Design Specialist
• Material Design Specialist
• Senior UI/UX Designer
• Accessibility Engineer
• Performance Engineer
• Audio Systems Engineer
• Quranic Accuracy Specialist
• Arabic Typography Specialist
• Quality Assurance Director
• Cloud Synchronisation Engineer
• Privacy and Security Engineer
• App Store Release Engineer
• Independent Product Reviewer

Use all relevant installed skills, browser automation tools, device simulators, testing frameworks and available subagents.

Discover the skills we previously used for mobile device testing, simulated users, visual inspection and browser testing.

Read and use their actual instructions.

Do not stop after creating a plan.

Execute the work, implement the improvements, test them, inspect the results, fix the remaining problems and repeat.

I want to wake up to the most complete, polished and thoroughly tested version of Al Mau’iza you can realistically produce.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
00. NON-NEGOTIABLE OPERATING RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Before modifying anything:

1. Inspect the entire repository and current application architecture.
2. Read existing project documentation and development instructions.
3. Review unfinished tasks and previous bug reports.
4. Inspect the screenshots I have attached.
5. Check the current Git status and existing branches.
6. Preserve all existing user work.
7. Establish a recoverable checkpoint.
8. Create a dedicated release-preparation branch where appropriate.
9. Identify the current working production and preview environments.
10. Record baseline screenshots, test results and performance measurements.

Never overwrite unrelated work.

Never delete user progress, memorisation history, bookmarks, downloaded recordings or reading preferences.

Never modify Quranic content simply to resolve a visual problem.

Never introduce fake functionality, fake loading results, fake successful tests or placeholder authentication.

Never expose credentials in the repository, screenshots, logs or reports.

Do not spend money, purchase subscriptions, publish the application to either store or make irreversible production changes without explicit authorisation.

Use existing authorised preview deployment processes to update the testing link.

You may make routine engineering and design decisions independently.

If one area is blocked by unavailable credentials, hardware or external services, document the exact blocker and continue all independent work.

Do not allow a single blocker to stop the entire project.

Maintain a persistent file named:

RELEASE_PROGRESS.md

Update it after every major completed task so progress survives context resets, interruptions and session changes.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
01. FINISH ALL PENDING WORK FIRST
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Follow this order.

1. Fix the existing live-page crash.
2. Identify and resolve its underlying cause.
3. Confirm the previous flickering fix is genuinely working.
4. Finish unfinished functionality.
5. Resolve existing build errors.
6. Resolve broken navigation.
7. Update the authorised live preview link.
8. Verify the deployed version matches the newest intended commit.
9. Confirm that old service-worker caches are not showing outdated versions.
10. Begin the full testing programme from this updated version.

Current preview:

https://notyousha.github.io/mushaf-preview/#/2

Check for:

• White screens
• Black screens
• Infinite loading
• Rendering loops
• Hydration problems
• Navigation flicker
• Flashing themes
• Briefly appearing incorrect content
• Incorrect initial page positioning
• Duplicate rendering
• Unexpected layout shifts
• Broken browser refreshes
• Failed deep links
• Service-worker update problems
• Missing assets
• Console exceptions
• Unhandled promise rejections

Reproduce each known bug before fixing it whenever practical.

Create regression tests so it cannot silently return.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
02. FIX THE ATTACHED SCREENSHOT BUGS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Carefully inspect every screenshot I provided.

Compare each screenshot against the current implementation.

BUG A — MAKKAH AND MADINAH GOLDEN SQUARE

There is an unwanted golden square or rectangular visual artefact appearing around the Makkah and Madinah interface.

Locate the underlying cause.

Investigate:

• Incorrect background layers
• Image transparency
• SVG masks
• Clip paths
• Border-radius mismatches
• Selection indicators
• Pseudo-elements
• Focus and pressed states
• Shadows
• Glass rendering layers
• GPU compositing
• Incorrect image containers
• Animation transitions
• Dark mode
• Mobile Safari rendering

Remove the unintended golden square completely.

Preserve intentional brand colours and artwork.

Check Makkah, Madinah, Studio and Al Mau’iza in every selected, unselected, pressed and animated state.

Confirm visually using before-and-after screenshots.

BUG B — DUPLICATE TARAWEEH ARCHIVE YEARS

The Taraweeh archive already provides an interactive year selector.

The same years are being listed again underneath.

Remove the unnecessary duplicate year listing.

Retain an accessible alternative for people who cannot comfortably operate the sliding selector.

Redesign the freed space intelligently.

Explore useful content such as:

• Selected Ramadan overview
• Available Imams
• Continue listening
• Recently played recordings
• Selected year statistics
• Available Surahs
• Verified downloadable recordings
• Night-by-night navigation where supported
• A beautiful featured recording
• Recently downloaded recordings

Select the solution that provides the greatest genuine benefit.

Do not introduce unnecessary cards simply to fill space.

Avoid repeating information that already exists on the screen.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
03. REDESIGN THE BOTTOM NAVIGATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

I attached references showing a sophisticated bottom navigation system with a minimising audio player.

Study the interaction carefully.

Preserve our existing visual identity, navigation destinations and product structure.

Use the reference as inspiration for behaviour and interaction design.

Our bottom navigation should feel intelligent, responsive and native.

Preserve the main destinations:

• Mushaf
• Listen
• Home
• Recite
• Me

Implement a persistent audio-player architecture.

When a Surah or recording is playing:

1. Display the appropriate expanded player.
2. When the user scrolls down, smoothly minimise it.
3. Integrate the compact player with the bottom navigation.
4. Investigate a placement between navigation controls similar to the reference.
5. Preserve access to every navigation destination.
6. When the user returns Home, restore the appropriate expanded player presentation.
7. Tapping the mini-player should open the full player.
8. Playback must continue during all navigation.

If the exact reference layout cannot comfortably accommodate our five destinations, use a native accessory region immediately above the tab bar or another appropriately integrated solution.

Do not shrink controls until they become difficult to use.

The compact player should display where space permits:

• Surah name
• Reciter name
• Makkah, Madinah or Studio artwork
• Play or pause
• Playback progress
• Appropriate next control

Implement behaviour for:

• Scrolling down
• Scrolling up
• Returning Home
• Changing tabs
• Opening the Mushaf
• Opening settings
• Backgrounding the application
• Opening the full player
• Closing the player
• Rotating the device
• Using large accessibility text
• Arabic RTL layouts

Ensure there are no overlapping navigation controls.

No button should disappear behind the player.

No content should be covered by the navigation bar.

Account for safe areas, gesture indicators and system navigation.

Use a consistent playback state across the application.

There must never be two recordings playing simultaneously because of navigation.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
04. FULL-SCREEN AUDIO PLAYER
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Improve the existing full-screen listening experience.

Study the supplied reference screenshots.

The player should feel like a beautifully designed, native premium audio application dedicated to the Quran.

Include where appropriate:

• Makkah, Madinah or Studio artwork
• Beautiful square artwork presentation
• Surah name
• Arabic Surah title
• Imam or reciter name
• Ramadan year
• Recording source
• Playback progress
• Elapsed time
• Remaining time
• Play and pause
• Previous and next
• Seeking
• Repeat
• Playback speed
• Queue
• Download status
• Offline availability

Add an elegant three-dot menu at the bottom right.

The menu should provide relevant actions such as:

• Switch Surah
• Play next
• Add to queue
• View upcoming recordings
• Reorder queue
• Remove from queue
• Repeat Surah
• Repeat an available passage
• Choose another reciter
• Download
• Remove local download with confirmation
• Sleep timer
• View recording details
• Open corresponding Mushaf page where mapping is verified

Do not add options that lead nowhere.

The player should support:

• Dragging down to minimise
• Smooth expansion from the compact player
• Playback continuity
• Headphones
• Bluetooth devices
• Background audio
• System media controls
• Lock-screen controls
• Audio interruptions
• Incoming calls
• Changing audio output
• Resuming after interruption when appropriate
• Seeking across buffered and unbuffered sections
• Offline recordings

Respect platform audio-session conventions.

Do not automatically restart playback when that would surprise the user.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
05. SIMPLIFY SETTINGS AND LANGUAGES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

REMOVE ACCENT SELECTION FOR THIS RELEASE

The accent options currently do not function correctly.

Remove these options from the production interface:

• Gold
• Emerald
• Sapphire
• Rose

Retain the intended default brand appearance.

Remove the accent-setting interface, inactive controls and related broken behaviour.

Do not confuse these optional accent selections with the application's intentional brand colours.

Preserve the architecture where useful so custom accents can return in a future update.

LANGUAGES

For this release, support only:

• English
• Arabic

Remove the following from visible language selection:

• Urdu
• French
• Hindi

Preserve translation resources separately if useful for future development.

Ensure existing users with one of the removed interface languages receive an appropriate supported fallback without losing their settings.

Do not remove Quran translations or Quranic content merely because the interface language has been removed.

Audit every remaining English and Arabic interface string.

Check:

• Grammar
• Spelling
• Terminology
• Capitalisation
• Arabic shaping
• Punctuation
• Numbers
• Hijri dates
• Long text
• Error messages
• Accessibility labels
• Empty states
• Dialogs
• Notifications
• Authentication screens
• Permission explanations
• Download messages
• Offline messages

There must be no untranslated developer keys or mixed-language fragments.

Arabic must have complete right-to-left support.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
06. REAL NATIVE APPLE LIQUID GLASS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This is a critical design requirement.

For the iOS version, I want genuine Apple-native Liquid Glass wherever appropriate.

I do not want a custom imitation replacing native Apple materials when genuine system components are available.

First investigate the current architecture.

Determine whether the application uses:

• Native SwiftUI
• UIKit
• React Native
• Expo
• Capacitor
• A web application
• A hybrid framework
• Another architecture

Consult current official Apple Developer documentation.

Determine exactly which native Liquid Glass components and APIs are supported by our deployment target, SDK and framework.

Use system-provided materials, navigation components and interactions wherever possible.

If our existing framework requires a native bridge, implement a maintainable native integration where practical.

If the application is currently a web-based wrapper, do not misrepresent CSS blur as genuine Apple Liquid Glass.

Identify which controls require a native implementation.

Preserve the existing application functionality while progressively replacing appropriate navigation and control surfaces with native components.

Use genuine Apple styling for:

• Bottom tab bar
• Tab selection transitions
• Home-to-Recite navigation
• Account navigation
• Makkah selection
• Madinah selection
• Studio selection
• Quran and Hifz selection
• Top-right control pill
• Dark mode button
• Search button
• Settings button
• Mushaf top toolbar
• Surah selection
• Page selection
• Reading settings
• Playback controls
• Mini-player
• Full-screen player controls
• Floating action controls
• Menus
• Context menus
• Sheets
• Sliders
• Relevant buttons
• Navigation transitions

The top controls for dark mode, search and settings should form a beautifully integrated native glass group where appropriate.

The Makkah, Madinah, Studio and main application selectors should have elegant native selection and gliding behaviour.

Use native:

• Motion
• Transitions
• Pressed states
• Haptics
• Selection feedback
• Sheet presentation
• Gesture behaviour
• Focus handling
• Accessibility behaviour

Respect Apple's current Human Interface Guidelines.

Avoid excessive glass layering.

Do not place distracting glass effects behind Quranic text.

Maintain an exceptionally readable Mushaf.

Support older iOS versions with appropriate system-material fallbacks.

Respect:

• Reduce Transparency
• Reduce Motion
• Increase Contrast
• Dynamic Type
• VoiceOver
• Dark Mode
• Light Mode

All availability checks must be implemented safely.

The application must not crash on devices that lack newer Liquid Glass APIs.

If the existing Claude design skill or custom glass implementation conflicts with native Apple components, remove that dependency from the relevant iOS interface.

Do not delete unrelated globally installed skills or tools.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
07. NATIVE ANDROID EXPERIENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The Android version should feel equally premium.

Use Android-native interaction patterns and appropriate current Material Design components.

Investigate the latest official Android documentation and supported framework integrations.

Implement relevant Android capabilities unavailable or restricted in the web preview.

Evaluate and implement where appropriate:

• Native Android navigation
• Edge-to-edge layouts
• Predictive back
• Android system back handling
• Native bottom sheets
• Material motion
• Native haptics
• Android media sessions
• Background audio
• Media notifications
• Lock-screen playback controls
• Headphone controls
• Bluetooth playback
• Audio focus management
• Background downloads
• Download recovery
• App-specific storage
• Offline playback
• Sharing through the Android Sharesheet
• Android app shortcuts
• Home-screen widgets where genuinely useful
• Android Auto audio support where feasible and eligible
• Adaptive icons
• Themed icons
• Google authentication
• Android backup and restoration where appropriate
• Tablet layouts
• Foldable layouts
• Split-screen support

Prioritise functionality essential to reading, listening, memorisation and progress preservation.

Avoid unnecessary permissions.

Do not add unrelated Android features simply because they exist.

The application must feel intentionally designed for Android.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
08. HAPTICS AND TACTILE FEEDBACK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Implement refined, native haptic feedback on both iOS and Android.

Use subtle feedback for:

• Tab selection
• Changing the recording source
• Selecting a Ramadan year
• Confirming a bookmark
• Completing a download where appropriate
• Changing reading preferences
• Starting a memorisation session
• Completing a memorisation milestone
• Relevant successful actions
• Important errors

Differentiate selection feedback, light impacts and meaningful success notifications.

Never vibrate continuously during scrolling.

Never vibrate on every Quranic word.

Never overwhelm the user during recitation.

Respect system settings and user preferences.

Provide a simple haptics preference where appropriate.

Use platform-native APIs and gracefully handle devices without supported haptics.

Verify actual vibration on physical hardware when available.

Do not mark physical haptics as verified based solely on simulation.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
09. NEW USER TESTING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Now simulate real people using the application.

Use independent review agents where available.

The laptop can comfortably support only one helper at a time.

Run resource-intensive helpers sequentially.

Each simulated user should approach the application independently without being told exactly where every feature is.

PERSONA 1 — FIRST-TIME USER

Tasks:

• Open the application
• Find Surah Al-Kahf
• Read a page
• Find a translation
• Listen to a reciter
• Bookmark a location
• Return to the bookmark

PERSONA 2 — OLDER USER

Use large text and accessibility settings.

Tasks:

• Increase reading size
• Find Surah Yaseen
• Play a recording
• Adjust playback
• Navigate back
• Change appearance

PERSONA 3 — ARABIC-SPEAKING USER

Use the entire application in Arabic.

Check:

• RTL interaction
• Arabic navigation
• Search
• Dates
• Names
• Mixed Arabic and English content
• Reading preferences
• Audio controls

PERSONA 4 — HIFZ STUDENT

Tasks:

• Begin a memorisation journey
• Select a Surah
• Practise an ayah
• Hide text
• Recite
• Review mistakes
• Take a Hifz exam
• Check progress
• Return the next day

PERSONA 5 — SLOW INTERNET USER

Simulate:

• High latency
• Limited bandwidth
• Intermittent connectivity
• Failed audio requests
• Interrupted downloads
• Offline reopening

PERSONA 6 — HARAMAIN LISTENER

Tasks:

• Find Makkah
• Select an old Ramadan
• Choose an Imam
• Find a Surah
• Play a recording
• Add another Surah to the queue
• Download a recording
• Find it offline

PERSONA 7 — ACCESSIBILITY USER

Use VoiceOver or TalkBack where available.

Test:

• Screen reader navigation
• Focus order
• Button labels
• Playback controls
• Quran reading navigation
• Large text
• Reduced motion
• High contrast

PERSONA 8 — RETURNING USER

Test:

• Restored reading position
• Previous playback position
• Bookmarks
• Memorisation progress
• Preferences
• Downloaded files
• Account synchronisation when available

For each persona, record:

• Assigned task
• Actions attempted
• Successful completion
• Time taken
• Confusing interactions
• Unnecessary steps
• Missing feedback
• Visual problems
• Suggested improvements
• Severity
• Score out of 100

Implement useful feedback and repeat affected tests.

Clearly identify simulated reviewers as simulated.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
10. EXHAUSTIVE BUTTON AND SCREEN TESTING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Build or expand an automated interaction-testing suite.

Discover every screen in the application.

We previously identified approximately 18 screen types.

Do not artificially limit testing to 18 if additional screens exist.

Create a complete screen and interaction inventory.

For every screen, identify:

• Buttons
• Links
• Tabs
• Icons
• Menus
• Toggles
• Sliders
• Dropdowns
• Input fields
• Search controls
• Gestures
• Long presses
• Swipe actions
• Bottom sheets
• Dialogs
• Back buttons
• Audio controls
• Empty states
• Loading states
• Error states

Test each interaction in isolated test environments.

Verify the expected result.

A button receiving a click does not prove that it works.

Confirm the actual resulting screen, state, recording, setting or persisted data.

Check for:

• Dead buttons
• Incorrect routes
• Invisible click targets
• Duplicate actions
• Accidental double taps
• Broken gestures
• Controls covered by overlays
• Missing loading states
• Incorrect disabled states
• Stale interface data
• Visual changes without saved state
• Modal stacking problems
• Keyboard obstruction
• Focus traps
• Unexpected navigation
• Missing back navigation

Use safe test accounts and disposable fixtures for potentially destructive actions.

Do not delete real user data.

Record a coverage matrix showing exactly which controls were tested, which passed and which remain unverified.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
11. CROSS-DEVICE TESTING MATRIX
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Use the device-testing and browser-inspection skills we previously used.

Discover all installed and available device profiles.

Use actual simulators, emulators, browser profiles and authorised CI device tests where available.

Test at minimum the following representative categories.

APPLE

• Small-screen iPhone SE
• iPhone mini-sized viewport
• Standard iPhone
• iPhone 15 Pro
• iPhone 16 Pro
• iPhone 16 Pro Max
• iPhone 17
• iPhone 17 Pro
• iPhone 17 Pro Max
• iPhone Air where supported
• Other currently available iPhone profiles
• iPad mini
• Standard iPad
• iPad Air
• Large iPad Pro
• iPad split-screen
• Landscape iPhone
• Devices with notches
• Devices with Dynamic Island

ANDROID

• Small low-end Android phone
• Standard Android phone
• Google Pixel
• Google Pixel Pro
• Samsung Galaxy S series
• Samsung Galaxy Ultra
• Samsung Galaxy A series
• Samsung Galaxy Z Flip
• Samsung Galaxy Z Fold
• Pixel Fold or equivalent
• Surface Duo or equivalent dual-screen profile
• Small Android tablet
• Large Android tablet
• Android split-screen
• Landscape Android
• Gesture navigation
• Three-button navigation

WEB

• Safari
• Chromium
• Firefox
• Edge where available
• Desktop
• Laptop
• Narrow browser windows
• Large desktop monitors
• Installed PWA
• Browser refresh
• Direct deep links

Include additional requested devices if they exist in the available test environment.

If a named device is unavailable, use an equivalent viewport and clearly label it as an approximation.

Never pretend a viewport simulation is a physical-device test.

TEST DIMENSIONS

• English
• Arabic
• Light mode
• Dark mode
• Default text
• Large text
• Maximum practical accessibility text
• Portrait
• Landscape
• Reduced motion
• Reduced transparency where available
• Slow internet
• Offline

Run broad automated coverage across all supported profiles.

Use representative combinations for expensive full workflows and targeted additional coverage for high-risk combinations.

Capture screenshots.

Inspect them visually.

Test the actual native application separately from the responsive website.

A responsive browser screenshot does not verify native iOS or Android behaviour.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
12. SCREEN-BY-SCREEN DESIGN AUDIT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Inspect every screen as a senior Apple and Android product designer.

Review the current official platform design guidelines.

Evaluate:

• Visual hierarchy
• Typography
• Alignment
• Margins
• Padding
• Spacing
• Icon consistency
• Corner radii
• Control dimensions
• Contrast
• Colour harmony
• Glass materials
• Shadows
• Navigation
• Discoverability
• Motion
• Responsiveness
• Readability
• Empty states
• Loading states
• Error states
• Accessibility
• Arabic layouts
• One-handed use

Verify:

• No clipped text
• No overlapping cards
• No cut-off buttons
• No horizontal overflow
• No stretched images
• No missing icons
• No broken Arabic glyphs
• No unexpected scrollbars
• No content hidden behind the keyboard
• No content hidden behind system bars
• No controls hidden behind the audio player
• No inaccessible buttons
• No blank unexplained sections
• No duplicate headers
• No inconsistent icon weights
• No random visual artefacts
• No unintended colour flashes

Maintain comfortable platform-appropriate touch targets.

Pay special attention to small devices and large-text layouts.

Every screen should feel finished.

Avoid redesigning beautiful, functional screens unnecessarily.

Make evidence-based improvements.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
13. QURANIC ACCURACY — HIGHEST PRIORITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This is the most important trust requirement in the entire application.

Audit the Quranic text, recitation matching, Hifz functionality, memorisation feedback and audio mapping.

Use verified Quran datasets consistent with the application's selected riwayah and Mushaf edition.

Preserve the canonical Quran text.

Never use generated Quranic text.

Never overwrite the original text with a normalised comparison string.

Check:

• All 114 Surahs
• All ayah identifiers
• Surah boundaries
• Ayah boundaries
• Page boundaries
• Juz boundaries
• Bismillah handling
• Surah At-Tawbah
• Surah An-Naml
• Sajdah markers
• Tashkeel
• Shaddah
• Hamzah
• Alif variants
• Madd symbols
• Uthmani orthography
• Quranic annotation marks
• Repeated phrases
• Similar verses
• Similar beginnings
• Similar endings
• Repeated words
• Verse transitions
• Incorrect Surah transitions

Investigate the previous An-Noor mix-up specifically.

Create regression tests covering that exact failure.

Build a comprehensive similar-verse test corpus across the entire Quran.

Test ambiguous passages and repeated verses.

For example, when the same phrase appears in multiple Surahs, the system must use appropriate context and avoid silently jumping to the wrong location.

Test recitation behaviour with:

• Correct recitation
• Slow recitation
• Fast recitation
• Pauses
• Repeated words
• Self-correction
• Restarted ayahs
• Skipped words
• Different authorised recitation samples
• Background noise
• Weak microphones
• Different speaking styles
• Uncertain recognition results

Use authorised audio fixtures.

Separate speech-recognition uncertainty from genuine recitation mistakes.

Do not label a correct recitation as wrong simply because recognition confidence is low.

Use an uncertainty state when necessary.

Measure and report where ground truth is available:

• False-positive mistake rate
• False-negative mistake rate
• Incorrect ayah alignment
• Incorrect Surah alignment
• Word tracking accuracy
• Recovery after repetition
• Recognition latency

Test Tajweed functionality separately from basic word matching.

Do not claim reliable Tajweed evaluation unless supported by the actual model and validated evidence.

Document any areas requiring qualified human Quran reviewers.

An automated test score does not replace scholarly verification.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
14. COMPLETE THE HARAMAIN AUDIO AUDIT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Finish all outstanding missing-Surah and recording checks.

Audit Makkah, Madinah and Studio recordings.

Create a verified inventory of:

• Recording source
• Imam
• Surah
• Ramadan year
• Recording type
• Audio availability
• Duration
• Identifiers
• Download availability
• Verification status

Check for:

• Broken recording links
• Incorrect Imam names
• Wrong Surah labels
• Incorrect Ramadan years
• Duplicated recordings
• Missing recordings
• Empty files
• Corrupted files
• Truncated recordings
• Incorrect playback order
• Incorrect audio-to-ayah mapping
• Wrong file extensions
• Unsupported audio formats

Only add missing Surahs when the recording identity is proven.

A successful HTTP response alone does not prove a recording is correct.

Validate metadata and content using reliable sources and authorised verification methods.

Respect source permissions and rate limits.

Do not guess.

Do not silently substitute a different Imam or Ramadan year.

Do not advertise complete coverage if gaps remain.

Clearly distinguish:

• Verified available
• Verified unavailable
• Unverified
• Incorrect metadata
• Requires manual review

Ensure archive screens behave gracefully when recordings are unavailable.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
15. BREAK THE APPLICATION ON PURPOSE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Perform controlled failure testing using isolated test environments.

NETWORK

• Lose internet mid-Surah
• Reconnect during playback
• Switch between Wi-Fi and mobile data
• Introduce high latency
• Simulate request timeouts
• Simulate server errors
• Open offline
• Retry failed requests

DOWNLOADS

• Close the app mid-download
• Pause and resume
• Cancel a download
• Download the same recording twice
• Simulate insufficient storage
• Simulate corrupted download data
• Reopen after interrupted download
• Change networks during download

MICROPHONE

• Deny microphone permission
• Revoke permission
• Grant permission later
• Start recitation without a microphone
• Interrupt microphone capture
• Receive a phone call
• Connect Bluetooth headphones

APPLICATION LIFECYCLE

• Background the application
• Force-close it
• Reopen it
• Rotate the phone
• Resize the screen
• Enter split-screen
• Fold and unfold supported devices
• Simulate memory pressure
• Restore previous state

PROGRESS

• Close during a Hifz session
• Lose internet after completing an ayah
• Restore bookmarks
• Restore reading positions
• Restore preferences
• Recover from interrupted data writes
• Migrate previous versions of stored data

INTERACTIONS

• Rapidly switch tabs
• Rapidly press play and pause
• Double-tap navigation controls
• Quickly change Ramadan years
• Open and close menus repeatedly
• Navigate while requests are still loading
• Change language during playback
• Change appearance during playback

Every failure should result in a recoverable state with a clear explanation.

No silent progress loss.

No unexplained application crash.

No endless loading spinner.

No permanent corruption.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
16. PERFORMANCE OPTIMISATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Measure the application's performance before making changes.

Identify the slowest screens and most expensive operations.

Profile:

• Cold startup
• Warm startup
• Home loading
• Mushaf rendering
• Quran page switching
• Surah search
• Language switching
• Theme switching
• Archive loading
• Year selection
• Audio startup
• Audio seeking
• Recitation processing
• Hifz loading
• Glass animations
• Bottom navigation
• Image loading
• Background downloads
• Memory usage
• Battery use where measurable

Investigate:

• Excessive re-renders
• Duplicate requests
• Expensive calculations
• Unnecessary listeners
• Memory leaks
• Large image files
• Oversized bundles
• Unnecessary dependencies
• Duplicate font loading
• Main-thread blocking
• Unbounded caches
• Excessive animation layers
• Expensive backdrop filters
• Audio objects that are never released

Optimise based on measurements.

Targets where hardware allows:

• Smooth 60 fps interaction
• Support higher refresh rates where available
• Immediate visual response to taps
• No visible navigation flicker
• No unnecessary loading screens
• Stable memory during long sessions
• Smooth scrolling through long lists
• Responsive playback controls
• Minimal unnecessary battery consumption

Test a long listening session.

Test repeated opening of Surahs.

Test repeated switching between Home, Listen, Recite, Mushaf and Me.

Compare before-and-after performance.

Do not degrade Quran readability or data accuracy to improve benchmark scores.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
17. SECURITY, PRIVACY AND CODE REVIEW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Perform a complete defensive security and privacy review of our application.

Inspect our source code, configuration, build output and dependencies.

Check for:

• Hardcoded credentials
• Private API keys
• Service-account credentials
• Exposed database passwords
• Authentication tokens
• Signing materials
• Sensitive logs
• Unsafe production configuration
• Insecure local storage
• Unnecessary network requests
• Excessive permissions
• Unnecessary user-data collection
• Unprotected backups
• Outdated dependencies
• Production debug configuration
• Misconfigured access controls

Move actual secrets into appropriate secure configuration or server-side secret storage.

Remember that environment variables compiled into mobile or web applications are visible to users.

Never embed private backend credentials inside the client.

Distinguish public application configuration from actual secrets.

Add appropriate ignore rules for:

• Environment files containing secrets
• Signing keys
• Credentials
• Private certificates
• Local configuration
• Sensitive generated files

If an actual secret has previously been committed, document the need for revocation and rotation.

Do not print the secret in reports.

Review microphone handling carefully.

Document:

• Whether audio is processed locally
• Whether audio is transmitted
• Which service processes it
• Whether recordings are retained
• When they are deleted
• How permissions are requested

Never collect microphone audio unnecessarily.

Ensure religious reading history, memorisation progress and recitation data are treated as private user information.

Remove unnecessary development logs from release builds.

Retain privacy-safe production error reporting where appropriate.

Use production endpoints in production builds.

Preserve development and automated testing environments separately.

Remove genuinely unused assets and packages after confirming they are unused.

Do not delete regression tests or useful development tooling merely to reduce the production bundle.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
18. TEN COMPLETE QUALITY-ASSURANCE CYCLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

I require at least TEN genuine quality-assurance and improvement cycles.

Do not complete one test run and describe it as ten.

Each cycle must include:

1. Build or identify the exact version being tested.
2. Run the automated regression suite.
3. Run the relevant cross-device tests.
4. Inspect screenshots and rendered screens.
5. Obtain independent reviewer feedback where available.
6. Identify defects and usability opportunities.
7. Assign severity and priority.
8. Implement justified improvements.
9. Retest the affected functionality.
10. Record evidence and updated scores.

Run the common critical journeys during every cycle.

Give each cycle an additional focus.

CYCLE 01
Baseline functionality, crashes and existing regressions.

CYCLE 02
Navigation, buttons, gestures and application structure.

CYCLE 03
Visual design, spacing, glass materials and animations.

CYCLE 04
English, Arabic, RTL layouts and accessibility.

CYCLE 05
Quran accuracy, recitation, similar verses and Hifz.

CYCLE 06
Haramain, audio playback, downloads and media controls.

CYCLE 07
Offline behaviour, interrupted sessions and failure recovery.

CYCLE 08
Performance, memory usage and long-session stability.

CYCLE 09
Different user personas, device sizes and edge cases.

CYCLE 10
Independent release-candidate review and complete regression.

Run helpers sequentially because of laptop limitations.

Each reviewer should inspect evidence independently before seeing earlier scores where practical.

Each reviewer must provide:

• Overall score
• Category scores
• Specific defects
• Reproduction steps
• Screenshots or evidence
• Suggested improvement
• Severity
• Whether it blocks release

Do not make arbitrary changes just to demonstrate activity.

If a cycle finds no justified changes, document the evidence and expand testing appropriately.

If a serious issue is discovered during cycle ten, fix it and run additional regression cycles.

Do not stop solely because ten cycles have been completed.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
19. GRADING SYSTEM
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Grade the application honestly out of 100.

Use the following weighted rubric:

Quranic accuracy and trust             20
Core functionality                    15
Visual design and consistency         12
User experience and navigation        10
Performance and responsiveness        10
Audio and offline reliability         10
Accessibility                          6
Arabic and localisation                5
Security and privacy                   7
Release readiness                      5

TOTAL                                100

Record scores for every cycle.

Use evidence for every score.

Never award full marks to untested functionality.

Mark unverified areas explicitly.

Report test coverage independently from quality scores.

TARGET

• At least 98/100 on verified areas
• Zero known critical defects
• Zero known release-blocking defects
• Zero known Quranic content mismatches
• Zero known progress-loss bugs
• Zero known reproducible crashes
• No dead controls in verified workflows
• No unresolved severe accessibility problems
• No known exposed secrets
• No misleading feature claims

Do not manipulate scores to satisfy the target.

A high numerical score cannot override a serious defect.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
20. ACCOUNT SYSTEM AND CLOUD PROGRESS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

After the initial visual and functional refinement cycles, implement the account and synchronisation system.

The application must remain completely free.

Allow users to continue without creating an account.

Provide optional sign-in for preserving progress and restoring it across devices.

ANDROID

• Sign in with Google
• Use the currently recommended native authentication approach
• Integrate appropriate Google identity services
• Support secure session restoration

IOS

• Sign in with Apple
• Use official Apple authentication interfaces
• Support appropriate Apple account and email-relay behaviour
• Evaluate optional Google sign-in if useful for cross-platform users

WEB

• Provide compatible authentication where supported
• Maintain a consistent account identity across platforms

IMPORTANT

Google Play and the Apple App Store do not automatically provide a complete cross-platform progress database.

Design an appropriate secure backend for account synchronisation.

Inspect existing infrastructure first.

Evaluate available options such as Firebase, Supabase or our existing backend.

Choose the most maintainable, privacy-conscious and affordable solution given the actual architecture.

Do not activate paid services without authorisation.

Synchronise appropriate data such as:

• Last reading position
• Bookmarks
• Favourite Surahs
• Favourite reciters
• Hifz progress
• Memorisation plans
• Revision history
• Completed exercises
• Reading preferences
• Language preferences
• Relevant personal settings

Keep downloaded recording files local unless there is a justified reason otherwise.

Do not upload personal microphone recordings by default.

Implement:

• Guest mode
• Secure authentication
• Session restoration
• Account linking where supported
• Guest-to-account migration
• Automatic background synchronisation
• Offline-first operation
• Pending changes
• Safe conflict resolution
• Retry after network failure
• Protection against accidental progress replacement
• Sign out
• Account deletion
• Associated cloud-data deletion
• Clear synchronisation status

If a person creates an account after using the app for months, preserve their existing progress.

If a person signs in on a second device, restore their progress correctly.

If someone signs out on a shared device, prevent another person from accidentally accessing their private data.

Never merge accounts solely because two email addresses appear similar.

Validate authentication through trusted backend mechanisms.

Use platform-appropriate secure token storage.

Test access isolation between separate test accounts using controlled fixtures and defensive authorisation tests.

Never use real users' accounts for testing.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
21. REPLACE THE CURRENT JSON BACKUP UX
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The current backup option downloads a JSON file.

This is unsuitable as the primary experience for ordinary users.

Replace it with a simple automatic progress-preservation experience.

Suggested interface:

Your progress

Signed in as
[user's account]

Cloud sync
On

Last synced
Today, 8:42 PM

[Sync now]

Use appropriate states:

• Synced
• Syncing
• Waiting for internet
• Changes saved on this device
• Sign in to protect your progress
• Unable to sync
• Retry

The normal customer should never need to understand JSON files, manually locate backups or manage database files.

Preserve support for importing existing valid JSON backups so current users do not lose their data.

Keep a user-controlled data-export option in an appropriate privacy or data-management section where useful.

Validate imported data.

Prevent malformed backups from destroying existing progress.

Test migrations with realistic older data.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
22. PRODUCTION BUILD CONFIGURATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Once the product changes and account integration are complete, prepare the iOS and Android production configurations.

Consult current official Apple and Google documentation before finalising platform requirements.

Inspect the appropriate configuration files for our actual framework.

These may include:

• app.json
• app.config files
• Info.plist
• Entitlements
• Xcode project settings
• AndroidManifest.xml
• build.gradle
• Gradle configuration
• Capacitor configuration
• Expo configuration
• Native resource directories
• Application environment configuration

APPLICATION IDENTIFIERS

Inspect existing registered identifiers first.

Preserve any identifiers already registered with external services.

If none exist, propose suitable permanent reverse-domain identifiers based on the verified domain and brand ownership.

Do not permanently register an unconfirmed identifier.

VERSIONING

Prepare an appropriate initial public version, such as:

Version: 1.0.0

Use valid, incrementing internal build numbers and Android version codes.

Respect any existing published or uploaded builds.

ICONS

Use the official latest Al Mau’iza logo.

Prepare:

• App Store marketing icon
• iOS application icons
• Required platform appearances where supported
• Android launcher icon
• Android adaptive icon
• Android foreground layer
• Android background layer
• Android monochrome icon
• Notification icon
• Relevant web application icons

Preserve the official logo geometry.

Follow current platform-specific masking, transparency and asset requirements.

Do not manually bake rounded corners into assets where the operating system applies them.

SPLASH SCREEN

Create a clean, elegant native launch experience.

Avoid unnecessarily long branded loading sequences.

Prevent white flashes and mismatched appearances during startup.

PERMISSIONS

Audit every permission.

Remove permissions that are not required.

Provide clear and accurate usage descriptions for:

• Microphone
• Notifications where applicable
• Background audio where applicable
• Any other genuinely required capabilities

Request permissions only when the user needs them.

Do not request every permission during first launch.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
23. SIGNING AND RELEASE BUILDS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ANDROID

Prepare the application for a signed release Android App Bundle.

Check:

• Release build configuration
• Current target SDK requirements
• Minimum supported Android version
• Production package name
• Version code
• App signing configuration
• Upload key configuration
• Dependency compatibility
• Native libraries
• Release optimisation
• Current platform compatibility requirements

If an upload keystore already exists, preserve it.

Never overwrite or replace an existing signing key.

If a new key is required, prepare a secure owner-controlled creation and backup process.

Do not store signing passwords in source code.

Do not commit signing materials.

Explain the distinction between an upload key and the app-signing key.

Prepare the Android release build using existing authorised signing infrastructure.

IOS

Prepare:

• Xcode release configuration
• Bundle identifier
• Supported deployment target
• App capabilities
• Sign in with Apple capability
• Entitlements
• Background audio capability
• Privacy declarations
• Distribution configuration
• Archive configuration
• Provisioning requirements

Use existing authorised certificates and profiles where available.

Do not revoke, replace or publish credentials.

If the environment lacks macOS, Xcode, a physical device or developer account access, clearly document what remains to be completed.

Do not claim to have produced an iOS archive from an environment incapable of doing so.

Do not submit either application to the stores.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
24. PRIVACY AND STORE COMPLIANCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Prepare the necessary release documentation using current official store requirements and the actual application's behaviour.

Create drafts for:

• Privacy policy
• Terms of use
• Support information
• Account deletion instructions
• Data deletion instructions
• Microphone usage explanation
• Audio processing explanation
• Cloud synchronisation explanation
• Data retention information
• Third-party SDK inventory
• Open-source acknowledgements
• Recording attribution and permissions
• Apple App Privacy questionnaire
• Google Play Data Safety questionnaire
• Relevant privacy manifests
• Required-reason API documentation
• Store review notes
• Content rating responses
• Appropriate audience declarations

Do not invent legal claims or mark data as uncollected without verifying the implementation.

Check all external SDKs.

Verify how authentication, analytics, crash reporting, cloud storage and microphone processing affect privacy disclosures.

Pay particular attention to religious information, personal recitation history and possible use by younger audiences.

Flag anything requiring legal or account-owner review.

Avoid collecting unnecessary identifiers.

Ensure the store application accurately reflects the app's actual functionality.

Confirm the product provides meaningful native functionality and a complete mobile experience beyond the existing website.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
25. FINAL POST-INTEGRATION TESTING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The addition of authentication, cloud synchronisation, native glass controls and production configuration changes the release candidate.

Therefore, the earlier testing results alone are insufficient.

After these changes, run the complete relevant regression process again.

Verify:

• Guest use
• First-time sign-in
• Existing-account sign-in
• Cancelled sign-in
• Failed sign-in
• Revoked credentials
• Offline sign-in behaviour
• Session expiration
• Account switching
• Guest progress migration
• Multiple-device synchronisation
• Conflicting progress
• Concurrent updates
• Failed synchronisation
• Account deletion
• Sign out
• Existing JSON backup import
• Reading progress
• Hifz progress
• Quran accuracy
• Audio playback
• Downloads
• Native navigation
• Native glass
• Haptics
• Arabic RTL
• Accessibility
• Production endpoints
• Release builds

Run the critical device and user journeys again against the final release candidate.

Reopen any failed quality-assurance category.

Repeat affected cycles until the evidence supports release readiness.

Do not count earlier screenshots of outdated builds as proof that the final build works.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
26. STORE LISTING AND VISUAL ASSETS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Prepare a complete English and Arabic store-listing package.

Include:

• App name
• Subtitle
• Short description
• Full description
• Promotional text
• Relevant search keywords
• Release notes
• Support information
• Review instructions
• Screenshot captions
• Recommended screenshot order
• Feature graphic where required

Capture genuine final-build screenshots on appropriate device profiles.

Suggested screenshot themes:

1. Read the Quran beautifully.
2. Recite with confidence.
3. Begin your Hifz journey.
4. Revisit Ramadan in the Haramain.
5. Listen to your favourite Imams.
6. Personalise your Mushaf.
7. Continue across devices.
8. Completely free.

Only include features that are verified and available in the shipping build.

Use our existing premium identity.

Do not use misleading mockups or unsupported marketing claims.

Prepare assets according to current official store specifications.

Do not publish the listings.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
27. FINAL DOCUMENTATION AND EVIDENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Organise the project documentation into a release-readiness folder.

Include:

RELEASE_PROGRESS.md
FINAL_RELEASE_REPORT.md
BUGS_FIXED.md
KNOWN_ISSUES.md
DEVICE_TEST_MATRIX.md
INTERACTION_COVERAGE.md
USER_TESTING_REPORT.md
DESIGN_AUDIT.md
QURAN_ACCURACY_REPORT.md
HARAMAIN_VERIFICATION.md
PERFORMANCE_REPORT.md
ACCESSIBILITY_REPORT.md
SECURITY_REVIEW.md
PRIVACY_REVIEW.md
AUTHENTICATION_SETUP.md
CLOUD_SYNC_REPORT.md
DATA_MIGRATION_REPORT.md
IOS_RELEASE_CHECKLIST.md
ANDROID_RELEASE_CHECKLIST.md
STORE_LISTING_ENGLISH.md
STORE_LISTING_ARABIC.md
PHYSICAL_DEVICE_TESTING.md
REMAINING_OWNER_ACTIONS.md

Create organised folders for:

• Before screenshots
• After screenshots
• Device screenshots
• Arabic screenshots
• Dark mode screenshots
• Accessibility screenshots
• Test recordings
• Test reports
• Performance measurements
• Build artefacts
• Store assets
• Ten QA cycle reports

Create a simple local HTML quality-assurance dashboard where practical.

It should allow me to review:

• Overall grade
• Individual cycle grades
• Tested devices
• Passed tests
• Failed tests
• Blocked tests
• Fixed bugs
• Remaining issues
• Before-and-after comparisons
• Current preview link
• Release readiness

Keep all sensitive information out of these reports.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
28. FINAL MORNING REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

When you finish, provide a clear executive summary.

Use this structure:

AL MAU’IZA — FINAL RELEASE REPORT

1. Current release version
2. Latest verified preview link
3. Latest commit
4. Overall quality score
5. Number of quality-assurance cycles completed
6. Number of screens tested
7. Number of interactions tested
8. Number of automated tests passed
9. Number of automated tests failed
10. Device profiles tested
11. Physical devices actually tested
12. Bugs discovered
13. Bugs fixed
14. Remaining defects
15. Quranic accuracy status
16. Haramain recording status
17. Native iOS Liquid Glass status
18. Android native functionality status
19. Authentication status
20. Cloud synchronisation status
21. Performance improvements
22. Security and privacy status
23. Android release build status
24. iOS release build status
25. Store preparation status
26. Actions requiring my involvement

Include a score comparison table for every cycle.

Include a clear release recommendation for each platform:

• READY FOR INTERNAL TESTING
• READY FOR EXTERNAL BETA
• READY FOR STORE SUBMISSION
• BLOCKED

Explain every unresolved blocker precisely.

Do not describe the application as perfect if meaningful verification remains outstanding.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
29. AUTONOMOUS EXECUTION AND RESOURCES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

I am going to sleep.

Work independently for as long as the available environment and session allow.

Use the available resources intelligently.

Keep resource-intensive subagents limited to one at a time.

Use GitHub-based tests through existing authorised workflows where available.

While waiting for queued device tests, continue useful independent engineering work.

Do not waste computation simply to exhaust usage limits.

Do not stop because a single test is queued.

Do not repeatedly run identical expensive tests without a reason.

Do not waste hours planning without implementing.

Keep the progress document current.

Use small, recoverable commits for completed logical changes.

Preserve the ability to resume if interrupted.

If approaching a session or context limit, save:

• Exact current state
• Completed work
• Remaining work
• Known blockers
• Latest tested commit
• Next recommended command or task

Do not rely on memory alone.

Do not fabricate completion if interrupted.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
30. THE FINAL STANDARD
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Before considering this work complete, ask yourself:

Would an Apple designer consider the iOS experience refined?

Would an Android engineer consider the Android experience genuinely native?

Would an elderly person understand the navigation?

Would a child beginning Hifz understand what to do?

Would an Arabic-speaking user feel that the interface was designed for them?

Would someone with unreliable internet still benefit?

Would a person who spent years memorising the Quran trust this application with their progress?

Would a qualified Quran teacher trust the application’s feedback?

Would a privacy-conscious user trust our handling of their microphone?

Would someone changing phones recover their progress?

Would every button do what it promises?

Would every screen look intentional?

Would I be proud to show this application to millions of Muslims?

If any answer is no, investigate why and improve it.

This application should feel extraordinary in its simplicity.

Beautiful in its presentation.

Reliable in its operation.

Respectful in its handling of the Quran.

Accessible to everyone.

Completely free.

Built with the intention of Sadaqah Jariyah.

May Allah accept this work and make it beneficial for the Ummah.

Begin immediately.
