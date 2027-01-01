import { calm } from './spring'

/**
 * Light that runs through an ayah in reading order: each word blue, then violet, then back to the reader's own ink; the ayah's number blooms gold
 * last. `palette` gives the print's letters in a colour; where a browser cannot change them midway only the halo runs.
 */
export function runLight(words: HTMLElement[], seal: HTMLElement | null, others: HTMLElement[], dim: boolean, palette: (ink: string) => string) {
  if (calm() || !words.length) return
  const [lead, glow] = dim ? ['#8fc6ff', '#c3b2ff'] : ['#1f62c9', '#5a35cf']
  const from = 250
  // A long ayah is lit no slower than a page can wait for.
  const step = Math.min(58, 1800 / words.length)
  const halo = (c: string, a: number, r: number) => `0 0 ${r}em color-mix(in srgb, ${c} ${a}%, transparent)`
  words.forEach((w, i) => {
    const own = getComputedStyle(w).fontPalette
    w.animate(
      [
        { textShadow: halo(lead, 0, 0.5), fontPalette: own },
        { offset: 0.22, textShadow: halo(lead, 75, 0.7), fontPalette: palette(lead) },
        { offset: 0.52, textShadow: halo(glow, 70, 0.8), fontPalette: palette(glow) },
        { textShadow: halo(glow, 0, 0.55), fontPalette: own },
      ],
      { duration: 1250, delay: from + i * step, easing: 'cubic-bezier(.3,.1,.3,1)' },
    )
  })
  const end = from + words.length * step
  seal?.animate([{ transform: 'none', textShadow: halo('#e8b84a', 0, 0.5) }, { offset: 0.35, transform: 'scale(1.22)', textShadow: halo('#e8b84a', 100, 0.6) }, { transform: 'none', textShadow: halo('#e8b84a', 0, 0.5) }], { duration: 1100, delay: end + 120, easing: 'cubic-bezier(.23,1,.32,1)' })
  const whole = end + 1200
  for (const o of others) o.animate([{}, { offset: 300 / whole, opacity: 0.3 }, { offset: 1 - 450 / whole, opacity: 0.3 }, {}], { duration: whole })
}

/** The page about to open is lit at this ayah ("18:57"), once, as soon as its words are there. */
export function lightPage(ref: string, dim: boolean, palette: (ink: string) => string, shown: () => void) {
  const until = performance.now() + 1500
  const look = () => {
    // In every view of the page, not the printed one alone: in the others the paper lay over the words until the time ran out.
    const all = [...document.querySelectorAll<HTMLElement>('.rd .qf-w, .rd .rp-word, .rd .wv-w')]
    const words = all.filter((w) => w.dataset.k?.startsWith(`${ref}:`))
    if (!words.length && performance.now() < until) return void requestAnimationFrame(look)
    shown()
    const seal = all[all.indexOf(words[words.length - 1]) + 1]
    runLight(words, seal && !seal.dataset.k ? seal : null, all.filter((w) => w !== seal && !words.includes(w)), dim, palette)
  }
  requestAnimationFrame(look)
}
