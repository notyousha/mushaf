/**
 * How much of a sound is breath and letters rather than voice, 0 to 1: a vowel hardly changes from one sample to the next,
 * an S changes with every one. It only colours the light of the recording pill.
 */
export function brightness(pcm: ArrayLike<number>, rate: number): number {
  const lag = Math.max(1, Math.round(rate / 16_000))
  let all = 0
  let quick = 0
  for (let i = lag; i < pcm.length; i++) {
    all += pcm[i] * pcm[i]
    quick += (pcm[i] - pcm[i - lag]) ** 2
  }
  if (all < 1e-9) return 0
  return Math.min(1, Math.max(0, (10 * Math.log10(quick / all || 1e-10) + 12) / 14))
}
