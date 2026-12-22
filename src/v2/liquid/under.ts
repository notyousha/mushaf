import type { Rgb } from './engine'

/**
 * The colour a lens lies on: every see-through layer behind it, mixed down onto the first solid one. The engine's own
 * answer (surfaceColorOf) takes the nearest layer as if it were solid, so a panel tinted with 5% black gave black glass.
 * `--under` on an ancestor wins, for glass sheets, whose fill is not a background colour.
 */
export function under(el: Element | null, resolve: (css: string) => [number, number, number, number]): Rgb {
  const named = el && getComputedStyle(el).getPropertyValue('--under').trim()
  const layers: [number, number, number, number][] = []
  if (named) layers.push(resolve(named))
  for (let a = el; a && !(layers.length && layers[layers.length - 1][3] > 0.99); a = a.parentElement) {
    const c = resolve(getComputedStyle(a).backgroundColor)
    if (c[3] > 0) layers.push(c)
  }
  const dark = getComputedStyle(document.documentElement).colorScheme.includes('dark')
  return layers.reduceRight<Rgb>((b, c) => [0, 1, 2].map((i) => b[i] + (c[i] - b[i]) * c[3]) as Rgb, dark ? [0, 0, 0] : [1, 1, 1])
}
