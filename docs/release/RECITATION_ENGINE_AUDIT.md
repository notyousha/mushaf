# How listening works

- Engine: Tilawa v3 lite (`@tilawa/core` 2.5.1, code MIT, weights CC BY 4.0). A phoneme model of 24 MB. It runs in the browser's own
  WebAssembly, in a worker, one thread. No server takes part.
- With it: the reference text (checked against its published SHA-256), the runtime, and our second listener. 48 MB in all, fetched once.
  The model is checked against its SHA-256 before it is kept.
- The microphone's sound goes from an AudioWorklet straight to the worker. It is never stored and there is no code that sends it.
- Our second listener (`src/recite/judge.ts`, `ears.ts`, `locate.ts`, `vowel.ts`) reads the same model's sound probabilities again. It
  finds where in the Quran the reader is, calls missed, wrong and changed-vowel words, and overrules the engine where the engine guesses.
- It compares sounds. It does not listen for tajweed: how long a madd is held, ghunnah, ikhfa, qalqalah are neither measured nor judged.

## Changed on 24 December

Phones record at 48 kHz and the model hears 16 kHz. The library worked out its filter again for every sample. Ours works each shape out
once and gives the same samples (`tests/recite-resample.test.ts`, six rates, within 0.00001). On the owner's laptop, the same 23 seconds
of al-Ikhlas through the whole engine: 1.11 seconds of computing for each second of voice before, 0.51 after, the same 15 words heard.
Not measured on a phone.

## Known limits

- A download cut half way starts again from the beginning; there is no resume. It is 48 MB.
- One thread. Several would need headers GitHub Pages cannot send.
