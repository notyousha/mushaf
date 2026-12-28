import known from './ears.json'

/**
 * Whose voice a fingerprint is nearest to. The voices and the two bars come from scripts/ear/profiles.py, which prints
 * how often each answer is right, wrong, or given to a man who is not in the list.
 */
export type Verdict = 'likely' | 'maybe' | 'unknown'
export type Heard = { verdict: Verdict; who: string; sure: number }

export const DIM = 512
export const PEOPLE: string[] = known.people

/** `bin`: the mean, the weighing by rows, then each man (ears.bin). */
export function whose(e: ArrayLike<number>, bin: Float32Array): Heard {
  const size = Math.hypot(...Array.from(e))
  const v = new Float64Array(DIM)
  for (let i = 0; i < DIM; i++) {
    const x = e[i] / size - bin[i]
    for (let j = 0; j < DIM; j++) v[j] += x * bin[DIM + i * DIM + j]
  }
  const long = Math.hypot(...v)
  const near = PEOPLE.map((who, p) => {
    let s = 0
    for (let j = 0; j < DIM; j++) s += (v[j] / long) * bin[DIM + DIM * DIM + p * DIM + j]
    return { who, s }
  }).sort((a, b) => b.s - a.s)
  // Near him, and nearer than to anyone else.
  const sure = near[0].s + (near[0].s - near[1].s)
  return { who: near[0].who, sure, verdict: sure > known.likely ? 'likely' : sure > known.maybe ? 'maybe' : 'unknown' }
}
