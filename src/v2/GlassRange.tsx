import type { CSSProperties, ReactNode } from 'react'
import { ScrubLens } from './Lens'

/** How far in from the ends the knob's centre stops: half the knob's width. */
const INSET = 18

/** A slider as iOS draws it: a white capsule on a line with a dot for each step, clear glass while it is held. */
export function GlassRange({ label, text, value, max, onChange, before, after, live = true }: { live?: boolean; label: string; text: string; value: number; max: number; onChange: (v: number) => void; before?: ReactNode; after?: ReactNode }) {
  return (
    <div className="gr-row">
      {before}
      <label className="gr" data-inset={INSET} style={{ '--p': max ? value / max : 0 } as CSSProperties}>
        <span className="gr-track" data-track="" aria-hidden="true">
          <i />
        </span>
        <span className="gr-dots" aria-hidden="true">
          {Array.from({ length: max + 1 }, (_, n) => (
            <u key={n} style={{ left: `${max ? (n / max) * 100 : 0}%` }} />
          ))}
        </span>
        <b className="gr-knob" data-knob="" aria-hidden="true" />
        <input type="range" min={0} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} aria-valuetext={text} />
        {live && <ScrubLens />}
      </label>
      {after}
    </div>
  )
}

/** The reader's type size, small A to large A. */
export function SizeRange({ label, sizes, value, onChange }: { label: string; sizes: readonly number[]; value: number; onChange: (px: number) => void }) {
  const at = Math.max(0, sizes.indexOf(value))
  const step = (d: number, name: string, px: number) => (
    <button className="gr-a press" style={{ fontSize: px }} disabled={!sizes[at + d]} onClick={() => onChange(sizes[at + d])} aria-label={name}>
      A
    </button>
  )
  return (
    <GlassRange
      label={label}
      text={`${at + 1} of ${sizes.length}`}
      value={at}
      max={sizes.length - 1}
      onChange={(n) => onChange(sizes[n])}
      before={step(-1, 'Smaller', 16)}
      after={step(1, 'Larger', 25)}
    />
  )
}
