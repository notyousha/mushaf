/** The reader's own voice round a slip, 16 kHz. In memory only, for as long as the slip is shown. */
export type Clip = Int16Array<ArrayBuffer>

/** What the recitation worker tells the page. Our own shape, so the UI never depends on the engine's types. */
export type ReciteEvent =
  | { type: 'progress'; stage: 'model' | 'reference' | 'warmup'; loaded: number; total: number; fromCache: boolean }
  | { type: 'ready'; loadMs: number; backend: string }
  | { type: 'position'; key: string | null; expectedKey: string | null; state: 'acquiring' | 'locked' | 'ambiguous' | 'lost'; confidence: number; timeMs: number; withdrawn: string[] }
  | { type: 'mistake'; id: string; status: 'due' | 'confirmed' | 'resolved' | 'uncertain'; kind: 'wrong' | 'omitted' | 'added' | 'skipped' | 'harakat'; key: string; confidence: number; timeMs: number; expected?: string; observed?: string; clip?: Clip; /** Seconds of the run it was said in: the worker's own, for cutting the clip. */ span?: [number, number] }
  /** A word the second listener (judge.ts) found in the audio. */
  | { type: 'heard'; key: string }
  /** A word each time it is said, and how many words its ayah has. */
  | { type: 'said'; key: string; of: number }
  /** The reader is reciting somewhere else in the Quran: the passage from there is followed now. */
  | { type: 'moved'; surah: number; key: string; toAyah?: number }
  | { type: 'level'; db: number; air?: number }
  | { type: 'stats'; audioMs: number; computeMs: number }
  | { type: 'ended' }
  | { type: 'error'; stage: 'load' | 'inference' | 'microphone'; message: string }

export type ReciteCommand =
  | { type: 'load'; base: string; cache: string }
  | { type: 'start'; surah: number; fromAyah: number; toAyah: number; port: MessagePort }
  | { type: 'stop' }
  /** Follow another surah without closing the microphone: the next surah on the page, or one the reader tapped. */
  | { type: 'retarget'; surah: number; fromAyah: number; toAyah: number }
  /** While the app itself is speaking the listener hears silence, or it would credit the reader with the reciter's words. */
  | { type: 'hush'; on: boolean }
