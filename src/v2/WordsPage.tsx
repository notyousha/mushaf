import { memo, useEffect, useRef, useState } from 'react'
import { arabicDigits } from '../catalog/mosques'
import type { Mark } from './ReadingPage'
import { MARK_INK } from './QfPage'
import { SuraHead } from './SuraHead'
import { familyOf, loadWords, paletteOf, type GlossWord } from './qf'
import { meta } from './screens/common'
import { t, useLang } from './words'

/**
 * A page word by word: each word large, as the King Fahd print draws it, with its meaning beneath. The words and their
 * meanings come from the Quran Foundation each time (as the printed page does) and are never kept or written by us.
 */
export const WordsPage = memo(function WordsPage({
  n,
  size,
  ink,
  bg,
  dim,
  tajweed,
  current,
  marks = {},
  shown = null,
  onWord,
}: {
  n: number
  size: number
  ink: string
  bg: string
  dim: boolean
  tajweed: boolean
  current: string | null
  marks?: Record<string, Mark>
  shown?: Set<string> | null
  onWord?: (k: string) => void
}) {
  const lang = useLang()
  const root = useRef<HTMLDivElement>(null)
  const [words, setWords] = useState<GlossWord[] | null>(null)
  const [failed, setFailed] = useState(0)
  useEffect(() => {
    let live = true
    loadWords(n, lang).then(
      (w) => live && setWords(w),
      () => live && setFailed((f) => f + 1),
    )
    return () => {
      live = false
    }
  }, [n, lang])
  // The word being read stays in the middle of the screen.
  useEffect(() => {
    const el = current ? root.current?.querySelector<HTMLElement>(`[data-k="${current}"]`) : null
    const box = root.current?.closest<HTMLElement>('.pg-page')
    if (!el || !box) return
    const [r, b] = [el.getBoundingClientRect(), box.getBoundingClientRect()]
    if (r.top < b.top + b.height * 0.22 || r.bottom > b.top + b.height * 0.7)
      box.scrollBy({ top: r.top - b.top - b.height * 0.32, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [current, words])
  if (!words)
    return failed ? (
      <p className="tv-missing" role="alert">
        {t('Words and their meanings need the internet.')}
      </p>
    ) : (
      <div className="wv wv-wait" role="status" aria-label={t('Loading the page')} />
    )
  const ayahs: GlossWord[][] = []
  for (const w of words) (ayahs.length && ayahs[ayahs.length - 1][0].s === w.s && ayahs[ayahs.length - 1][0].a === w.a ? ayahs[ayahs.length - 1] : (ayahs.push([]), ayahs[ayahs.length - 1])).push(w)
  const tone = dim ? 'dark' : 'light'
  return (
    <div className="wv" ref={root} style={{ ['--vs' as string]: `${size}px`, fontFamily: `'${familyOf('v4', n)}'` }}>
      {ayahs.map((ws) => {
        const { s, a } = ws[0]
        return (
          <section key={`${s}:${a}`} aria-label={`${meta(s).nameEn} ${a}`}>
            {a === 1 && ws[0].k?.endsWith(':1') && <h2 className="vs-surah"><SuraHead n={s} ink={ink} bg={bg} dim={dim} /></h2>}
            <p className="wv-ref">
              <span>
                {meta(s).nameEn} · {a}
              </span>
            </p>
            <div className="wv-words" dir="rtl" lang="ar">
              {ws.map((w, i) => {
                if (!w.k)
                  return (
                    <span key={i} className="wv-n" aria-label={t('Ayah {n}', { n: a })}>
                      {arabicDigits(a)}
                    </span>
                  )
                const mark = marks[w.k]
                const hidden = !!shown && !shown.has(w.k)
                const tint = mark && mark !== 'next' ? MARK_INK[tone][mark] : null
                return (
                  <button
                    key={i}
                    type="button"
                    tabIndex={onWord ? 0 : -1}
                    data-k={w.k}
                    data-t={w.t}
                    className={`wv-w${w.k === current ? ' on' : ''}${mark ? ` rp-${mark}` : ''}${hidden ? ' rp-hidden' : ''}`}
                    onClick={onWord ? () => onWord(w.k!) : undefined}
                  >
                    <b aria-label={w.t} style={{ fontPalette: paletteOf(n, tajweed && !tint, tone, tint ?? ink, bg) }}>
                      {w.g}
                    </b>
                    <small dir="auto" lang={w.lang}>
                      {w.m}
                    </small>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
})
