# Where the voice goes

Nowhere. The microphone's sound goes to a worker inside the app, is read by the model there, and is dropped. It is not stored.

Tried: while a recitation was followed with internet on, every request the browser made was listed (`scripts/offline-proof.mjs`). None
carried anything out: all were plain fetches with no body. They went to our own site and to `api.qurancdn.com` and
`verses.quran.foundation`, for the printed page. With the internet off everything went on the same.

What stays on the device: which words were marked, the pages recited and the counts. A reader can save a copy of it or clear it in Settings.

"Report a problem" opens the reader's own mail app with a message they can read and change. Nothing is sent by the app.

The engine's library has a telemetry part. The app does not load it (`src/recite/worker.ts`).
