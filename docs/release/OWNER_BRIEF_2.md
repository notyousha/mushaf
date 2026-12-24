# The owner's second brief, 24 December 2026, word for word

Use Arabic numbers in Cairo for Arabic version of app

---

Why is the pill at top right a square shape pls fix

---

Feature

What Claude must prove

Offline reading

Entire Quran accessible without internet

Offline listening

Downloaded recordings play without internet

Offline recognition

The phone understands your recitation locally

Offline tracking

The Mushaf follows each recited word locally

Offline mistake detection

Incorrect words are identified locally

Offline Tajweed correction

Pronunciation is evaluated locally If Claude genuinely verifies all six, I would make this the centrepiece of your entire launch campaign.

Imagine opening your promotional reel with:

Turn on Airplane Mode.

Open Al Mau’iza.

Start reciting.

Watch as it follows every word.

No Wi-Fi. No mobile data. No subscription.

Just you and the Qur’an.

That would be an incredibly compelling product demonstration because viewers could see the technology working for themselves.


document:
Make sure offline Quran reading works and also online one we need to improve a lot 
See image attached remove these lines form all eictwrs this makes it look messy 
The prompt I uploaded is not just for offline but online too pls

document:
Hey Claude,

Before we implement the interactive onboarding experience and publicly advertise offline recitation as one of Al Mau’iza’s greatest features, I want you to conduct a comprehensive offline functionality audit.

This is one of the most important differentiators of our application.

I want definitive evidence of what genuinely works offline, what requires an initial download, what depends on external servers and what needs engineering improvements.

Do not assume anything works simply because the interface appears functional.

Actually test it.

Identify problems, fix them, implement missing offline functionality wherever practical and retest everything.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
01. INVESTIGATE THE EXISTING ARCHITECTURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Deeply inspect the entire codebase.

Identify exactly how the following systems operate:

• Quran text rendering
• Mushaf page rendering
• Quran fonts
• Uthmani script
• Indo-Pak script
• Tajweed colouring
• Quran translations
• Word-by-word translations
• Quran search
• Surah navigation
• Juz navigation
• Speech recognition
• Recitation tracking
• Mistake detection
• Tajweed detection
• Hifz evaluation
• Memorisation Mode
• Hifz examinations
• Hifz progress
• Audio playback
• Audio downloads
• Bookmarks
• Reading history
• User preferences
• Account synchronisation

Search for dependencies on:

• External APIs
• Remote databases
• Cloud speech recognition
• Browser speech recognition
• WebSocket connections
• CDN-hosted assets
• Remote Quran fonts
• Remote Quran datasets
• External JavaScript libraries
• Remote AI inference
• Server-side processing
• Previously cached responses
• Authentication refresh requests
• Cloud storage

Create an offline dependency map.

For every feature, establish whether it is:

A. Fully offline immediately after installation.
B. Fully offline after a one-time download.
C. Partially offline.
D. Dependent on an internet connection.
E. Currently unverified.

Do not confuse cached content with guaranteed offline functionality.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
02. VERIFY COMPLETE OFFLINE QURAN READING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The complete Quran should be accessible offline.

A person should be able to download Al Mau’iza, travel somewhere without internet and continue reading the Quran.

Verify that all essential Quranic resources are stored locally or bundled appropriately with the application.

Check:

• All 114 Surahs
• All 30 Juz
• Every ayah
• Every supported Mushaf page
• All required Quran fonts
• Surah headings
• Ayah markers
• Page numbers
• Juz markers
• Sajdah markers
• Bismillah rendering
• Tashkeel
• Arabic ligatures
• Tajweed colours
• Quran navigation
• Bookmarks
• Search
• Last-read position
• Reading preferences
• Supported script styles

Test opening every page without internet.

Create an automated verification script that checks every page for:

• Missing content
• Missing fonts
• Blank pages
• Incorrect page boundaries
• Missing ayahs
• Rendering failures
• Invalid characters
• Broken glyphs
• Network-dependent resources

Compare Quranic text and identifiers against the verified canonical dataset used by our application.

Never alter Quran text to fix a rendering problem.

If any essential Quran resource currently requires internet, investigate bundling it locally using appropriately licensed assets.

The core Quran reading experience should ideally work from the first installed launch without requiring an additional download.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
03. VERIFY GENUINE OFFLINE AI RECITATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This is the most important part of the entire audit.

Determine exactly how our recitation engine works.

Answer these questions with evidence:

1. What speech-recognition engine are we using?
2. Where does the recognition model run?
3. Is microphone audio processed on the device?
4. Does any audio leave the device?
5. Is transcription performed locally or remotely?
6. Does word tracking require an internet connection?
7. Does mistake detection require an internet connection?
8. Does Tajweed evaluation require an internet connection?
9. Does Hifz evaluation require an internet connection?
10. Does the recognition engine require an initial model download?
11. Where is that model stored?
12. Can the model survive application restarts?
13. Can it survive a device restart?
14. Does it work in a completely fresh offline session?
15. Is it dependent on an operating-system speech service that may silently use the cloud?
16. Does it work consistently on Android and iOS?

Do not assume that browser speech recognition is offline.

Do not assume an operating-system recognition service is offline without verifying the actual execution path.

Do not confuse local Quran text matching with local speech recognition.

For example, if speech is transcribed in the cloud but compared against Quran text locally, the complete recitation system is still internet-dependent.

Trace the entire pipeline:

Microphone
→ Audio capture
→ Audio preprocessing
→ Speech recognition
→ Quranic alignment
→ Word identification
→ Mistake detection
→ Tajweed evaluation
→ User feedback
→ Progress storage

Document where each individual stage runs.

Verify whether the complete pipeline functions without external connectivity.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
04. REAL AIRPLANE MODE TEST
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Conduct genuine network-isolation testing.

Use appropriate browser, simulator, emulator and physical-device testing capabilities.

Do not rely solely on navigator.onLine or an offline indicator.

Block actual external network access in the controlled test environment.

Monitor application network activity.

Perform the following scenarios.

TEST A — FIRST LAUNCH OFFLINE

• Install a clean version using an isolated test environment.
• Disable actual internet connectivity before first launch.
• Open the application.
• Attempt to open the Mushaf.
• Navigate between Surahs.
• Attempt recitation.
• Attempt Hifz.
• Record exactly what works.

TEST B — AFTER ONE-TIME SETUP

• Open a clean installation online.
• Complete any required model or resource downloads.
• Confirm successful installation.
• Close the application completely.
• Disable internet connectivity.
• Reopen the application.
• Start a new recitation session.
• Verify all available offline functionality.

TEST C — MID-RECITATION DISCONNECTION

• Begin reciting while online.
• Disconnect the internet during recitation.
• Continue reciting.
• Observe whether recognition continues.
• Check for frozen highlighting or recognition delays.
• Confirm whether feedback remains accurate.

TEST D — COMPLETELY NEW SURAH

• Disable internet connectivity.
• Open a Surah that has never been visited in this installation.
• Begin reciting it.
• Verify that recognition actually works.

This prevents cached Surah data from producing a misleading success.

TEST E — AFTER DEVICE RESTART

• Complete the initial setup.
• Disable network access.
• Restart the test device where supported.
• Reopen the application.
• Test reading, recitation and Hifz.

TEST F — EXPIRED SESSION

• Simulate an expired authentication session.
• Remain offline.
• Open the application.
• Confirm that the user can still read and use locally available features.

A cloud-account authentication failure must never unnecessarily prevent access to the Quran.

TEST G — PHYSICAL AIRPLANE MODE

If physical hardware is available, test with Airplane Mode enabled and Wi-Fi, mobile data and other network connections disabled.

Verify that microphone access and recitation still function.

If physical hardware is unavailable, explicitly mark this test as pending.

Never report a simulated airplane-mode test as physical-device proof.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
05. OFFLINE RECITATION ACCURACY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Use authorised Quran recitation recordings and labelled test fixtures.

Do not generate synthetic Quran recitation.

Test at minimum:

• Surah Al-Fatihah
• Surah Al-Ikhlas
• Surah Al-Falaq
• Surah An-Nas
• Surah Al-Kawthar
• Surah Al-Mulk
• Surah Yaseen
• Surah Ar-Rahman
• Surah Al-Baqarah
• Surah An-Noor

Then expand testing across the Quran.

Test:

• Correct recitation
• Slow recitation
• Fast recitation
• Pauses
• Repeating words
• Repeating an ayah
• Restarting an ayah
• Similar verses
• Self-correction
• Background noise
• Different microphone qualities
• Different reciters
• Unclear pronunciation
• Ambiguous recognition
• Repeated Quranic phrases

Investigate the previous An-Noor verse alignment issue specifically.

Measure:

• Correct word alignment
• Incorrect word alignment
• False mistakes
• Missed mistakes
• Incorrect Surah detection
• Incorrect ayah detection
• Recognition latency
• Recovery after pauses
• Recovery after repeated words
• Recognition confidence

Compare the online and offline results using the same authorised audio fixtures.

Verify that the offline implementation is genuinely processing the recording.

Temporarily use unrelated speech, silence and mismatched recordings in controlled negative tests.

Make sure the application does not simply advance words automatically using timing or expected text.

The application must never pretend to recognise speech.

When uncertain, provide respectful neutral feedback rather than incorrectly accusing the user of a Quranic mistake.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
06. VERIFY TAJWEED SEPARATELY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Determine whether the application genuinely evaluates Tajweed pronunciation or simply displays coloured Tajweed rules.

These are separate capabilities.

Investigate whether the existing engine can detect:

• Ghunnah
• Ikhfa
• Idgham
• Iqlab
• Izhar
• Qalqalah
• Madd
• Shaddah
• Appropriate pronunciation distinctions

For each capability, establish:

• Whether it is implemented
• Whether it works offline
• Whether it has meaningful validation
• Whether it requires a dedicated acoustic model
• Whether qualified human evaluation is still needed

Do not infer correct Tajweed pronunciation from a correct transcript alone.

Do not advertise automatic Tajweed correction unless genuine pronunciation evaluation has been implemented and sufficiently validated.

Preserve uncertainty where appropriate.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
07. IMPLEMENT TRUE OFFLINE RECITATION IF MISSING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

If the current application depends on cloud speech recognition, investigate and implement a suitable on-device architecture where feasible.

Evaluate current, appropriately licensed technologies such as:

• Core ML
• ONNX Runtime Mobile
• TensorFlow Lite or LiteRT
• Native on-device speech recognition
• WebAssembly
• WebGPU where appropriate
• Quantised speech-recognition models
• Arabic acoustic models
• Quran-specific recognition models
• Local forced alignment
• Quran-constrained decoding

Consult the latest official documentation and actual model licences.

Evaluate models based on:

• Quranic recognition accuracy
• Arabic speech recognition
• Device compatibility
• Model size
• Startup latency
• Memory requirements
• Battery consumption
• Thermal behaviour
• Continuous processing performance
• Commercial and redistribution permissions
• Privacy
• Offline reliability

Do not automatically choose a general-purpose model simply because it is popular.

Benchmark suitable models using authorised Quranic audio.

Prefer an efficient architecture that works on ordinary mobile devices.

If different devices require different model sizes, investigate an automatic compatibility system.

Potential architecture:

• Lightweight offline model for older devices
• Higher-accuracy offline model for capable devices
• Locally stored Quran data
• Context-aware verse alignment
• Local word matching
• Confidence-aware mistake detection
• Local progress storage

Do not introduce a cloud dependency disguised as offline recognition.

Do not implement fake accuracy or artificial word progression.

If genuine offline recognition cannot be completed with the available models or resources, explain precisely what is missing and deliver the strongest working implementation possible.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
08. OFFLINE MODEL DOWNLOAD EXPERIENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

If offline recitation requires a model download, make the experience exceptionally simple.

Investigate whether a suitable recognition model can reasonably be bundled with the app.

If a separate model download is necessary, create a polished native setup experience.

Suggested interface:

Prepare offline recitation

Download the recitation engine once and practise your Qur’an wherever you are.

Download size: [actual measured size]

• Works without internet after setup
• Available whenever you need it
• Audio stays on your device, if verified

[Download]

[Do this later]

Include:

• Accurate download size
• Real progress indicator
• Percentage
• Pause and resume
• Retry
• Insufficient storage handling
• Interrupted download recovery
• Integrity verification
• Background download support where available
• Download completion confirmation
• Offline readiness status

Never show fake progress.

Never display “Ready for offline recitation” until the engine has successfully loaded and passed a local readiness check.

Add an appropriate settings section:

Offline resources

✓ Quran text
✓ Mushaf fonts
✓ Recitation engine
✓ Available translations
✓ Downloaded recordings

Display the actual status of each component.

A user should always know what is available offline.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
09. VERIFY OFFLINE HIFZ FUNCTIONALITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Test every memorisation feature without internet.

Including:

• Start Hifz journey
• Select Surah
• Select ayah range
• Memorisation Mode
• Hide Quran text
• Reveal Quran text
• Hifz Map
• Hifz Exam
• Revision
• Recitation tracking
• Mistake history
• Session completion
• Progress storage
• Resume previous session

Verify that a person can complete a memorisation session entirely offline.

Close the application before reconnecting.

Reopen it offline.

Confirm that progress is preserved.

Reconnect to the internet.

Confirm that pending progress synchronises safely without duplication or loss.

Cloud synchronisation should enhance the application without becoming a requirement for local memorisation.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
10. VERIFY OFFLINE AUDIO PLAYBACK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Test downloaded audio independently from AI recitation.

Verify:

• Downloaded Makkah recordings
• Downloaded Madinah recordings
• Downloaded Studio recordings
• Downloaded Surahs
• Downloaded Taraweeh recordings
• Playback queues
• Repeat
• Seeking
• Background playback
• Lock-screen controls
• Headphones
• Bluetooth
• App restart
• Device restart
• Offline artwork
• Offline recording metadata

Confirm that playback uses the local file.

Do not mistake a previously buffered internet recording for a permanently downloaded recording.

Verify that removing a download updates its offline status correctly.

When an unavailable recording is selected offline, display a clear and helpful explanation.

Provide an easy way to view downloaded recordings.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
11. OFFLINE PERFORMANCE AND PRIVACY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Test the offline experience on representative low-end, mid-range and high-end devices.

Measure:

• Recognition model loading time
• First-word recognition latency
• Continuous recognition latency
• Memory consumption
• CPU utilisation
• Battery consumption where measurable
• Thermal behaviour
• Long-session stability
• Application size
• Model storage size

Run extended recitation sessions.

Test continuous reading and recitation for approximately:

• 5 minutes
• 15 minutes
• 30 minutes
• 60 minutes where practical

Look for:

• Increasing recognition delays
• Memory leaks
• Excessive battery consumption
• Overheating
• Frozen highlighting
• Application crashes
• Audio capture failure
• Recognition engine termination

Perform an application-level privacy audit.

Establish whether microphone audio, transcripts or recitation history are transmitted to external services.

Verify the behaviour both online and offline.

Document exactly what leaves the device.

Do not claim that audio always stays on the device unless the implementation and evidence support that statement.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
12. INTERACTIVE FIRST-LAUNCH EXPERIENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

After verifying the offline engine, integrate the findings into our new onboarding experience.

I want the first recitation to feel extraordinary.

The user selects:

• English or Arabic
• Preferred Mushaf style
• Optional Tajweed colouring
• Their interests

Then introduce Surah Al-Ikhlas.

Use genuine native Apple Liquid Glass on supported iOS versions and a premium native Android equivalent.

Display the verified Quranic text beautifully.

Introduce one ayah at a time.

Use a refined microphone control.

Allow the user to recite naturally.

Highlight genuinely recognised words.

Smoothly transition between ayahs.

Provide subtle, respectful animations.

Include:

• Skip for now
• Demonstration mode
• Microphone permission explanation
• Model readiness check
• Download option if necessary

If genuine offline recitation has been conclusively verified and the recognition model is ready, introduce the following optional challenge:

"Try turning on Airplane Mode."

"We'll still follow your recitation."

Allow the user to enable Airplane Mode themselves.

Do not interfere with device connectivity settings.

After successful offline recitation, display:

مَا شَاءَ اللَّهُ

"Your first recitation is complete."

If verified, follow with:

"Processed entirely on your device."

"No internet required."

"Completely free."

Never display these claims if the engine is unavailable, running remotely or falling back to a demonstration.

The onboarding experience must reflect the genuine technical capabilities of the application.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
13. TEN OFFLINE VERIFICATION CYCLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Perform at least ten meaningful offline verification cycles.

Cycle 1 — Fresh installation and Quran reading.
Cycle 2 — Complete network isolation.
Cycle 3 — Every Surah and Mushaf page.
Cycle 4 — Recitation recognition.
Cycle 5 — Mistake detection and similar verses.
Cycle 6 — Hifz and local progress.
Cycle 7 — Downloads and offline playback.
Cycle 8 — Restarts and interrupted sessions.
Cycle 9 — Low-end devices and extended performance.
Cycle 10 — Final independent offline release audit.

During every cycle:

• Test the actual implementation.
• Record evidence.
• Identify failures.
• Fix justified issues.
• Retest.
• Record unresolved limitations.
• Obtain independent feedback where available.

Do not manufacture test results.

Repeat failed tests after fixes.

If a particular physical-device test cannot be performed, mark it as pending.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
14. VERIFY OUR MARKETING CLAIMS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

After the audit, evaluate each of these statements separately:

1. Read the entire Quran offline.
2. Recite the Quran offline.
3. Receive offline word-by-word tracking.
4. Receive offline mistake detection.
5. Receive offline Tajweed correction.
6. Memorise the Quran offline.
7. Complete Hifz examinations offline.
8. Listen to downloaded Haramain recordings offline.
9. No internet required after installation.
10. No internet required after initial setup.
11. Your recitation is processed on your device.
12. Your voice never leaves your device.
13. No account required.
14. Completely free.

For each statement, provide:

• VERIFIED
• VERIFIED WITH CONDITIONS
• NOT VERIFIED
• INCORRECT

Provide supporting evidence.

Suggest accurate marketing wording for every verified feature.

Independently investigate whether any other publicly available Quran application offers comparable offline recitation and mistake-detection capabilities.

Use current credible sources, official product documentation and available comparable product information.

Do not claim that we are the world's first simply because no competitor was immediately found.

The originality claim must remain separate from the technical verification.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
15. FINAL OFFLINE VERIFICATION REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Create:

OFFLINE_VERIFICATION_REPORT.md
OFFLINE_DEPENDENCY_MAP.md
RECITATION_ENGINE_AUDIT.md
OFFLINE_ACCURACY_RESULTS.md
OFFLINE_DEVICE_MATRIX.md
OFFLINE_PRIVACY_REPORT.md
OFFLINE_MARKETING_CLAIMS.md

Include reproducible test scripts and evidence.

Provide a final dashboard with the following table.

FEATURE                    IOS     ANDROID     WEB

Complete Quran reading
Mushaf fonts
Uthmani script
Indo-Pak script
Tajweed colours
Translations
Word-by-word meanings
Search
Bookmarks
Recitation recognition
Word tracking
Mistake detection
Tajweed evaluation
Hifz practice
Hifz examinations
Hifz progress
Downloaded recordings
Background playback
Local progress storage

Use the following statuses:

✓ Fully offline
◐ Offline after initial download
△ Partially offline
✗ Internet required
? Unverified

Then give me a direct answer to these questions:

Can someone download Al Mau’iza, turn on Airplane Mode and read the entire Quran?

Can someone begin reciting a completely new Surah without internet?

Can the application genuinely listen, recognise words and identify mistakes entirely offline?

Does microphone audio ever leave the phone?

Does the offline experience work on both iPhone and Android?

What must be downloaded first?

How much storage does it require?

What are the current accuracy limitations?

What can we honestly advertise?

What remains before release?

Do not simply tell me everything works.

Prove it.

If it does not work, fix it wherever possible.

This functionality could become the defining feature of Al Mau’iza.

Treat it with the highest engineering and religious standards.

Begin immediately and continue independently.



---

ADDITIONAL PRIORITY — EXTREME PERFORMANCE OPTIMISATION

I want Al Mau’iza to feel as fast and responsive as a native Apple application.

Performance is a release requirement.

Optimise the entire application, including:

• Initial application launch
• Home screen loading
• Switching between tabs
• Opening the Mushaf
• Turning Quran pages
• Loading Quran fonts
• Opening Surahs
• Searching the Quran
• Switching Ramadan years
• Loading Imam profiles
• Starting audio playback
• Seeking within recordings
• Starting microphone recognition
• Offline AI model loading
• Word-by-word recitation tracking
• Hifz exercises
• Liquid Glass animations
• Language switching
• Light and dark mode transitions
• Download management
• Cloud synchronisation

TARGET PERFORMANCE where realistically achievable:

• Cold launch — under 2 seconds
• Warm launch — under 500 ms
• Visible tap feedback — under 100 ms
• Tab switching — under 150 ms
• Cached Mushaf page opening — under 150 ms
• Local Quran search — under 200 ms
• Downloaded audio playback — under 300 ms
• Smooth 60 FPS animations
• Support 120 Hz on compatible devices
• No noticeable freezing or stuttering
• No unnecessary loading screens

Investigate and implement where beneficial:

• Intelligent preloading
• Adjacent Quran page prefetching
• Local database indexing
• Lazy loading
• Efficient caching
• Background processing
• Image compression
• Optimised font loading
• GPU-accelerated animations
• Reduced unnecessary re-rendering
• Memory management
• Audio prebuffering
• Efficient AI model optimisation
• Removal of duplicate network requests
• Native platform optimisations
• Battery and thermal efficiency

Do not sacrifice visual quality, Quranic accuracy, recitation accuracy or accessibility simply to improve speed.

Measure actual performance before and after every significant optimisation.

Test on low-end, mid-range and flagship devices.

Report median and 95th-percentile timings where measurable.

Run performance tests repeatedly using release builds.

Identify the ten slowest operations in the application and systematically improve them.

Provide a final performance report showing:

Feature | Before | After | Improvement % | Target | Result

Do not simply report that the application feels faster. Prove it through actual measurements.

The final experience should feel instantaneous, fluid, lightweight and exceptionally responsive, even with Liquid Glass enabled.

---

Also allow them to report errors or bugs through settings page so I can see issues


document:
Claude, I want you to significantly improve the intelligence and accuracy of our Quran recitation model.

This is one of the most important features of Al Mau’iza.

The model must genuinely listen to what the user recites, identify actual mistakes and distinguish between correct and incorrect pronunciation.

Simply following the expected Quranic text is insufficient.

I want an intelligent Quran recitation system that understands:

• Words
• Letters
• Pronunciation
• Tashkeel
• Tajweed
• Vowel duration
• Missing words
• Additional words
• Incorrect words
• Similar verses
• Pauses
• Repetitions
• Self-corrections

Maintain offline functionality wherever technically possible.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
01. AUDIT THE EXISTING MODEL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

First, deeply investigate our existing recitation architecture.

Determine:

• Which recognition model is being used
• How words are recognised
• How audio is processed
• How Quranic text is aligned
• How mistakes are identified
• Whether tashkeel is actually evaluated
• Whether Tajweed is actually evaluated
• Whether the model recognises individual phonemes
• Whether expected Quran text biases recognition
• Whether the system incorrectly accepts mistakes
• Whether correct recitation is incorrectly flagged
• Whether processing happens locally or remotely

Identify every weakness.

Research current Quran-specific speech recognition, Arabic phoneme recognition, pronunciation assessment and forced-alignment approaches.

Review appropriately licensed research papers, datasets, models and implementations.

Benchmark suitable alternatives against the existing model before replacing anything.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
02. GENUINE WORD MISTAKE DETECTION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The system should detect:

• Missing words
• Added words
• Substituted words
• Incorrect word order
• Skipped ayahs
• Incorrect ayah transitions
• Missing letters
• Additional letters
• Incorrectly pronounced letters
• Partial words
• Accidental transitions into similar verses

The system must not blindly assume that the user is reciting the expected words.

For example:

Expected:
الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ

If the user substitutes, omits or changes a word, the system must evaluate the actual audio and identify the discrepancy.

Use controlled, labelled pronunciation test fixtures to verify this behaviour.

Ensure the recognition engine can distinguish between what was expected and what was genuinely spoken.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
03. TASHKEEL AND HARAKAT DETECTION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

I want genuine acoustic detection of incorrect vowel pronunciation.

Investigate and implement detection of:

• Fathah — َ
• Kasrah — ِ
• Dammah — ُ
• Sukoon — ْ
• Shaddah — ّ
• Fathatayn — ً
• Kasratayn — ٍ
• Dammatayn — ٌ
• Madd
• Missing short vowels
• Incorrect short vowels
• Missing gemination
• Incorrect vowel length

Example pronunciation distinctions:

رَبِّ versus رَبَّ

أَنْعَمْتَ versus أَنْعَمْتُ

الْحَمْدُ versus الْحَمْدَ

إِيَّاكَ versus إِيَاكَ

These are controlled pronunciation comparisons for model evaluation.

The system should recognise meaningful differences even when the underlying unvowelled Arabic letters are identical.

Do not strip tashkeel from the entire recognition pipeline and then pretend to evaluate it.

Maintain separate representations for:

1. Original verified Quranic text.
2. Normalised text used for word alignment.
3. Expected context-sensitive phonetic pronunciation.
4. Actual acoustic and phonetic evidence.

Compare pronunciation at the appropriate level.

Account for valid stopping and continuation rules.

Do not flag an acceptable stopping pronunciation merely because the written final vowel differs.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
04. TAJWEED DETECTION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Investigate genuine pronunciation evaluation for the following Tajweed rules.

NOON SAKINAH AND TANWEEN

• Izhar Halqi
• Idgham with Ghunnah
• Idgham without Ghunnah
• Iqlab
• Ikhfa Haqiqi

MEEM SAKINAH

• Ikhfa Shafawi
• Idgham Shafawi
• Izhar Shafawi

GHUNNAH

• Noon Mushaddadah
• Meem Mushaddadah
• Appropriate nasalisation
• Context-sensitive nasal duration

QALQALAH

• ق
• ط
• ب
• ج
• د

Evaluate whether the appropriate articulation is present without introducing an additional vowel.

MADD

• Madd Tabee'i
• Madd Muttasil
• Madd Munfasil
• Madd Lazim
• Madd Arid Lis-Sukoon
• Madd Badal
• Madd Leen

Evaluate vowel duration relative to the user's recitation tempo and the permitted rules of the supported recitation tradition.

Do not apply identical millisecond thresholds to every reciter.

TAFKHEEM AND TARQEEQ

• Heavy and light letters
• Rules of ر
• Rules of the Lam in the name of Allah
• Context-dependent pronunciation

ADDITIONAL RULES

• Hamzatul Wasl
• Hamzatul Qat'
• Lam Shamsiyyah
• Lam Qamariyyah
• Waqf and continuation
• Appropriate articulation of doubled letters

For every rule, separately establish:

• Can the current model detect it?
• What acoustic evidence is required?
• Is additional training necessary?
• Can it operate offline?
• How reliable is the detection?
• Has it been evaluated against expert-labelled examples?

Do not confuse identifying a Tajweed rule in written Quranic text with detecting whether a person pronounced that rule correctly.

Only enable corrective feedback for sufficiently validated capabilities.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
05. MAKHARIJ AND LETTER PRONUNCIATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Investigate acoustic differentiation of commonly confused Arabic letters.

Especially:

• ح / ه
• ع / أ
• ق / ك
• ص / س
• ض / د
• ط / ت
• ظ / ذ
• ث / س
• ذ / ز
• خ / غ
• ح / خ
• ع / غ
• س / ش
• ج / ز

Evaluate pronunciation using acoustic evidence.

Investigate:

• Phoneme-level alignment
• Phoneme posterior probabilities
• Pronunciation scoring
• Acoustic duration modelling
• Context-dependent phoneme analysis
• Confusable phoneme classification
• Goodness of pronunciation techniques

Do not claim to identify an exact physical tongue position from ordinary microphone audio.

Distinguish genuine pronunciation errors from natural differences in voice, accent, microphone quality and recitation speed.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
06. ELIMINATE FALSE MISTAKES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

A correct recitation being marked incorrect is a serious trust problem.

The model must handle:

• Slow recitation
• Fast recitation
• Natural pauses
• Breathing
• Repeating a word
• Repeating an ayah
• Restarting an ayah
• Self-correction
• Hesitation
• Different vocal pitches
• Children and adults
• Different Arabic accents
• Non-native Arabic speakers
• Background noise
• Bluetooth microphones
• Low-quality microphones
• Valid stopping positions
• Valid pronunciation variations

Implement calibrated confidence thresholds.

Use three internal decision states:

1. Confirmed correct.
2. Confirmed mistake.
3. Insufficient evidence.

Insufficient evidence must never automatically become a mistake.

Allow a short opportunity for the user to finish a word or correct themselves before displaying definitive feedback.

Do not punish breathing, repetition or natural hesitation.

When the microphone cannot hear clearly, politely request another attempt.

Prioritise trustworthiness over displaying large numbers of detected mistakes.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
07. SIMILAR VERSES AND CONTEXT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Improve the handling of Mutashabihat.

Investigate the previous Surah An-Noor alignment problem.

Create a comprehensive index of repeated and similar Quranic passages.

Test:

• Identical phrases in different Surahs
• Identical ayahs
• Similar beginnings
• Similar endings
• One-word differences
• Repeated passages
• Repeated ayahs in Surah Ar-Rahman
• Similar passages in Surah Al-Baqarah
• Similar passages across multiple Juz

Use preceding and following context appropriately.

Avoid jumping to another Surah simply because the user recited a commonly repeated phrase.

Maintain multiple possible alignment candidates when appropriate.

Resolve ambiguity using additional spoken words.

When uncertainty remains, stay at the appropriate position or ask the user to clarify.

Never silently move the user to an unrelated passage.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
08. INTELLIGENT VISUAL FEEDBACK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Implement a beautiful, restrained correction system.

Use the original Quranic text without altering its spelling or geometry.

GREEN OR NORMAL CONFIRMED TEXT
Correctly recited words.

RED
Confirmed word or meaningful pronunciation mistakes.

AMBER / GOLD
Validated Tajweed improvements.

SOFT BLUE
Current position.

NEUTRAL
Uncertain recognition or insufficient audio.

Do not colour everything unnecessarily.

Consider subtle underlines, temporary highlights and gentle indicators.

Allow users to tap a highlighted word to understand the issue.

Example feedback:

"Check the final vowel."

"This word may have been skipped."

"Try holding the vowel slightly longer."

"Listen to the pronunciation again."

Where properly validated, highlight the exact relevant letter or harakah while preserving correct Arabic shaping.

Provide:

• Listen to correct recitation
• Try again
• Continue
• Review later
• Report incorrect feedback

Use appropriately authorised recordings for pronunciation examples.

Never generate artificial Quran recitation.

Never interrupt the user aggressively.

Maintain Apple-native Liquid Glass controls on supported iOS versions and native Android equivalents.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
09. PERSONALISED MISTAKE REVIEW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Create an intelligent mistake-review experience.

After a recitation session, display:

• Ayahs recited
• Words recited
• Confirmed word mistakes
• Confirmed tashkeel mistakes
• Validated Tajweed improvements
• Self-corrections
• Words requiring revision
• Areas of uncertainty
• Session duration

Allow users to:

• Review mistakes
• Practise individual words
• Practise selected ayahs
• Listen to correct pronunciation
• Repeat difficult passages
• Start a revision session
• Mark an issue as resolved
• Report a false detection

Investigate personalised revision based on recurring confirmed mistakes.

For example, if someone repeatedly struggles with particular ayahs, suggest practising those ayahs again.

Do not store raw microphone recordings without appropriate user consent.

Do not provide spiritually judgmental scores.

Keep the experience encouraging and respectful.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
10. MODEL TRAINING AND IMPROVEMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

If the existing model cannot reliably identify these mistakes, investigate genuine model improvements.

Evaluate:

• Quran-specific acoustic models
• Arabic phoneme recognition
• Quranic phonetic transcription
• Multi-task learning
• CTC-based alignment
• Forced alignment
• Pronunciation assessment
• Vowel and consonant duration modelling
• Tajweed-specific classifiers
• Confidence calibration
• Quantisation
• On-device inference optimisation

Use properly licensed and consented datasets.

Prioritise expert-labelled examples containing both correct pronunciation and genuine mistakes.

Training only on professional correct recitations may be insufficient for reliable mistake detection.

Separate training, validation and test speakers.

Prevent data leakage between evaluation datasets.

Never train on private user microphone recordings without informed consent.

Do not claim a model has been trained or improved without actual training and evaluation evidence.

If training is limited by available hardware, prepare the reproducible training and evaluation pipeline and document the remaining requirements.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
11. PRESERVE SPEED AND OFFLINE CAPABILITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

All recognition improvements should be designed with mobile performance in mind.

Optimise:

• Microphone startup
• First-word recognition
• Continuous word tracking
• Recognition latency
• Model loading
• Memory usage
• CPU usage
• Battery consumption
• Thermal behaviour
• Model storage size
• Offline reliability

Aim for natural real-time tracking.

Use incremental processing where appropriate.

Avoid waiting until the entire ayah is completed before providing useful feedback when earlier recognition is sufficiently reliable.

Balance responsiveness with accuracy.

Do not permanently label an incomplete word as incorrect.

Benchmark before and after every significant model change.

Do not silently replace offline recognition with cloud processing.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
12. TEN ACCURACY IMPROVEMENT CYCLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Run at least ten genuine evaluation and improvement cycles.

Cycle 1 — Existing model baseline.
Cycle 2 — Incorrect and substituted words.
Cycle 3 — Missing and additional words.
Cycle 4 — Tashkeel and short vowels.
Cycle 5 — Shaddah and pronunciation duration.
Cycle 6 — Tajweed rules.
Cycle 7 — Similar verses and incorrect alignment.
Cycle 8 — Different voices, accents and speeds.
Cycle 9 — Offline performance and background noise.
Cycle 10 — Independent final held-out evaluation.

Use appropriately labelled evaluation data.

Measure separately:

• Word error rate
• Mistake detection precision
• Mistake detection recall
• False-positive rate
• False-negative rate
• Tashkeel detection performance
• Per-rule Tajweed precision and recall
• Phoneme confusion rates
• Ayah alignment accuracy
• Incorrect Surah jumps
• Recognition latency
• Offline performance
• Memory consumption

Report the number of evaluated examples and confidence intervals where possible.

Set ambitious engineering targets, including:

• At least 99% precision for confirmed word mistakes
• At least 98% recall for clearly spoken word mistakes
• Minimal false corrections
• Zero known incorrect Surah jumps in the regression suite
• Responsive real-time highlighting
• Reliable recovery after self-correction

These are targets, not assumed results.

Do not manipulate datasets, thresholds or reporting to reach artificial scores.

Never claim universal accuracy based on a small sample.

If a feature is insufficiently reliable, mark it experimental or keep it disabled until validated.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
13. FINAL RECITATION MODEL REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Create:

RECITATION_MODEL_AUDIT.md
TAJWEED_ACCURACY_REPORT.md
TASHKEEL_ACCURACY_REPORT.md
PHONEME_EVALUATION.md
SIMILAR_VERSE_REGRESSION.md
OFFLINE_MODEL_BENCHMARK.md
MODEL_IMPROVEMENT_HISTORY.md
REMAINING_TRAINING_REQUIREMENTS.md

Provide a final comparison table:

Feature | Previous accuracy | New accuracy | Offline | Verified

Include:

• Word tracking
• Missing words
• Additional words
• Substituted words
• Letter pronunciation
• Fathah
• Kasrah
• Dammah
• Sukoon
• Shaddah
• Tanween
• Madd
• Ghunnah
• Ikhfa
• Idgham
• Iqlab
• Izhar
• Qalqalah
• Tafkheem
• Tarqeeq
• Similar ayah recognition
• Self-correction
• Noise handling

Clearly distinguish:

✓ Implemented and validated
◐ Implemented but requires additional validation
△ Experimental
✗ Not implemented
? Insufficient evidence

Finally, tell me honestly:

1. Which genuine mistakes can our model currently detect?
2. Which mistakes does it still miss?
3. Can it genuinely detect incorrect tashkeel?
4. Can it genuinely hear Tajweed pronunciation?
5. Does it work completely offline?
6. How frequently does it incorrectly flag correct recitation?
7. What improvements did you actually implement?
8. What requires expert-labelled audio or further training?
9. What can we safely advertise?
10. Is this ready for public release?

Remember that Al Mau’iza is a Quran application.

Incorrectly teaching someone how to recite the Quran is a serious issue.

The model should assist users in their learning while recognising the importance of qualified Quran teachers.

Be ambitious with engineering and conservative with unverified corrections.

Begin immediately.



---

Give first time users a pop up that memorize is beta
