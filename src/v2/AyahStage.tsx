import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { lastAtOrBefore } from './follow'
import { playTime } from './playTime'
import { calm } from './spring'
import type { Player } from './screens/common'

export type Verses = [number, number[]][]

/** The ayah sounding at `ms`: the last whose first word has started. */
export const ayahAt = (verses: Verses, ms: number) => {
  let a = 0
  for (const [n, starts] of verses) if (starts[0] <= ms && n > a) a = n
  return a
}
export const startOf = (verses: Verses, a: number) => verses.find(([n]) => n === a)?.[1][0] ?? null
/** A recording opens up to a quarter of a second before the place asked for (exact.ts): until then, it is at the word asked for. */
export const settled = (ms: number, asked: number) => (ms < asked && asked - ms < 400 ? asked : ms)
/** The word sounding in an ayah, from nought; -1 where its words are not timed one for one (then none is lit). */
export const wordAt = (starts: number[] | undefined, count: number, ms: number) => (starts && starts.length === count && count > 1 ? lastAtOrBefore(starts, ms) : -1)

/**
 * The ayah stage, where this recording is timed for this surah: the previous ayah fading upward, the current one
 * large, the next waiting dimmed below. Where its words are timed each lights as it is recited, and a tap on a word plays
 * from it; else a tap plays from the ayah. `words` is the recited reading's own text by ayah, never typed.
 */
export function AyahStage({ player, verses, byWord, words, family, meaning, bare, onSeek }: { player: Pick<Player, 'clock' | 'playing'>; verses: Verses; byWord: boolean; words: string[][]; family?: string; meaning?: string[] | null; bare?: boolean; onSeek: (s: number) => void }) {
  const { clock, playing } = player
  const [a, setA] = useState(() => ayahAt(verses, clock() * 1000))
  const stage = useRef<HTMLDivElement>(null)
  // While the basmalah is said, or the sound is on its way, the first ayah is there already, waiting.
  const first = a || (verses[0]?.[0] ?? 0)
  const said = meaning?.[first - 1]
  // The whole ayah always shows. One too long for the stage has it to itself, then in smaller letters down to 18 px;
  // past that it scrolls with the reciter.
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => {
      const cur = el.querySelector<HTMLElement>('.cur .pl-ayah-text')
      if (!cur) return
      const over = () => el.scrollHeight > el.clientHeight + 1
      el.classList.remove('alone')
      cur.style.fontSize = ''
      if (over()) el.classList.add('alone')
      for (let px = parseFloat(getComputedStyle(cur).fontSize); over() && px > 18; ) cur.style.fontSize = `${(px = Math.max(18, px - 2))}px`
    }
    fit()
    document.fonts?.addEventListener?.('loadingdone', fit)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', fit)
    }
  }, [a, words, family, bare])
  // The word is set on the page itself at each frame: a word a third of a second is no reason to draw the player again.
  useLayoutEffect(() => {
    const starts = byWord ? verses.find(([n]) => n === a)?.[1] : undefined
    const from = startOf(verses, a)
    const next = startOf(verses, a + 1)
    let shown = -2
    let line = -1
    const look = () => {
      const ms = clock() * 1000
      const now = ayahAt(verses, ms)
      if (now !== a) return setA(now)
      const el = stage.current
      const spans = el?.querySelectorAll<HTMLElement>('.cur [data-w]')
      if (!el || !spans) return
      if (!now && shown !== -3) {
        shown = -3
        el.dataset.by = 'ayah'
        spans.forEach((s) => (s.dataset.is = 'soon'))
      }
      if (from === null) return
      const w = wordAt(starts, spans.length, ms)
      const to = next ?? playTime().d * 1000
      const extra = el.scrollHeight - el.clientHeight
      if (w !== shown) {
        shown = w
        el.dataset.by = w >= 0 ? 'word' : 'ayah'
        spans.forEach((s, i) => {
          const is = w < 0 ? '' : i < w ? 'read' : i === w ? 'on' : 'soon'
          if (s.dataset.is !== is) s.dataset.is = is
        })
      }
      if (extra <= 1) return
      // The line being read near the middle; by the ayah's share of time where its words are not timed.
      const at = w >= 0 ? spans[w].offsetTop + spans[w].offsetHeight / 2 : to > from ? Math.round((((ms - from) / (to - from)) * el.scrollHeight) / 40) * 40 : 0
      if (Math.abs(at - line) < 8) return
      line = at
      el.scrollTo({ top: Math.min(extra, Math.max(0, at - el.clientHeight / 2)), behavior: calm() ? 'auto' : 'smooth' })
    }
    look()
    if (!playing) {
      // Paused, the place changes only by a seek.
      const id = setInterval(look, 200)
      return () => clearInterval(id)
    }
    let raf = requestAnimationFrame(function tick() {
      look()
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [a, verses, byWord, words, clock, playing])
  // Not returned: in Chrome a scroll now gives a promise, which React would call as the clean-up, and the player fell.
  useEffect(() => void stage.current?.scrollTo({ top: 0 }), [a])
  if (!first) return null
  const row = (n: number, cls: string) => {
    const text = words[n - 1]
    const at = startOf(verses, n)
    if (!text?.length || at === null) return null
    const starts = byWord ? verses.find(([v]) => v === n)?.[1] : undefined
    const tap = (e: MouseEvent) => {
      const w = Number((e.target as Element).closest<HTMLElement>('[data-w]')?.dataset.w ?? 0)
      onSeek(((cls === 'cur' && starts?.length === text.length ? starts[w] : at) ?? at) / 1000 + 0.02)
    }
    return (
      <button key={n} className={`pl-ayah-line ${cls}`} onClick={tap} aria-label={`Play from ayah ${n}`}>
        <span className="pl-ayah-text" dir="rtl" lang="ar" translate="no" style={family ? { fontFamily: family } : undefined}>
          {cls === 'cur'
            ? text.flatMap((w, i) => [
                i ? ' ' : '',
                <span key={i} data-w={i}>
                  {w}
                </span>,
              ])
            : text.join(' ')}
        </span>
      </button>
    )
  }
  return (
    <>
      <div className="pl-ayah" aria-live="off" ref={stage}>
        {row(first - 1, 'prev')}
        {row(first, 'cur')}
        {row(first + 1, 'next')}
      </div>
      {said && (
        <p className="pl-said" key={first} dir="auto">
          {said}
        </p>
      )}
    </>
  )
}
