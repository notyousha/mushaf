// @ts-expect-error React's own runtime, reached by its file: the plain name leads here (vite.config.ts).
import * as react from '../../node_modules/react/jsx-runtime.js'

/**
 * React's JSX runtime with one step more: a phrase on its way to the screen is said in the menu's language, where
 * words.json or the names of surahs and reciters have it. Set by words.ts; null in English, where nothing is looked at.
 */
let say: ((s: string, before?: unknown) => string) | null = null
export const setSay = (f: typeof say) => void (say = f)

type Props = Record<string, unknown> | null
const SAID = ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt'] as const
export function told(type: unknown, props: Props): Props {
  // Not a phrase: the letters a font draws a surah's name from.
  if (props?.translate === 'no') return props
  if (!say || (typeof type !== 'string' && type !== react.Fragment) || !props) return props
  const f = say
  let out = props
  const put = (k: string, v: unknown) => {
    if (out === props) out = { ...props }
    out[k] = v
  }
  for (const k of SAID) if (typeof props[k] === 'string' && props[k]) put(k, f(props[k]))
  const c = props.children
  const words = (x: unknown) => typeof x === 'string' || typeof x === 'number'
  // An option without a value of its own is known by its words.
  if (words(c)) {
    if (type === 'option' && props.value === undefined) put('value', c)
    put('children', f(String(c)))
  } else if (Array.isArray(c) && c.some(words)) put('children', c.map((x: unknown, i) => (words(x) ? f(String(x), c[i - 1]) : x)))
  return out
}

export const Fragment = react.Fragment
export const jsx = (type: unknown, props: Props, key?: string) => react.jsx(type, told(type, props), key)
export const jsxs = (type: unknown, props: Props, key?: string) => react.jsxs(type, told(type, props), key)
