import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { bringTo, Cursor, stagesFrom, useWordBox } from './Cursor'
import { loadTranslation, translationById, type TranslationText } from '../mushaf/translations'
import { pageForKey, type Line } from '../mushaf/data'
import { arabicDigits } from '../catalog/mosques'
import type { Mark } from './ReadingPage'
import { Indo, MARK_INK, readInkOf } from './QfPage'
import { familyOf, indoOf, indoPage, indoWords, paletteOf, readyQf, tajPage, tajWords, useScript } from './qf'
import { t } from './words'
import './reading.css'

/** The frame round an ayah's number: our own drawing, after a picture the owner sent (29 December). A quarter, turned to the other three. */
const CURL = 'M4.5 61C9 43 22 35 35 36.5c8 1 13.500-3.500 12.500-9.500-1-5.500-8.500-6-9.500-1.200-.6 3 3 4.700 4.800 2.500M13.500 41.500C18 32 25 27 33 24.500c-1 6-7 11-19.500 17'
const HALF = (
  <>
    <path d={CURL} />
    <path d={CURL} transform="matrix(-1 0 0 1 100 0)" />
    <path fill="currentColor" stroke="none" d="M27 27.500C24.500 22 28 17.500 32 18c0-5 4.500-7.500 8-6.200C41 5.500 45.500 2 50 2s9 3.500 10 9.800c3.500-1.300 8 1.200 8 6.200 4-.5 7.500 4 5 9.500C66 22.500 58.500 20 50 20s-16 2.500-23 7.500z" />
  </>
)
const FRAME = (
  <svg viewBox="0 0 100 132" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="50" cy="66" r="46.5" />
    {HALF}
    <g transform="matrix(1 0 0 -1 0 132)">{HALF}</g>
  </svg>
)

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

/** The letters of a printed page by word, with how to ink them: Verses' `print`. */
export type Print = { n: number; g: Map<string, string>; tone: 'light' | 'dark'; ink: string; bg: string }
/** The paper and ink the tajweed colours are drawn on. */
export type Tint = { tone: 'light' | 'dark' | 'sepia'; ink: string; bg: string }
/** Loads a King Fahd page's letters; rejects without internet if they are not kept. */
export const lettersOf = (n: number) =>
  readyQf('v4', n).then(({ page }) => new Map(page.rows.flatMap((r) => (r.kind === 'words' ? r.words.flatMap((w) => (w.k ? [[w.k, w.g] as [string, string]] : [])) : []))))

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
  print,
  taj = null,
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
  /** The printed mushaf's own letters for these words, where they are at hand. */
  print?: Print | null
  /** Tajweed is chosen: the words in the printed page's colours, once its letters are here. */
  taj?: Tint | null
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
      bringTo(box, r.top - b.top - b.height * 0.32)
  }, [at, text])
  const [cs, ca] = (current ?? '').split(':').map(Number)
  // Read in IndoPak, the large ayahs are IndoPak too: an ayah at a time, so none is written in two hands.
  const indo = !!indoOf(useScript()) && !print
  const [come, setCome] = useState(0)
  useEffect(() => {
    const keys = ayahs.flatMap((x) => x.w.map((w) => w[1]))
    if (!indo || keys.every((k) => indoWords.has(k))) return
    let live = true
    void Promise.all([pageForKey(keys[0]), pageForKey(keys[keys.length - 1])])
      .then(([a, b]) => Promise.all(Array.from({ length: b - a + 1 }, (_, i) => indoPage(a + i))))
      .then(() => live && setCome((n) => n + 1))
    return () => {
      live = false
    }
  }, [indo, ayahs])
  const coloured = !!taj && !print && !indo
  useEffect(() => {
    const keys = ayahs.flatMap((x) => x.w.map((w) => w[1]))
    const all = () => keys.every((k) => tajWords.has(k))
    if (!coloured || !keys.length || all()) return
    let live = true
    const get = (from: number, to: number) => Promise.allSettled(Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((n) => n >= 1 && n <= 604).map(tajPage))
    void Promise.all([pageForKey(keys[0]), pageForKey(keys[keys.length - 1])]).then(async ([a, b]) => {
      await get(a, b)
      // The 1441 print has some ayahs a page earlier or later than ours.
      if (!all()) await get(a - 1, b + 1)
      if (live) setCome((n) => n + 1)
    }, () => {})
    return () => {
      live = false
    }
  }, [coloured, ayahs])
  const box = useWordBox(root, current ? `[data-k="${current}"]` : null, [ayahs, size, text, indo, come, coloured])
  const stageOf = stagesFrom(trail, current)
  const lang = meaning ? translationById(meaning)?.lang : undefined
  return (
    <div
      className="vs"
      ref={root}
      style={{ ['--vs' as string]: `${size}px` }}
      onCopy={(e) => {
        // The page fonts' letters are codes of their own: the words themselves are copied.
        const sel = getSelection()
        const words = coloured && sel ? [...e.currentTarget.querySelectorAll('.rp-word')].filter((w) => sel.containsNode(w, true)) : []
        const text = words.some((w) => w.hasAttribute('aria-label')) ? words.map((w) => w.getAttribute('aria-label') ?? w.textContent).join(' ') + END : (sel?.toString() ?? '')
        if (!text.includes(END)) return
        e.preventDefault()
        e.clipboardData.setData('text/plain', text.replaceAll(END, ''))
      }}
    >
      <Cursor at={box} />
      {ayahs.map((x, i) => {
        const own = indo && x.w.every(([, k]) => indoWords.has(k))
        const lit = coloured && x.w.every(([, k]) => tajWords.has(k))
        return (
        <section key={`${x.s}:${x.a}`} data-ayah={`${x.s}:${x.a}`} className={`vs-ayah${(current ? cs === x.s && ca === x.a : ayahNow === `${x.s}:${x.a}`) ? ' on' : ''}`}>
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
          <p className={`vs-ar${shown ? ' ruled' : ''}${own ? ' vs-indo' : ''}`} dir="rtl" lang="ar">
            {x.w.map(([word, k]) => {
              const mark = marks[k]
              const stop = word.search(STOP)
              const hidden = shown && !shown.has(k)
              const at = stageOf(k)
              const page = lit ? { ...taj!, ...tajWords.get(k)! } : print
              const glyph = own ? indoWords.get(k) : lit ? tajWords.get(k)!.g : print?.g.get(k)
              const tone = page?.tone === 'dark' ? 'dark' : 'light'
              const wrong = mark && mark !== 'next' ? MARK_INK[tone][mark] : null
              const ink = !page ? '' : (wrong ?? (at === 'read' ? readInkOf(tone) : page.ink))
              const stage = !at || (at === 'ahead' && hidden) ? '' : ` rp-${at}`
              return (
                <span key={k}>
                  <span
                    data-k={k}
                    className={`rp-word${mark && mark !== 'next' ? ` rp-${mark}` : stage}${mark === 'next' ? ' rp-next' : ''}${shown ? (hidden ? ' rp-hidden' : ' rp-shown') : ''}`}
                    aria-hidden={hidden || undefined}
                    onClick={onWord ? () => onWord(k) : undefined}
                    aria-label={glyph ? word : undefined}
                    style={glyph && page ? { fontFamily: `'${familyOf('v4', page.n)}'`, fontPalette: paletteOf(page.n, lit && !wrong, page.tone, ink, page.bg, lit && (!!current || !!ayahNow)) } : undefined}
                  >
                    {own && glyph ? <Indo g={glyph} /> : glyph ?? (stop < 0 ? word : word.slice(0, stop))}
                    {glyph || stop < 0 ? null : <span className="vs-stop">{word.slice(stop)}</span>}
                    {glyph ? null : END}
                  </span>{' '}
                </span>
              )
            })}
            <span className="vs-n" aria-label={`Ayah ${x.a}`}>
              {own && indoWords.get(`${x.s}:${x.a}`) ? <b aria-hidden="true">{`\u00a0${indoWords.get(`${x.s}:${x.a}`)}`}</b> : null}
              {FRAME}
              <i>{arabicDigits(x.a)}</i>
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
        )
      })}
    </div>
  )
})
