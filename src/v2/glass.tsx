import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react'

export type Tier = 'A' | 'B' | 'C'
export type TierMode = 'auto' | Tier

/** What this browser can render. Every iPhone browser is WebKit, so iPhones get B at best. */
export function supportedTier(): Tier {
  if (typeof CSS === 'undefined' || typeof navigator === 'undefined') return 'C'
  const ua = navigator.userAgent
  const ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua)
  const firefox = /firefox|fxios/i.test(ua)
  const blur = CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)')
  if (!blur) return 'C'
  if (!ios && !safari && !firefox) return 'A'
  return 'B'
}

type Ctx = { tier: Tier; mode: TierMode; setMode: (m: TierMode) => void; stepDown: () => void }
const GlassCtx = createContext<Ctx>({ tier: 'B', mode: 'auto', setMode: () => {}, stepDown: () => {} })

/** The phone's Reduce Transparency or Increase Contrast setting: either one asks for solid surfaces. */
const SOLID_QUERY = '(prefers-reduced-transparency: reduce), (prefers-contrast: more)'
const solidWanted = () => typeof matchMedia !== 'undefined' && matchMedia(SOLID_QUERY).matches
const onSolidChange = (f: () => void) => {
  if (typeof matchMedia === 'undefined') return () => {}
  const q = matchMedia(SOLID_QUERY)
  q.addEventListener('change', f)
  return () => q.removeEventListener('change', f)
}

export function GlassProvider({ children, reduceTransparency = false }: { children: ReactNode; reduceTransparency?: boolean }) {
  const [mode, setMode] = useState<TierMode>('auto')
  const [cap, setCap] = useState<Tier>(() => supportedTier())
  const osSolid = useSyncExternalStore(onSolidChange, solidWanted, () => false)
  const tier: Tier = reduceTransparency || osSolid ? 'C' : mode === 'auto' ? cap : mode
  const value = useMemo<Ctx>(
    () => ({ tier, mode, setMode, stepDown: () => setCap((t) => (t === 'A' ? 'B' : t === 'B' ? 'C' : 'C')) }),
    [tier, mode],
  )
  return <GlassCtx.Provider value={value}>{children}</GlassCtx.Provider>
}

export const useGlass = () => useContext(GlassCtx)

/*
 * Tier A refraction: an SVG displacement filter used as a backdrop-filter.
 * The map pushes pixels inward only within a band at the rim, like the edge of
 * a thick lens, and leaves the middle untouched so content stays legible.
 * Maps are built once per size and cached; they are never animated.
 */
const filters = new Map<string, string>()
let defs: SVGDefsElement | null = null

function ensureDefs(): SVGDefsElement {
  if (defs) return defs
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.position = 'absolute'
  defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs')
  svg.appendChild(defs)
  document.body.appendChild(svg)
  return defs
}

export function displacementMap(w: number, h: number, r: number, band = 14): string {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const rr = Math.min(r, h / 2, w / 2)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // Signed distance to the rounded rectangle and its outward normal.
      const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - rr)
      const qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - rr)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const len = Math.hypot(ox, oy)
      const d = rr - (len + Math.min(Math.max(qx, qy), 0)) // depth inside the edge
      let nx = 0
      let ny = 0
      if (len > 0) {
        nx = ox / len
        ny = oy / len
      } else if (qx > qy) nx = 1
      else ny = 1
      nx *= Math.sign(x + 0.5 - w / 2)
      ny *= Math.sign(y + 0.5 - h / 2)
      const k = d < band ? (1 - d / band) ** 2 : 0
      const i = (y * w + x) * 4
      img.data[i] = 128 - nx * k * 127
      img.data[i + 1] = 128 - ny * k * 127
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

function filterFor(w: number, h: number, r: number): string {
  const key = `${w}x${h}r${r}`
  const hit = filters.get(key)
  if (hit) return hit
  const id = `g2-${key}`
  const ns = 'http://www.w3.org/2000/svg'
  const f = document.createElementNS(ns, 'filter')
  f.setAttribute('id', id)
  f.setAttribute('x', '0')
  f.setAttribute('y', '0')
  f.setAttribute('width', String(w))
  f.setAttribute('height', String(h))
  f.setAttribute('filterUnits', 'userSpaceOnUse')
  f.setAttribute('color-interpolation-filters', 'sRGB')
  const im = document.createElementNS(ns, 'feImage')
  im.setAttribute('href', displacementMap(w, h, r))
  im.setAttribute('x', '0')
  im.setAttribute('y', '0')
  im.setAttribute('width', String(w))
  im.setAttribute('height', String(h))
  im.setAttribute('result', 'map')
  const dm = document.createElementNS(ns, 'feDisplacementMap')
  dm.setAttribute('in', 'SourceGraphic')
  dm.setAttribute('in2', 'map')
  dm.setAttribute('scale', '22')
  dm.setAttribute('xChannelSelector', 'R')
  dm.setAttribute('yChannelSelector', 'G')
  f.append(im, dm)
  ensureDefs().appendChild(f)
  filters.set(key, id)
  return id
}

type GlassProps = HTMLAttributes<HTMLDivElement> & {
  radius?: number
  light?: boolean
  children?: ReactNode
  /** The surface's element, for callers that measure it or take pointer capture. */
  elRef?: { current: HTMLDivElement | null }
}

/** The one glass surface. Size changes rebuild the refraction map (rounded to 4 px, cached). */
export function Glass({ radius = 999, light = false, className = '', style, children, elRef, ...rest }: GlassProps) {
  const { tier } = useGlass()
  const ref = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)

  useLayoutEffect(() => {
    if (tier !== 'A' || !ref.current) return
    const el = ref.current
    const ro = new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth / 4) * 4
      const h = Math.round(el.offsetHeight / 4) * 4
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [tier])

  const s: CSSProperties = { borderRadius: radius, ...style }
  const pane: CSSProperties = { clipPath: `inset(0 round ${radius}px)` }
  if (tier === 'A' && size && size.w > 0 && size.h > 0) {
    const id = filterFor(size.w, size.h, Math.min(radius, size.h / 2))
    pane.backdropFilter = `url(#${id}) blur(14px) saturate(175%)`
  }
  return (
    <div
      ref={(el) => {
        ref.current = el
        if (elRef) elRef.current = el
      }}
      className={`g g-${tier}${light ? ' g-light' : ''} ${className}`} style={s} {...rest}>
      {tier !== 'C' && (
        <span className="g-pane" aria-hidden="true">
          <i style={pane} />
        </span>
      )}
      {children}
    </div>
  )
}
