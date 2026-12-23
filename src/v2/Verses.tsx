import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Cursor, useWordBox } from './Cursor'
import { loadTranslation, translationById, type TranslationText } from '../mushaf/translations'
import type { Line } from '../mushaf/data'
import { arabicDigits } from '../catalog/mosques'
import type { Mark } from './ReadingPage'
import { t } from './words'
import './reading.css'

/*
 * A zero-width non-joiner after each word. In 5,842 words (ٱللَّهُ, عَلَىٰ, وَلَهُۥٓ...) the first glyph WebKit
 * draws is a mark with a large vertical offset, and WebKit carried that offset to the whole word, which
 * dropped below the line. With the ZWNJ the first glyph has no offset. It joins nothing at a word's end,
 * Chromium draws the same either way (public/lab-offsets.html), and copying strips it (onCopy).
 */
export const END = '\u200c'

/** A pause sign after a word, with the space the text puts before it. */
const STOP = / [\u06D6-\u06DC]+$/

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
  trail = null,
  ayahNow = null,
  onWord,
  meaning = '',
  cue = false,
  text: given,
  onMenu,
  heading,
  by,
}: {
  ayahs: VerseAyah[]
  size: number
  marks?: Record<string, Mark>
  shown?: Set<string> | null
  current?: string | null
  /** Where the reading began here: the words since then take the read colour, those to come go grey. */
  trail?: string | null
  ayahNow?: string | null
  onWord?: (key: string) => void
  /** A translation's id; empty for none. */
  meaning?: string
  /** The meaning stays in view while its ayah is hidden. */
  cue?: boolean
  /** The translation's text when the screen has already loaded it. */
  text?: TranslationText | null
  /** Shows each ayah's reference and a menu button above it. `low`: it was tapped in the lower half of the screen. */
  onMenu?: (s: number, a: number, low: boolean) => void
  heading?: (surah: number) => ReactNode
  /** The translation's name, shown with each ayah's number under its meaning. */
  by?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const [own, setText] = useState<TranslationText | null>(null)
  const text = given === undefined ? own : given
  useEffect(() => {
    if (given !== undefined) return
    if (!meaning) return setText(null)
    let live = true
    void loadTranslation(meaning).then((t) => live && setText(t))
    return () => {
      live = false
    }
  }, [meaning, given === undefined])
  // The word being read is kept in the middle half of the page.
  const at = current ?? (ayahNow ? `${ayahNow}:1` : null)
  useEffect(() => {
    const el = at ? root.current?.querySelector<HTMLElement>(`[data-k="${at}"]`) : null
    const box = root.current?.closest<HTMLElement>('.pg-page, .ex-page') ?? root.current?.parentElement
    if (!el || !box) return
    const r = el.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    if (r.top < b.top + b.height * 0.18 || r.bottom > b.top + b.height * 0.7)
      box.scrollBy({ top: r.top - b.top - b.height * 0.32, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [at])
  const [cs, ca] = (current ?? '').split(':').map(Number)
  const box = useWordBox(root, current ? `[data-k="${current}"]` : null, [ayahs, size, text])
  const keys = useMemo(() => ayahs.flatMap((x) => x.w.map(([, k]) => k)), [ayahs])
  const to = current ? keys.indexOf(current) : -1
  const from = to < 0 ? -1 : keys.indexOf(trail ?? keys.find((k) => k.startsWith(`${cs}:`)) ?? '')
  let nth = -1
  const lang = meaning ? translationById(meaning)?.lang : undefined
  return (
    <div
      className="vs"
      ref={root}
      style={{ ['--vs' as string]: `${size}px` }}
      onCopy={(e) => {
        const text = getSelection()?.toString() ?? ''
        if (!text.includes(END)) return
        e.preventDefault()
        e.clipboardData.setData('text/plain', text.replaceAll(END, ''))
      }}
    >
      <Cursor at={box} />
      {ayahs.map((x, i) => (
        <section key={`${x.s}:${x.a}`} className={`vs-ayah${(current ? cs === x.s && ca === x.a : ayahNow === `${x.s}:${x.a}`) ? ' on' : ''}`}>
          {heading && x.a === 1 && (i === 0 || ayahs[i - 1].s !== x.s) && <h2 className="vs-surah">{heading(x.s)}</h2>}
          {onMenu && !(by && text?.[x.s]?.[x.a - 1]) && (
            <div className="vs-head">
              <span className="vs-ref">
                {x.s}:{x.a}
              </span>
              {/* Its own press: the page beneath hides the bars on a tap. */}
              <button className="vs-more press" aria-label={t('More for ayah {ref}', { ref: `${x.s}:${x.a}` })} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={(e) => onMenu(x.s, x.a, e.currentTarget.getBoundingClientRect().top > innerHeight * 0.5)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="12" cy="5" r="1.8" />
                  <circle cx="12" cy="12" r="1.8" />
                  <circle cx="12" cy="19" r="1.8" />
                </svg>
              </button>
            </div>
          )}
          <p className={`vs-ar${shown ? ' ruled' : ''}`} dir="rtl" lang="ar">
            {x.w.map(([word, k]) => {
              const mark = marks[k]
              const stop = word.search(STOP)
              const hidden = shown && !shown.has(k)
              const n = ++nth
              const stage = from < 0 ? '' : n === to ? ' rp-now' : n >= from && n < to ? ' rp-read' : hidden ? '' : ' rp-ahead'
              return (
                <span key={k}>
                  <span
                    data-k={k}
                    className={`rp-word${mark && mark !== 'next' ? ` rp-${mark}` : stage}${mark === 'next' ? ' rp-next' : ''}${shown ? (hidden ? ' rp-hidden' : ' rp-shown') : ''}`}
                    aria-hidden={hidden || undefined}
                    onClick={onWord ? () => onWord(k) : undefined}
                  >
                    {stop < 0 ? word : word.slice(0, stop)}
                    {stop < 0 ? null : <span className="vs-stop">{word.slice(stop)}</span>}
                    {END}
                  </span>{' '}
                </span>
              )
            })}
            <span className="vs-n" aria-label={`Ayah ${x.a}`}>
              {arabicDigits(x.a)}
            </span>
          </p>
          {text?.[x.s]?.[x.a - 1] && (cue || !(shown && x.w.some(([, k]) => !shown.has(k)))) && (
            <p className="vs-tr" lang={lang} dir="auto">
              {text[x.s][x.a - 1]}
              {by && (
                <small className="vs-by" lang="en" dir="ltr">
                  {x.s}:{x.a} · {by}
                  {onMenu && (
                    <button className="vs-more press" aria-label={t('More for ayah {ref}', { ref: `${x.s}:${x.a}` })} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={(e) => onMenu(x.s, x.a, e.currentTarget.getBoundingClientRect().top > innerHeight * 0.5)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <circle cx="5" cy="12" r="1.8" />
                        <circle cx="12" cy="12" r="1.8" />
                        <circle cx="19" cy="12" r="1.8" />
                      </svg>
                    </button>
                  )}
                </small>
              )}
            </p>
          )}
        </section>
      ))}
    </div>
  )
})
