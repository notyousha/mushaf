import { getAudio } from '../db/audio'
import { savePosition } from '../db/prefs'
import { directUrl, learnNode } from './directHost'
import { exactClock, seekTable } from './exact'
import {
  clearPosition,
  noteFact,
  registerMediaHandlers,
  setPlaybackState,
  setPosition,
  setSeeking,
  type MediaHandlers,
} from './mediaSession'

export type PlaybackMode = 'offline' | 'streaming'

/** Sentinel for "a newer load took over"; never shown to a reader. */
/** Said when a stream has run dry and is still being asked for. */
export const STARVED = 'waiting for the network'
const SUPERSEDED = '__superseded__'

export type LoadResult =
  | { ok: true; mode: PlaybackMode }
  /**
   * `superseded` marks the one failure that is not a fault: a newer `load`
   * took the element over while this one was still resolving. The caller must
   * not show it, because the thing it would report has already been replaced
   * by what the listener actually asked for.
   */
  | {
      ok: false
      reason: string
      superseded?: boolean
      /**
       * What went wrong, for the interface to say in the reader's language.
       * `reason` stays the English detail for logs and the fallback.
       */
      code?: 'offline' | 'unrecorded' | 'failed'
    }

/**
 * Streaming-first playback.
 *
 * A saved surah plays from its IndexedDB copy. Anything else streams straight
 * from the catalog URL — archive.org honours range requests, so the browser
 * seeks without pulling the whole file.
 *
 * Two hard-won details:
 *  - No `crossOrigin`. It is unnecessary here (no canvas or Web Audio access)
 *    and makes playback fail silently across archive.org's redirect chain.
 *  - Every entry carries a fallback URL. Archive.org serves from numbered
 *    nodes that rotate and occasionally return 500, so a failed load retries
 *    on the alternate host before giving up.
 */
export class PlayerEngine {
  readonly el: HTMLAudioElement
  private readonly clock: ReturnType<typeof exactClock>
  private objectUrl: string | null = null
  private currentSurah: number | null = null
  private currentReciter: string | null = null
  private lastSaved = 0
  /** When the playhead last moved, for telling a call's silent hold from real playback. */
  private lastMove = 0
  private lastT = -1
  mode: PlaybackMode = 'streaming'
  onError: ((message: string) => void) | null = null
  /** The surah started by `startPrepared` could not be opened: the caller loads it the long way, with its fallback. */
  onFollowFailed: (() => void) | null = null
  private following = false
  /** The longest this file has said it is, and where it was last picked up again: see `pickUp`. */
  private whole = 0
  private pickedUp = -1
  /** Read by the media session handlers, which are registered once. */
  readonly handlers: { current: MediaHandlers | null } = { current: null }
  private rate = 1
  /**
   * The next surah's source, resolved before the current one ends.
   *
   * Following on has to be synchronous. `load` asks IndexedDB whether a
   * saved copy exists, and an await is a return to the event loop -- which on
   * a locked phone is the one moment iOS is free to suspend the page, because
   * no audio is playing any more. The surah ended, the app went to sleep
   * reaching for the next one, and playback simply stopped.
   *
   * So the work is done while sound is still coming out, and what is left at
   * the end is assigning a src and calling play with nothing awaited between.
   */
  private pending: {
    reciterId: string
    surah: number
    src: string
    /** What a seek table applies to: the saved copy, or the address. */
    source: Blob | string | null
    mode: PlaybackMode
    objectUrl: string | null
  } | null = null

  /**
   * Which `load` owns the element.
   *
   * There is one `<audio>` and `load` awaits twice before it is finished with
   * it — once on IndexedDB, then up to three times on the network, each for as
   * long as fifteen seconds. Tap a surah whose host is slow, tap a different
   * one before it gives up, and the first call wakes to find the element
   * playing something else and assigns its fallback over the top: the second
   * surah stops, the first one starts, and every label on screen still says
   * the second. The position writer then files one surah's playhead under the
   * other's name.
   *
   * So each call takes a ticket on the way in and checks it after every await.
   * A stale ticket means the listener has already asked for something else,
   * and the only correct thing to do is nothing at all.
   */
  private loadToken = 0

  constructor() {
    this.el = new Audio()
    this.el.preload = 'metadata'
    // First, so that its own reloads reach no other listener.
    this.clock = exactClock(this.el)

    /**
     * Whether the clock on the element is describing the surah we think it is.
     *
     * Changing `src` runs the media load algorithm, which fires `pause` while
     * `currentTime` still holds the old surah's position and then a
     * `timeupdate` at zero — both after `currentSurah` has become the new
     * surah. Left unguarded, switching away at forty-two minutes filed
     * "forty-two minutes" against the surah just opened, and a failed load
     * filed zero against a resume point worth keeping.
     */
    const positionIsReal = () =>
      this.currentSurah !== null &&
      this.currentReciter !== null &&
      // A daily Haramain prayer is not a place to resume a mushaf from; it would push out the one that is.
      !this.currentReciter.startsWith('salah-') &&
      this.el.error === null &&
      this.el.readyState >= HTMLMediaElement.HAVE_METADATA

    this.el.addEventListener('timeupdate', () => {
      const t = this.el.currentTime
      if (t !== this.lastT) {
        this.lastT = t
        this.lastMove = performance.now()
      }
      if (positionIsReal() && Math.abs(t - this.lastSaved) > 5) {
        this.lastSaved = t
        void savePosition(this.currentReciter!, this.currentSurah!, t).catch(() => {}) // a full device: the place is lost, the recitation goes on
      }
    })

    const flush = () => {
      if (positionIsReal()) {
        void savePosition(this.currentReciter!, this.currentSurah!, this.el.currentTime).catch(() => {})
      }
    }
    this.el.addEventListener('pause', flush)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', flush)
    }

    // Keep the OS in step. The system extrapolates position between updates,
    // so it must be corrected whenever the rate, the position, or the play
    // state changes — not only while ticking.
    const sync = () => setPosition(this.el)
    // While the OS is scrubbing, stop reporting where we think we are — the
    // scrubber belongs to the finger until it lets go.
    this.el.addEventListener('seeking', () => setSeeking(true))
    this.el.addEventListener('seeked', () => {
      setSeeking(false)
      setPosition(this.el, true)
    })
    // A stall during a seek must not leave the lock screen frozen.
    this.el.addEventListener('stalled', () => setSeeking(false))
    this.el.addEventListener('error', () => {
      setSeeking(false)
      // While a surah loads, `load` answers for the failure itself. After that it is a stream that died under way.
      if (this.currentSurah === null || !this.el.error) return
      this.el.pause()
      if (this.following && this.onFollowFailed) this.onFollowFailed()
      else this.onError?.(this.describeError())
      this.following = false
    })
    // A surah that says it plays, has the sound, and has not moved since it came: set going from where it stands, three
    // times at most. Never one that has sounded already: a phone call holds that one still (`silentlyHeld`).
    let [begun, pushed, stood, was, of] = [false, 0, 0, -1, -1]
    setInterval(() => {
      const e = this.el
      // Counted for the surah asked for: a seek may fetch the sound anew (exact.ts).
      if (of !== this.loadToken) [begun, pushed, stood, was, of] = [false, 0, 0, -1, this.loadToken]
      if (begun || e.paused || e.ended || e.seeking || e.readyState < 3) return void ([stood, was] = [0, -1])
      if (was >= 0 && e.currentTime > was) return void (begun = true)
      was = e.currentTime
      if (++stood < 4 || pushed >= 3) return
      stood = 0
      pushed++
      e.currentTime = was
    }, 1500)
    // The sound ran dry and nothing is coming: say so, and ask again as soon as the network is back. No error comes for this.
    let dry: ReturnType<typeof setTimeout> | undefined
    this.el.addEventListener('waiting', () => {
      clearTimeout(dry)
      dry = setTimeout(() => !this.el.paused && this.el.readyState < 3 && this.onError?.(STARVED), 6000)
    })
    for (const ev of ['playing', 'pause', 'emptied', 'timeupdate']) this.el.addEventListener(ev, () => clearTimeout(dry))
    if (typeof window !== 'undefined')
      window.addEventListener('online', () => {
        if (!this.el.paused && this.el.readyState < 3 && this.currentSurah !== null) this.el.currentTime = this.el.currentTime
      })
    // The moment sound actually starts is when the OS most needs an anchor.
    this.el.addEventListener('playing', () => setPosition(this.el, true))
    this.el.addEventListener('loadedmetadata', () => {
      // A resource load resets playbackRate to defaultPlaybackRate, which
      // silently dropped the listener's chosen speed back to 1x on every
      // surah change. Reassert it here as well as setting both on change.
      this.el.playbackRate = this.rate
      this.following = false
      sync()
    })
    // A new duration changes the whole scale, so it is worth saying at once.
    this.el.addEventListener('durationchange', () => {
      if (Number.isFinite(this.el.duration)) this.whole = Math.max(this.whole, this.el.duration)
      setPosition(this.el, true)
    })
    this.el.addEventListener('emptied', () => (this.whole = 0))
    this.el.addEventListener('seeked', sync)
    this.el.addEventListener('ratechange', sync)
    this.el.addEventListener('timeupdate', sync)
    this.el.addEventListener('play', () => {
      setPlaybackState('playing')
      sync()
    })
    this.el.addEventListener('pause', () => {
      setPlaybackState('paused')
      sync()
    })
    // First of all who listen for the end, as this element's first listener: nobody else hears of one that is not.
    this.el.addEventListener('ended', (e) => {
      if (this.pickUp()) return e.stopImmediatePropagation()
      // Only when this really is the end. Clearing the position state tells
      // the system the session is over, and saying that between two surahs
      // takes the lock screen down for the gap and can end the audio session
      // outright — which is exactly when it must not.
      if (!this.pending) clearPosition()
    })

    registerMediaHandlers(this.handlers)
  }

  /** Resolves once the element can play the given src, or rejects. */
  private trySrc(src: string, token: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        this.el.removeEventListener('loadedmetadata', ok)
        this.el.removeEventListener('canplay', ok)
        this.el.removeEventListener('error', bad)
        clearTimeout(timer)
      }
      // A superseded attempt still has to take its own listeners off the
      // shared element, or they fire again on the surah that replaced it.
      const stale = () => {
        if (token === this.loadToken) return false
        cleanup()
        reject(new Error(SUPERSEDED))
        return true
      }
      const ok = () => {
        if (stale()) return
        cleanup()
        resolve()
      }
      const bad = () => {
        if (stale()) return
        cleanup()
        reject(new Error(this.describeError()))
      }
      const timer = setTimeout(() => {
        if (stale()) return
        cleanup()
        reject(new Error('timed out reaching the audio host'))
      }, 15000)

      this.el.addEventListener('loadedmetadata', ok)
      this.el.addEventListener('canplay', ok)
      this.el.addEventListener('error', bad)
      // Assigning src already starts the resource selection algorithm. An
      // explicit load() on top of it throws away everything buffered and
      // re-fetches, which on a two-hour surah costs the listener real data.
      this.clock.clear()
      this.el.src = src
    })
  }

  /** Seeks in this surah go to the exact frame, where its file needs that (exact.ts). */
  private async exactly(reciterId: string, surah: number, source: Blob | string | null) {
    const token = this.loadToken
    const table = source && (await seekTable(reciterId, surah, source instanceof Blob ? source : undefined).catch(() => null))
    if (table && token === this.loadToken) this.clock.use(table, source)
  }

  private describeError(): string {
    const e = this.el.error
    if (!e) return 'the audio could not be loaded'
    switch (e.code) {
      case 1:
        return 'loading was aborted'
      case 2:
        return 'the network dropped while loading'
      case 3:
        return 'the audio file could not be decoded'
      case 4:
        return 'the host returned an error for this file'
      default:
        return 'the audio could not be loaded'
    }
  }

  async load(
    reciterId: string,
    surah: number,
    streamUrl: string | null,
    fallbackUrl: string | null = null,
    startAt = 0,
  ): Promise<LoadResult> {
    const token = ++this.loadToken
    const superseded = (): LoadResult => ({
      ok: false,
      reason: SUPERSEDED,
      superseded: true,
    })

    // Without its database the browser can still stream.
    const saved = await getAudio(reciterId, surah).catch(() => null)
    if (token !== this.loadToken) return superseded()
    this.discardPending()
    this.releaseObjectUrl()
    /*
     * The playhead stops belonging to anybody until a candidate loads.
     *
     * These used to be set here, before the first attempt. If every candidate
     * then failed, the engine was left naming a surah it had never opened with
     * the element still at zero — and the next `pause` or tab switch wrote a
     * position of 0 over a resume point that might have been an hour and a
     * half into al-Baqarah.
     */
    this.currentSurah = null
    this.currentReciter = null
    this.lastSaved = startAt

    const candidates: Array<{ src: string; mode: PlaybackMode }> = []
    if (saved) {
      this.objectUrl = URL.createObjectURL(saved)
      candidates.push({ src: this.objectUrl, mode: 'offline' })
    }
    if (streamUrl) {
      const direct = directUrl(streamUrl)
      if (direct) candidates.push({ src: direct, mode: 'streaming' })
      else learnNode(streamUrl)
      candidates.push({ src: streamUrl, mode: 'streaming' })
    }
    if (fallbackUrl && fallbackUrl !== streamUrl) {
      candidates.push({ src: fallbackUrl, mode: 'streaming' })
    }

    if (!candidates.length) {
      return { ok: false, reason: 'this surah has not been recorded yet', code: 'unrecorded' }
    }
    /*
     * Offline with nothing saved: say so now. Each streaming candidate would
     * otherwise wait out its 15 s timeout first, so tapping an unsaved surah
     * on a plane sat for half a minute before failing with a generic error.
     * A captive portal reports online, and the timeout still covers that.
     */
    if (!saved && typeof navigator !== 'undefined' && navigator.onLine === false) {
      // The surah before this one stops too, or it would play on under the new one's name.
      this.el.pause()
      this.el.removeAttribute('src')
      this.el.load()
      return { ok: false, reason: 'offline and not saved', code: 'offline' }
    }

    let last = 'the audio could not be loaded'
    for (const c of candidates) {
      if (token !== this.loadToken) return superseded()
      try {
        await this.trySrc(c.src, token)
        if (token !== this.loadToken) return superseded()
        this.currentSurah = surah
        this.currentReciter = reciterId
        this.mode = c.mode
        // A start in the middle waits for the table; from the beginning it is in step without one.
        const exact = this.exactly(reciterId, surah, saved ?? streamUrl)
        if (startAt > 0) await exact
        if (token !== this.loadToken) return superseded()
        if (startAt > 0) {
          try {
            this.el.currentTime = startAt
          } catch {
            /* not seekable yet — start from the beginning */
          }
        }
        return { ok: true, mode: c.mode }
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e)
        if (message === SUPERSEDED || token !== this.loadToken) return superseded()
        last = message
      }
    }

    this.onError?.(last)
    return { ok: false, reason: last, code: 'failed' }
  }

  /**
   * Resolve the surah that comes next, without disturbing what is playing.
   *
   * Safe to call repeatedly; the last answer wins. The object URL it may
   * create is owned by the pending entry and released with it, so an
   * abandoned preparation cannot leak one.
   */
  async prepareNext(
    reciterId: string,
    surah: number,
    streamUrl: string | null,
    fallbackUrl: string | null = null,
  ): Promise<boolean> {
    if (this.pending?.reciterId === reciterId && this.pending.surah === surah) return true
    const saved = await getAudio(reciterId, surah).catch(() => null)
    const src = saved ? URL.createObjectURL(saved) : (streamUrl ?? fallbackUrl)
    if (!src) return false
    this.discardPending()
    this.pending = {
      reciterId,
      surah,
      src,
      source: saved ?? streamUrl,
      mode: saved ? 'offline' : 'streaming',
      objectUrl: saved ? src : null,
    }
    return true
  }

  private discardPending() {
    if (this.pending?.objectUrl) URL.revokeObjectURL(this.pending.objectUrl)
    this.pending = null
  }

  /** What is queued up, so the caller can check its own bookkeeping agrees. */
  isPrepared(reciterId: string, surah: number): boolean {
    return this.pending?.reciterId === reciterId && this.pending.surah === surah
  }
  get preparedSurah(): number | null {
    return this.pending?.surah ?? null
  }

  /**
   * Start the prepared surah with nothing awaited first.
   *
   * Everything here is synchronous on purpose. This runs from the `ended`
   * handler, and any await before `play()` hands control back to the browser
   * at the one moment a backgrounded page is most likely to be suspended.
   */
  startPrepared(): number | null {
    const p = this.pending
    if (!p) return null
    // Taking the element counts as a load, so an older one still waiting on a
    // slow host finds its ticket stale and leaves the next surah alone.
    this.loadToken++
    this.pending = null
    this.releaseObjectUrl()
    this.objectUrl = p.objectUrl
    this.currentSurah = p.surah
    this.currentReciter = p.reciterId
    this.lastSaved = 0
    this.mode = p.mode
    this.following = true
    this.clock.clear()
    this.el.src = p.src
    void this.exactly(p.reciterId, p.surah, p.source)
    this.el.playbackRate = this.rate
    void this.el.play().catch(() => {
      // Refused, which on a locked phone means the session was already gone.
      // The caller's own path can try again when the app is looked at.
    })
    return p.surah
  }

  /**
   * An end that is not one. A stream that breaks off tells WebKit the file is over: it takes the moment it reached for the
   * whole length and says `ended`, and the app went on to the next surah from the middle of this one. True when it was so
   * and the same file is being asked for again from there. Only once at any one place, so a file whose length was
   * guessed too long at first still ends.
   */
  private pickUp(): boolean {
    const at = this.el.currentTime
    if (this.objectUrl || this.whole - at < 20 || Math.abs(at - this.pickedUp) < 2) return false
    this.pickedUp = at
    this.el.addEventListener('loadedmetadata', () => (this.el.currentTime = at), { once: true })
    this.el.load()
    void this.el.play().catch(() => {})
    return true
  }

  private releaseObjectUrl() {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl)
      this.objectUrl = null
    }
  }

  /**
   * Playing on paper, silent in fact: what a phone call leaves behind.
   *
   * WebKit stops the sound for the call without pausing the element, so
   * `paused` stays false and the lock screen keeps showing a pause button.
   * The AirPods press after the call therefore arrives as "pause", for
   * audio already silent, and play() on an element that thinks it is playing
   * does nothing. The listener had to open the app to get sound back.
   * Buffering is excluded: there the playhead stops for want of data.
   */
  private silentlyHeld(): boolean {
    const e = this.el
    return (
      !e.paused &&
      !e.ended &&
      !e.seeking &&
      e.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA &&
      performance.now() - this.lastMove > 3000
    )
  }

  /** Whether this surah is already on the element, loaded far enough to start at once. */
  isReady(reciterId: string, surah: number): boolean {
    return this.currentReciter === reciterId && this.currentSurah === surah && !this.el.error && this.el.readyState >= HTMLMediaElement.HAVE_METADATA
  }

  async play() {
    try {
      if (this.silentlyHeld()) {
        noteFact('resume after interruption')
        // play() is a no-op on an element that believes it is playing; a pause first makes it real.
        this.el.pause()
      }
      this.lastMove = performance.now()
      await this.el.play()
      /**
       * Register the handlers again, now that there is certainly a session.
       *
       * setActionHandler does two things: it stores the handler, and it tells
       * the system that this control exists. The second only happens if a
       * media session manager exists at that moment — WebKit logs "NULL
       * session manager" and skips it otherwise — and at page load, before a
       * note has been played, there is none.
       *
       * So the handlers registered in the constructor were stored but never
       * announced. Storing them is enough to make the browser hand us every
       * remote command instead of acting on them itself, and announcing them
       * is what makes the system draw the control at all. The lock screen
       * therefore had a scrubber it would not let anyone drag, and a seek
       * handler waiting for a command that was never going to come.
       *
       * The transport buttons escaped this only by accident: they are
       * re-registered after every surah starts, which is to say after a
       * session exists. This does the same for the rest of them, and play()
       * resolving is the moment that is guaranteed to be true.
       */
      registerMediaHandlers(this.handlers)
      return true
    } catch (e) {
      // Paused, or given another surah, before the sound began: nothing failed.
      if (e instanceof Error && e.name === 'AbortError') return false
      // Autoplay policy, or the source failed. Surface it rather than
      // leaving a play button that silently does nothing.
      this.onError?.(
        e instanceof Error && e.name === 'NotAllowedError'
          ? 'tap play again to start audio'
          : this.describeError(),
      )
      return false
    }
  }

  pause() {
    // Pressing pause on audio nobody can hear means "give me the sound back".
    if (this.silentlyHeld()) {
      void this.play()
      return
    }
    this.el.pause()
  }

  /**
   * Move the playhead, and tell the system straight away that we did.
   *
   * The acknowledgement is the point. Dropping a scrubber on a lock screen
   * sends one command and then waits to see the elapsed time move; if it does
   * not, the system decides the app ignored it and puts the thumb back where
   * it was. Assigning currentTime fires `seeking`, which is exactly when this
   * code used to go quiet and wait for `seeked` — and on a ninety-megabyte
   * surah streamed over a phone connection, `seeked` is a whole range request
   * away, sometimes seconds. The command had been obeyed and the drag still
   * looked like it had failed.
   *
   * Setting currentTime updates the official playback position immediately,
   * before any data arrives, so there is a true answer to report at once and
   * no reason to make the system wait for the network to confirm it.
   */
  seek(seconds: number) {
    try {
      // Never fastSeek, though a lock-screen drag asks for it: WebKit lets that land anywhere between here and the
      // place asked for, so the drag could spring back; and it goes past the seek tables in exact.ts.
      this.el.currentTime = seconds
    } catch {
      /* not seekable yet */
      return
    }
    setPosition(this.el, true)
  }

  setRate(rate: number) {
    this.rate = rate
    // Both, deliberately: defaultPlaybackRate is what a resource load restores
    // playbackRate from, so setting only the latter loses the setting on the
    // next surah.
    this.el.defaultPlaybackRate = rate
    this.el.playbackRate = rate
    // Explicit, though it is the default: a recitation slowed to 0.5x must
    // keep the reciter's voice, not drop it an octave.
    this.el.preservesPitch = true
  }

  /** Pause, and tell the OS the session is over rather than merely paused. */
  stop() {
    this.el.pause()
    clearPosition()
    setPlaybackState('none')
  }

  /**
   * Hand playback to a TV, speaker or car via AirPlay or Cast.
   *
   * Supported on Safari, Chrome and Chrome Android, and it costs about ten
   * lines because the browser owns the device picker. A native app would need
   * the Cast SDK, a receiver application, and AirPlay handled separately.
   *
   * The receiver fetches the URL itself, so a surah saved to this device
   * cannot be cast — the caller warns about that rather than failing quietly.
   */
  get remote(): RemotePlayback | null {
    return (this.el as HTMLMediaElement & { remote?: RemotePlayback }).remote ?? null
  }

  watchRemoteAvailability(fn: (available: boolean) => void): () => void {
    const r = this.remote
    if (!r?.watchAvailability) return () => {}
    let id: number | null = null
    r.watchAvailability((available) => fn(available))
      .then((watchId) => {
        id = watchId
      })
      .catch(() => {})
    return () => {
      if (id !== null) r.cancelWatchAvailability(id).catch(() => {})
    }
  }

  async promptRemote() {
    try {
      await this.remote?.prompt()
    } catch {
      // The picker was dismissed, or no device was chosen. Not an error.
    }
  }

  get surah() {
    return this.currentSurah
  }

  get duration() {
    return Number.isFinite(this.el.duration) ? this.el.duration : 0
  }
}
