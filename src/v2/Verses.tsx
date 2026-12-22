import { memo, useEffect, useRef, useState } from 'react'
import { loadTranslation, translationById, type TranslationText } from '../mushaf/translations'
import type { Line } from '../mushaf/data'
import { arabicDigits } from '../catalog/mosques'
import type { Mark } from './ReadingPage'

export type VerseAyah = { s: number; a: number; w: [string, string][] }

/** The ayahs of some printed lines, their words in order, from the layout: never typed. */
export function versesOf(lines: Line[]): VerseAyah[] {
  const out: VerseAyah[] = []
  for (const l of lines)
    for (const [t, k] of l.w) {
      if (!k) continue
      const [s, a] = k.split(':').map(Number)
      const last = out[out.length - 1]
      if (last?.s === s && last.a === a) last.w.push([t, k])
      else out.push({ s, a, w: [[t, k]] })
    }
  return out
}

/**
 * The page ayah by ayah in large type that wraps to the screen, for anyone who finds the printed page too small, with
 * its meaning under each if one is chosen. The same marks, hiding and following as the printed page.
 */
export const Verses = memo(function Verses({
  ayahs,
  size,
  marks = {},
  shown = null,
  current = null,
  ayahNow = null,
  onWord,
  meaning = '',
  heading,
}: {
  ayahs: VerseAyah[]
  size: number
  marks?: Record<string, Mark>
  shown?: Set<string> | null
  current?: string | null
  ayahNow?: string | null
  onWord?: (key: string) => void
  /** A translation's id; empty for none. */
  meaning?: string
  heading?: (surah: number) => string
}) {
  const root = useRef<HTMLDivElement>(null)
  const [text, setText] = useState<TranslationText | null>(null)
  useEffect(() => {
    if (!meaning) return setText(null)
    let live = true
    void loadTranslation(meaning).then((t) => live && setText(t))
    return () => {
      live = false
    }
  }, [meaning])
  // The word being read is kept in the middle half of the page.
  const at = current ?? (ayahNow ? `${ayahNow}:1` : null)
  useEffect(() => {
    const el = at ? root.current?.querySelector<HTMLElement>(`[data-k="${at}"]`) : null
    const box = root.current?.parentElement
    if (!el || !box) return
    const r = el.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    if (r.top < b.top + b.height * 0.18 || r.bottom > b.top + b.height * 0.7)
      box.scrollBy({ top: r.top - b.top - b.height * 0.32, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [at])
  const [cs, ca, cw] = (current ?? '').split(':').map(Number)
  const lang = meaning ? translationById(meaning)?.lang : undefined
  return (
    <div className="vs" ref={root} style={{ ['--vs' as string]: `${size}px` }}>
      {ayahs.map((x, i) => (
        <section key={`${x.s}:${x.a}`} className={`vs-ayah${(current ? cs === x.s && ca === x.a : ayahNow === `${x.s}:${x.a}`) ? ' on' : ''}`}>
          {heading && x.a === 1 && (i === 0 || ayahs[i - 1].s !== x.s) && <h2 className="vs-surah">{heading(x.s)}</h2>}
          <p className={`vs-ar${shown ? ' ruled' : ''}`} dir="rtl" lang="ar">
            {x.w.map(([t, k]) => {
              const mark = marks[k]
              const n = Number(k.slice(k.lastIndexOf(':') + 1))
              const stage = cs === x.s && ca === x.a ? (n === cw ? ' rp-now' : n < cw ? ' rp-read' : '') : ''
              const hidden = shown && !shown.has(k)
              return (
                <span key={k}>
                  <span
                    data-k={k}
                    className={`rp-word${mark && mark !== 'next' ? ` rp-${mark}` : stage}${mark === 'next' ? ' rp-next' : ''}${shown ? (hidden ? ' rp-hidden' : ' rp-shown') : ''}`}
                    aria-hidden={hidden || undefined}
                    onClick={onWord ? () => onWord(k) : undefined}
                  >
                    {t}
                  </span>{' '}
                </span>
              )
            })}
            <span className="vs-n" aria-label={`Ayah ${x.a}`}>
              {arabicDigits(x.a)}
            </span>
          </p>
          {text?.[x.s]?.[x.a - 1] && !(shown && x.w.some(([, k]) => !shown.has(k))) && (
            <p className="vs-tr" lang={lang} dir="auto">
              {text[x.s][x.a - 1]}
            </p>
          )}
        </section>
      ))}
    </div>
  )
})
