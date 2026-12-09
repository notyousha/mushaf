/**
 * Motion system for the rebuild.
 *
 * One damped-spring model drives everything. Gestures step it frame by frame
 * (stepSpring); everything else bakes it into a CSS `linear()` easing
 * (springCss), so the browser runs the animation off the main thread and it
 * stays interruptible like any CSS transition.
 */
export type Spring = { stiffness: number; damping: number; mass?: number }

/** Presets used across the app. Press is quick and firm, move has a small overshoot, sheet is softer. */
export const SPRINGS = {
  press: { stiffness: 900, damping: 60 }, // critically damped: 2 * sqrt(900)
  move: { stiffness: 320, damping: 24 },
  sheet: { stiffness: 230, damping: 27 },
  // The reading bubble: no overshoot, so it never swings past the word it is heading for.
  glide: { stiffness: 300, damping: 33 },
} satisfies Record<string, Spring>

/**
 * Apple's two designer parameters (WWDC 2018, Designing Fluid Interfaces) as a
 * spring: `response` is roughly the seconds to arrive, `dampingRatio` 1 means
 * no overshoot. Unit mass: stiffness = (2 pi / response)^2, damping = 4 pi zeta / response.
 */
export const apple = (response: number, dampingRatio = 1): Spring => ({
  stiffness: (2 * Math.PI / response) ** 2,
  damping: (4 * Math.PI * dampingRatio) / response,
})

/** The tab-bar lens: Apple's reposition spring, critically damped, so it never passes the tab it is heading for. */
export const LENS = apple(0.4, 1)

const DT = 1 / 240

/** Advance a spring toward `target` by `dt` seconds (semi-implicit Euler, stable at 240 Hz substeps). */
export function stepSpring(
  state: { x: number; v: number },
  target: number,
  s: Spring,
  dt: number,
): { x: number; v: number } {
  const m = s.mass ?? 1
  let { x, v } = state
  for (let t = 0; t < dt; t += DT) {
    const h = Math.min(DT, dt - t)
    v += ((-s.stiffness * (x - target) - s.damping * v) / m) * h
    x += v * h
  }
  return { x, v }
}

/** Simulate 0 to 1 until the spring settles (or 3 s), sampled at `samples` evenly spaced points. */
export function springPoints(s: Spring, samples = 48): { points: number[]; duration: number } {
  const traj: number[] = [0]
  let st = { x: 0, v: 0 }
  let t = 0
  while (t < 3) {
    st = stepSpring(st, 1, s, DT)
    t += DT
    traj.push(st.x)
    if (Math.abs(st.x - 1) < 0.0005 && Math.abs(st.v) < 0.005) break
  }
  const points: number[] = []
  for (let i = 0; i <= samples; i++) points.push(traj[Math.round((i / samples) * (traj.length - 1))])
  points[points.length - 1] = 1
  return { points, duration: t }
}

/** A spring as a CSS easing and duration in ms, for `transition` or the Web Animations API. */
export function springCss(s: Spring, samples = 48): { easing: string; duration: number } {
  const { points, duration } = springPoints(s, samples)
  return { easing: `linear(${points.map((p) => +p.toFixed(4)).join(', ')})`, duration: Math.round(duration * 1000) }
}
