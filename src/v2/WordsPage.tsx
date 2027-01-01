import { memo, useEffect, useRef, useState } from 'react'
import type { Mark } from './ReadingPage'
import { Indo, MARK_INK, readInkOf } from './QfPage'
import { bringTo, Cursor, stagesFrom, useWordBox } from './Cursor'
import { SuraHead } from './SuraHead'
import { familyOf, indoAsked, indoOf, indoPage, indoWords, loadWords, paletteOf, useScript, type GlossWord } from './qf'
import { meta } from './screens/common'
import { readingFamily, readingWords } from '../mushaf/readings'
import type { Line } from '../mushaf/data'
import { useReader } from './readerPrefs'
import { t } from './words'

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
  ayahNow = null,
  trail = null,
  marks = {},
  shown = null,
  reading = null,
  lines = null,
  onWord,
}: {
  n: number
  size: number
  ink: string
  bg: string
  dim: boolean
  tajweed: boolean
  current: string | null
  /** The ayah being recited, where only ayahs are timed. */
  ayahNow?: string | null
  /** Where the reading began on this page: the words since then take the read colour, those to come go grey. */
  trail?: string | null
  marks?: Record<string, Mark>
  shown?: Set<string> | null
  /** Another reading than Hafs (mushaf/readings.ts), and the page's lines, whose words it then gives. */
  reading?: string | null
  lines?: Line[] | null
  onWord?: (k: string) => void
}) {
  const lang = useReader().glossLang
  const root = useRef<HTMLDivElement>(null)
  const [words, setWords] = useState<GlossWord[] | null>(null)
  const [failed, setFailed] = useState(0)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    ;(reading && lines ? readingWords(reading, lines) : loadWords(n, lang)).then(
      (w) => live && setWords(w),
      () => live && setFailed((f) => f + 1),
    )
    return () => {
      live = false
    }
  }, [n, lang, tries, reading, lines])
  // One request lost, among the many of a long scroll, left the page without its words for good: it asks again by itself.
  useEffect(() => {
    if (words || !failed) return
    const again = () => setTries((x) => x + 1)
    const id = failed < 7 ? setTimeout(again, Math.min(8000, 500 * 2 ** (failed - 1))) : 0
    addEventListener('online', again)
    return () => {
      clearTimeout(id)
      removeEventListener('online', again)
    }
  }, [words, failed])
  // Read in IndoPak, its words are IndoPak too: an ayah at a time, so none is written in two hands (as Verses does).
  const indo = !!indoOf(useScript()) && !reading
  const [, setCome] = useState(0)
  const come = !indo || indoAsked(n)
  useEffect(() => {
    if (come) return
    let live = true
    void indoPage(n).then(() => live && setCome((x) => x + 1))
    return () => {
      live = false
    }
  }, [come, n])
  // The word being read stays in the middle of the screen.
  const at = current ?? (ayahNow ? `${ayahNow}:1` : null)
  useEffect(() => {
    const el = at ? root.current?.querySelector<HTMLElement>(`[data-k="${at}"]`) : null
    const box = root.current?.closest<HTMLElement>('.pg-page')
    if (!el || !box) return
    const [r, b] = [el.getBoundingClientRect(), box.getBoundingClientRect()]
    if (r.top < b.top + b.height * 0.22 || r.bottom > b.top + b.height * 0.7)
      bringTo(box, r.top - b.top - b.height * 0.32)
  }, [at, words, come])
  const box = useWordBox(root, current ? `[data-k="${current}"] > b` : null, [words, size, indo, come])
  if (!words || !come)
    return failed > 2 || (failed && !navigator.onLine) ? (
      <p className="tv-missing" role="alert">
        {navigator.onLine ? t('The words of this page did not load.') : t('Words and their meanings need the internet.')}{' '}
        <button className="press" onClick={() => setTries((x) => x + 1)}>
          {t('Try again')}
        </button>
      </p>
    ) : (
      <div className="wv wv-wait" role="status" aria-label={t('Loading the page')} />
    )
  const ayahs: GlossWord[][] = []
  for (const w of words) (ayahs.length && ayahs[ayahs.length - 1][0].s === w.s && ayahs[ayahs.length - 1][0].a === w.a ? ayahs[ayahs.length - 1] : (ayahs.push([]), ayahs[ayahs.length - 1])).push(w)
  const tone = dim ? 'dark' : 'light'
  const stage = stagesFrom(trail, current)
  const on = !!current || !!ayahNow
  return (
    <div className="wv" ref={root} style={{ ['--vs' as string]: `${size}px`, fontFamily: `'${reading ? readingFamily(reading) : familyOf('v4', n)}'` }}>
      <Cursor at={box} />
      {ayahs.map((ws) => {
        const { s, a } = ws[0]
        const own = indo && ws.every((w) => !w.k || indoWords.has(w.k))
        const pause = own && indoWords.get(`${s}:${a}`)
        return (
          <section key={`${s}:${a}`} data-ayah={`${s}:${a}`} aria-label={`${meta(s).nameEn} ${a}`}>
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
                    <span key={i} className="wv-n" role="img" aria-label={t('Ayah {n}', { n: a })} style={{ fontPalette: paletteOf(n, tajweed, tone, ink, bg) }}>
                      {w.g}
                      {pause && <b aria-hidden="true">{pause}</b>}
                    </span>
                  )
                const mark = marks[w.k]
                const hidden = !!shown && !shown.has(w.k)
                const markInk = mark && mark !== 'next' ? MARK_INK[tone][mark] : null
                const read = stage(w.k) === 'read' || (!!ayahNow && w.k.startsWith(`${ayahNow}:`))
                const tint = markInk ?? (read ? readInkOf(tone) : null)
                return (
                  <button
                    key={i}
                    type="button"
                    tabIndex={onWord ? 0 : -1}
                    data-k={w.k}
                    data-t={w.t}
                    className={`wv-w${w.k === current ? ' on' : ''}${mark ? ` rp-${mark}` : ''}${hidden ? ' rp-hidden' : ''}${stage(w.k) === 'ahead' && !hidden ? ' wv-ahead' : ''}`}
                    onClick={onWord ? () => onWord(w.k!) : undefined}
                  >
                    <b aria-label={w.t} style={{ ...((reading || own) && { color: tint ?? ink }), ...(own && { fontFamily: "'qf-indopak'" }), fontPalette: paletteOf(n, (tajweed || on) && !markInk, tone, tint ?? ink, bg, on) }}>
                      {own ? <Indo g={indoWords.get(w.k) ?? ''} /> : w.g}
                    </b>
                    {w.m && (
                      <small dir="auto" lang={w.lang}>
                        {w.m}
                      </small>
                    )}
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
