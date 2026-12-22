import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import lineGaps from '../../data/line-gaps.json'
import surahMeta from '../../data/surahs.json'
import type { Line } from '../mushaf/data'
import { rubs, sajdas } from '../mushaf/divisions'
import './reading.css'

/** `next`: the word the engine expects next, a faint cue, never a claim that it was said. */
export type Mark = 'mistake' | 'harakat' | 'tajweed' | 'unsure' | 'next'

type Props = {
  page: Line[]
  /** Words of 1:1, for the basmala lines. Taken from the layout, never typed. */
  basmala: string[]
  /** The word the bubble sits on, as "s:a:w". */
  current?: string | null
  marks?: Record<string, Mark>
  /** Hidden mode: only these words are visible; the rest keep their place, invisible. */
  shown?: Set<string> | null
  onWord?: (key: string) => void
  /** Light ink on a dark page, for hidden mode. */
  night?: boolean
  /** Text size in px; rows are LINE_EM times it apart, with a little more where two rows' harakat would meet. */
  base?: number
  /** Following a live voice: the bubble keeps up with speech instead of gliding at reading pace. */
  quick?: boolean
  /** Changes when the reader sends the audio to another word: the bubble jumps there instead of gliding. */
  leap?: number
  /**
   * Where the reading began on this page. With `current`, words from here up to the bubble
   * are coloured as read, the bubble's word keeps full ink, and every other word greys.
   */
  trail?: string | null
  /** The ayah being recited ("s:a"), for a recitation timed per ayah: its words take the following colour. */
  ayahNow?: string | null
}

const META = surahMeta as { surah: number; name: string }[]
const BASE = 20 // px, matches --t-quran
const GAP = 6 // minimum px between words, so harakat never touch
/*
 * A zero-width non-joiner after each word. In 5,842 words (ٱللَّهُ, عَلَىٰ, وَلَهُۥٓ...) the first glyph WebKit
 * draws is a mark with a large vertical offset, and WebKit carried that offset to the whole word, which
 * dropped below the line. With the ZWNJ the first glyph has no offset. It joins nothing at a word's end,
 * Chromium draws the same either way (public/lab-offsets.html), and copying strips it (onCopy below).
 */
const END = '\u200c'
/** Where each quarter-hizb begins, by its first word, and the ayahs of prostration. */
const RUB_AT = new Map(rubs.map((r) => [`${r.start}:1`, r]))
const SAJDAH = new Set(sajdas.map((s) => s.key))
const arabicNum = (n: number) => n.toLocaleString('ar-EG')
const QUARTER = ['', '¼', '½', '¾']
const NO_MARKS: Record<string, Mark> = {}
/*
 * Rows sit 2.5em apart: Amiri Quran draws its marks high and low, and at the old 2.1em one row pair in
 * five touched (shaped and measured over all 604 pages, scripts/line-gaps.py). The 2.4% that would
 * still touch at 2.5em get their own extra room from data/line-gaps.json, keyed by the page's first word.
 */
export const LINE_EM = lineGaps.line
const GAPS = lineGaps.gaps as Record<string, Record<string, number>>
// The surah band's cartouche: the name's room, as a share of the band's width (its straight inner run, 0.41).
const CARTOUCHE = 0.4

type Row =
  | { n: number; kind: 'header'; surah: number }
  | { n: number; kind: 'basmala' }
  | { n: number; kind: 'text'; w: Line['w'] }

/**
 * The lines the layout leaves out are surah headers and basmalas. Pages 1 and 2 end at line 8, with nothing under them.
 * Where a page ends at line 14, line 15 is the next surah's header, and its basmala opens the page after.
 */
function rows(page: Line[]): Row[] {
  const byN = new Map(page.map((l) => [l.n, l]))
  const out: Row[] = []
  const end = page[page.length - 1]?.n ?? 0
  for (let n = 1; n <= (end < 14 ? end : 15); n++) {
    const l = byN.get(n)
    if (l) {
      out.push({ n, kind: 'text', w: l.w })
      continue
    }
    const next = page.find((x) => x.n > n && x.w.some((w) => w[1]))
    const of = (x: Line) => Number(x.w.find((w) => w[1])![1]!.split(':')[0])
    const surah = next ? of(next) : of(page.filter((x) => x.w.some((w) => w[1])).at(-1)!) + 1
    const prev = out[out.length - 1]
    // Al-Fatiha's basmala is its first ayah and At-Tawba has none: on those a lone first line is the header.
    const carried = n === 1 && byN.has(2) && surah !== 1 && surah !== 9
    out.push(carried || prev?.kind === 'header' ? { n, kind: 'basmala' } : { n, kind: 'header', surah })
  }
  return out
}

let measureCtx: CanvasRenderingContext2D | null = null

/** Memoised: during playback the page re-renders only when the word or ayah being followed changes, not on every clock tick. */
export const ReadingPage = memo(function ReadingPage({ page, basmala, current, marks = NO_MARKS, shown = null, onWord, night = false, base = BASE, quick = false, leap = 0, trail = null, ayahNow = null }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const leapSeen = useRef({ leap: 0, from: null as string | null, at: 0, pending: false })
  const order = useMemo(() => new Map(page.flatMap((l) => l.w.map((w) => w[1])).filter((k): k is string => !!k).map((k, i) => [k, i])), [page])
  const from = trail && current ? order.get(trail) : undefined
  const to = current ? order.get(current) : undefined
  const stage = (k: string) => {
    if (from === undefined || to === undefined) return ''
    const i = order.get(k)!
    return i === to ? ' rp-now' : i >= from && i < to ? ' rp-read' : ' rp-ahead'
  }
  const LINE = Math.round(base * LINE_EM)
  const first = page.flatMap((l) => l.w).find((w) => w[1])?.[1]
  const room = (first && GAPS[first]) || {}
  const above = (n: number) => (room[n] ? Math.round(room[n] * base) : undefined)
  const [fit, setFit] = useState<Record<number, number>>({})
  const [bubble, setBubble] = useState<{ x: number; y: number; w: number; h: number; jump: number; jumped: boolean } | null>(null)
  const [fontsReady, setFontsReady] = useState(false)

  useLayoutEffect(() => {
    let live = true
    void (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => live && setFontsReady(true))
    return () => {
      live = false
    }
  }, [])

  // Justified lines that cannot fit with the minimum gap step their size down, line by line.
  useLayoutEffect(() => {
    if (!fontsReady || !root.current) return
    const next: Record<number, number> = {}
    root.current.querySelectorAll<HTMLElement>('[data-line]').forEach((line) => {
      const kids = [...line.querySelectorAll<HTMLElement>('[data-w]')]
      if (kids.length < 2) return
      const size = parseFloat(getComputedStyle(line).fontSize)
      const need = kids.reduce((s, c) => s + c.offsetWidth, 0) + GAP * (kids.length - 1)
      if (need > line.clientWidth) next[Number(line.dataset.line)] = Math.floor(((size * line.clientWidth) / need) * 10) / 10
    })
    if (Object.keys(next).length) setFit((f) => ({ ...f, ...next }))
  }, [fontsReady, page, base])

  // The bubble is sized from the word's ink (canvas text metrics) and centred on it.
  useLayoutEffect(() => {
    if (!fontsReady || !current || !root.current) {
      setBubble(null)
      return
    }
    const el = root.current.querySelector<HTMLElement>(`[data-k="${current}"]`)
    if (!el) return setBubble(null)
    const fs = parseFloat(getComputedStyle(el).fontSize)
    measureCtx ??= document.createElement('canvas').getContext('2d')
    const ctx = measureCtx!
    ctx.font = `${fs}px "Amiri Quran"`
    const m = ctx.measureText(el.textContent ?? '')
    const fa = m.fontBoundingBoxAscent || fs * 1.1
    const fd = m.fontBoundingBoxDescent || fs * 0.6
    const baseline = (el.offsetHeight - (fa + fd)) / 2 + fa
    const up = m.actualBoundingBoxAscent
    const down = m.actualBoundingBoxDescent
    const h = Math.round(Math.max(up + down, fs * 1.25) + 10)
    const w = Math.round(Math.max((m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || 0), el.offsetWidth) + 16)
    // Offsets summed up to the page: each line is itself positioned (for its margin marks), so a word's own offsetTop is within its line.
    let left = 0
    let top = 0
    for (let n: HTMLElement | null = el; n && n !== root.current; n = n.offsetParent as HTMLElement | null) {
      left += n.offsetLeft
      top += n.offsetTop
    }
    const midY = top + baseline - (up - down) / 2
    const x = Math.round(left + el.offsetWidth / 2 - w / 2)
    const y = Math.round(midY - h / 2)
    // A different line means a jump: the bubble reappears there rather than sliding back across.
    // Only the move that changes line skips the glide; the next word on the new line glides again.
    // A leap is noted when it is asked for, and used on the first change of word after it (the seek takes a
    // frame to show), within a second.
    const L = leapSeen.current
    if (L.leap !== leap) Object.assign(L, { leap, from: current, at: performance.now(), pending: true })
    const leapt = L.pending && current !== L.from && performance.now() - L.at < 1000
    if (leapt || performance.now() - L.at >= 1000) L.pending = false
    setBubble((b) => {
      const jumped = !!b && (leapt || Math.abs(b.y - y) > LINE / 2)
      return { x, y, w, h, jump: jumped ? b!.jump + 1 : (b?.jump ?? 0), jumped }
    })
  }, [current, fontsReady, fit, page, base, leap])

  // A long surah name (al-Mutaffifin is ~7.8em) would run past the cartouche on a phone: scale it down to fit.
  useLayoutEffect(() => {
    if (!fontsReady || !root.current) return
    measureCtx ??= document.createElement('canvas').getContext('2d')
    const ctx = measureCtx
    for (const span of root.current.querySelectorAll<HTMLElement>('.rp-header span')) {
      span.style.fontSize = ''
      span.style.transform = ''
      const band = span.parentElement!
      const fs = parseFloat(getComputedStyle(span).fontSize)
      // Wide enough for the cartouche's straight run...
      let k = Math.min(1, (band.clientWidth * CARTOUCHE) / span.offsetWidth)
      if (!ctx) {
        if (k < 1) span.style.fontSize = `${Math.floor(fs * k * 10) / 10}px`
        continue
      }
      ctx.font = `${fs}px "Amiri Quran"`
      const m = ctx.measureText(span.textContent ?? '')
      const ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
      // ...and short enough that the harakat stay 3px clear of its lines: the inner cartouche is 33/60 of the band.
      const inner = (band.clientHeight - 4) * (33 / 60) - 6
      if (ink > 0) k = Math.min(k, inner / ink)
      const size = Math.floor(fs * k * 10) / 10
      if (size < fs) span.style.fontSize = `${size}px`
      // Centre the ink, marks included, on the band's middle (the line box centres the font's ascent and descent instead).
      const A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent
      if (A && D) span.style.transform = `translateY(${(((D - A) / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2) * (size / fs)).toFixed(1)}px)`
    }
  }, [fontsReady, page, base])

  return (
    <div
      className={`rp${night ? ' rp-night' : ''}${quick ? ' rp-quick' : ''}`}
      ref={root}
      onCopy={(e) => {
        const text = window.getSelection()?.toString() ?? ''
        if (!text.includes(END)) return
        e.preventDefault()
        e.clipboardData.setData('text/plain', text.replaceAll(END, ''))
      }}
    >
      <div
        key={bubble?.jump ?? 0}
        className={`bubble${bubble?.jumped ? ' jump' : ''}`}
        aria-hidden="true"
        style={bubble ? { opacity: 1, width: bubble.w, height: bubble.h, transform: `translate(${bubble.x}px, ${bubble.y}px)` } : { opacity: 0 }}
      />
      {rows(page).map((r) => {
        const size = Math.min(fit[r.n] ?? base, base)
        if (r.kind === 'header')
          return (
            <div key={r.n} className="rp-line rp-header" data-line={r.n} style={{ height: LINE, marginTop: above(r.n) }} dir="rtl">
              <span>سورة {META.find((s) => s.surah === r.surah)?.name ?? ''}</span>
            </div>
          )
        const words = r.kind === 'basmala' ? basmala.map((t) => [t] as [string]) : r.w
        const short = r.kind === 'basmala' || words.length < 5
        return (
          <div
            key={r.n}
            className={`rp-line${short ? ' rp-short' : ''}${shown && r.kind === 'text' ? ' rp-ruled' : ''}`}
            data-line={r.n}
            data-now={(r.kind === 'text' && r.w.some((w) => w[1] && (w[1] === current || (ayahNow && w[1].startsWith(`${ayahNow}:`))))) || undefined}
            style={{ height: LINE, lineHeight: `${LINE}px`, fontSize: size, marginTop: above(r.n) }}
            dir="rtl"
          >
            {(() => {
              // The margin, as in a printed mushaf: ۞ where a quarter of a hizb begins, ۩ beside an ayah of prostration.
              const rub = r.kind === 'text' ? r.w.map((w) => w[1] && RUB_AT.get(w[1])).find(Boolean) : undefined
              const sajdah = r.kind === 'text' && r.w.some((w) => w[1] && SAJDAH.has(w[1].slice(0, w[1].lastIndexOf(':'))))
              if (!rub && !sajdah) return null
              const q = rub ? (rub.n - 1) % 4 : 0
              return (
                <span className="rp-margin" aria-label={rub ? (q ? `${QUARTER[q]} of hizb ${rub.hizb}` : `Hizb ${rub.hizb}`) : 'Sajdah'}>
                  {rub && (
                    <>
                      ۞<small>{q ? QUARTER[q] : arabicNum(rub.hizb)}</small>
                    </>
                  )}
                  {sajdah && <span className="rp-sajdah-mark">۩</span>}
                </span>
              )
            })()}
            {words.map(([t, k], i) => {
              if (!k) {
                const marker = /^[٠-٩]+$/.test(t)
                return (
                  <span key={i} data-w className={marker ? `rp-marker${t.length > 2 ? ' rp-m3' : ''}` : 'rp-plain'}>
                    {marker ? t : t + END}
                  </span>
                )
              }
              const hidden = shown ? !shown.has(k) : false
              const mark = marks[k]
              return (
                <span
                  key={k}
                  data-w
                  data-k={k}
                  className={`rp-word${mark && mark !== 'next' ? ` rp-${mark}` : stage(k)}${mark === 'next' ? ' rp-next' : ''}${ayahNow && k.startsWith(`${ayahNow}:`) ? ' rp-ayah-now' : ''}${SAJDAH.has(k.slice(0, k.lastIndexOf(':'))) ? ' rp-sajdah' : ''}${shown ? (hidden ? ' rp-hidden' : ' rp-shown') : ''}`}
                  onClick={onWord ? () => onWord(k) : undefined}
                >
                  {t + END}
                </span>
              )
            })}
          </div>
        )
      })}
    </div>
  )
})
