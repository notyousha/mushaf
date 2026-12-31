/** Device pixels to a CSS pixel on this screen; past three no eye tells them apart. */
const native = () => Math.min(globalThis.devicePixelRatio || 1, 3)

/**
 * How finely a moving drawing is drawn: as finely as the screen shows. A phone that cannot keep up goes down in steps, never
 * under two, and comes back as soon as it has been smooth for two seconds; each time that proves too soon it waits twice as long.
 */
export function sharpness(top = native()) {
  const least = Math.min(top, 2)
  let [at, slow, age, smooth, wait, back] = [top, 0.016, 0, 0, 2, -1e9]
  return {
    /** Device pixels to a CSS pixel, now. */
    get at() {
      return at
    },
    /** Seconds a frame takes, eased. */
    get slow() {
      return slow
    },
    /** Once a frame, with the seconds since the last. */
    step(dt: number) {
      slow = slow * 0.95 + dt * 0.05
      age += dt
      // The app opening is slow for its own reasons, which say nothing of the drawing.
      if (age < 4) return
      smooth = slow < 0.02 ? smooth + dt : 0
      if (slow > 0.026 && at > least) {
        at = Math.max(least, at - 0.5)
        slow = 0.016
        smooth = 0
        if (age - back < 10) wait = Math.min(120, wait * 2)
      } else if (smooth > wait && at < top) {
        at = top
        back = age
      }
    },
  }
}
