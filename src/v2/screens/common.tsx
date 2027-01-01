import { t } from '../words'
import { isNativeShell } from '../../native/shell'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { PLACES, ceOf, type Place } from '../../catalog/mosques'
import { surahMeta } from '../../catalog/load'
import type { Reciter, SurahView } from '../../catalog/types'
import { goBack } from '../nav'
import { Glass } from '../glass'
import { calm } from '../spring'

export type Now = { reciter: Reciter; view: SurahView }

export type Player = {
  now: Now | null
  playing: boolean
  /** The audio's position in seconds, read now. Stable identity. To draw it, `usePlayTime`. */
  clock: () => number
  /** The released surahs either side of the one playing, by this reciter. */
  /** Surahs asked for next, before the order goes on. */
  asked: number[]
  setAsked: (surahs: number[]) => void
  near: { prev: { surah: number; name: string } | null; next: { surah: number; name: string } | null }
  error: string
  play: (r: Reciter, surah: number, startAt?: number) => Promise<void>
  toggle: () => void
  seek: (s: number) => void
  rate: number
  setRate: (r: number) => void
  loop: boolean
  setLoop: (on: boolean) => void
  /** Stop at the end of this surah, or at a time (ms since epoch), with the minutes chosen. */
  sleep: Sleep
  setSleep: (s: Sleep) => void
}
export type Sleep = { kind: 'surah' } | { kind: 'time'; min: number; until: number } | null

export const go = (path: string) => {
  location.hash = '#/2' + (path ? '/' + path : '')
}

export const placeOf = (id: string): Place | null => {
  const route = id.split('-')[0]
  return PLACES.find((p) => p.route === route)?.place ?? null
}
export const yearOf = (id: string) => Number(id.split('-')[1]) || null

/** The mosques, as Home names them. */
export const PLACE_NAME: Record<Place, string> = { makkah: 'Masjid Al Haram', madinah: 'Masjid An Nabawi' }
export const PLACE_SHORT: Record<Place, string> = { makkah: 'Makkah', madinah: 'Madinah' }

export const fmt = (s: number) => (isFinite(s) && s >= 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––')

export const meta = (n: number) => surahMeta.find((m) => m.surah === n)!

/**
 * A name as a heading: without vowel marks, as on a cover. Cairo has no glyph for the Uthmani sukun, so a marked name
 * fell back to another font halfway through a word. For titles only; Quran text is never passed through this.
 */
/** The menus are in Arabic letters, Urdu with them: a name is said once, in those letters. */
export const isArabic = () => ['ar', 'ur'].includes(document.documentElement.dataset.v2Lang ?? '')
/** What a surah's name means, for who does not know it from the name: in Arabic and Urdu, where it was revealed instead. */
export const glossOf = (m: { translation: string; revelation: string }) => (isArabic() ? m.revelation : m.translation)
export const plainAr = (s: string) => s.normalize('NFC').replace(/[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, '').replace(/\u0671/g, '\u0627')

/** An Arabic name that shrinks until it fits its box. The box's own width must not come from the name. */
export function FitAr({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const box = el?.parentElement
    if (!el || !box) return
    const fit = () => {
      el.style.fontSize = ''
      const cs = getComputedStyle(box)
      const room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const wide = el.scrollWidth
      if (room > 0 && wide > room) el.style.fontSize = `${(room / wide) * 0.98}em`
    }
    fit()
    void document.fonts?.ready.then(fit)
    // A font that arrives later is wider or narrower than its stand-in, and the box does not change to say so.
    document.fonts?.addEventListener?.('loadingdone', fit)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    ro?.observe(box)
    return () => {
      ro?.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', fit)
    }
  }, [text])
  return (
    <span ref={ref} className={`fit-ar${className ? ` ${className}` : ''}`} dir="rtl" lang="ar">
      {text}
    </span>
  )
}

/** "Badr Al-Turki · Makkah 1447" for the mini player; the imam of that surah where the year names one. */
export function whoOf(now: Now): string {
  const place = placeOf(now.reciter.id)
  if (!place) return now.reciter.nameEn
  return `${now.view.voiceEn ?? PLACE_NAME[place]} · ${PLACE_SHORT[place]} ${yearOf(now.reciter.id)}`
}


export const ceYear = (r: Reciter) => {
  const place = placeOf(r.id)
  const y = yearOf(r.id)
  return place && y ? ceOf(place, y) : null
}

export const Chevron = ({ dir = 'left' }: { dir?: 'left' | 'down' }) => (
  <svg className={dir === 'left' ? 'chev-back' : undefined} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'M14.5 5.5 8 12l6.5 6.5' : 'M6 9.5 12 15.5 18 9.5'} />
  </svg>
)
/** The App Store takes no betas (guideline 2.2), so the iPhone app says the same thing in plain words. */
export const canBeWrong = () => (isNativeShell() ? t('Mistake detection can be wrong.') : t('Mistake detection is still being tested and can be wrong.'))
/** Beside whatever judges a recitation: it can still be wrong. */
export const Beta = () => (
  <span className="beta" title={canBeWrong()}>
    {isNativeShell() ? t('Can be wrong') : t('Beta')}
  </span>
)
/** The way back at the top of a screen: to the screen before, or to `to` when this one was opened first. */
export function Back({ to = '#/2' }: { to?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLButtonElement>(null)
  // The screen's own title goes up under the glass and stands beside it, small; a tap on it goes back to the top.
  useEffect(() => {
    const b = box.current!
    let h: HTMLElement | null = null
    let on = false
    const see = () => {
      if (!h?.isConnected) h = b.closest('.sh-main')?.querySelector('h1') ?? null
      const now = scrollY > 8 && !!h && h.getBoundingClientRect().bottom < b.getBoundingClientRect().height + 12
      if (now === on) return
      on = now
      if (now) {
        // All of it but the badge, and of two names changing places the one that shows.
        const words = h!.cloneNode(true) as HTMLElement
        words.querySelectorAll('.beta, [aria-hidden="true"]').forEach((x) => x.remove())
        title.current!.textContent = words.textContent!.replace(/\s+/g, ' ').trim()
      }
      title.current!.tabIndex = now ? 0 : -1
      b.toggleAttribute('data-on', now)
    }
    addEventListener('scroll', see, { passive: true })
    see()
    return () => removeEventListener('scroll', see)
  }, [])
  return (
    <div className="bk" ref={box}>
      <div className="bk-bar">
        <Glass className="g-round bk-go" radius={22}>
          <a href={to} onClick={goBack} aria-label={t('Back')}>
            <Chevron />
          </a>
        </Glass>
        <button ref={title} className="bk-title" tabIndex={-1} onClick={() => scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' })} />
      </div>
    </div>
  )
}
export const PlayIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.7l-10-6.6A1 1 0 0 0 8 5.5z" />
  </svg>
)
export const PauseIcon = ({ size = 22, w = 4 }: { size?: number; w?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x={10.5 - w} y="5" width={w} height="14" rx="1.4" />
    <rect x="13.5" y="5" width={w} height="14" rx="1.4" />
  </svg>
)
export const SearchIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
)

export const ICONS = {
  Home: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z',
  Mushaf: 'M4 5.5c2.5-1.2 5.3-1.2 8 .5 2.7-1.7 5.5-1.7 8-.5V19c-2.5-1.2-5.3-1.2-8 .5-2.7-1.7-5.5-1.7-8-.5zM12 6v13.5',
  Recite: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  Hifz: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
  Library: 'M5 4v16M10 4v16M15 4.5l4 15',
  Listen: 'M4 16v-3.5a8 8 0 0 1 16 0V16M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z',
  // The Haramain: a pointed dome on its drum, its finial, and a minaret beside it (a lone dome read as a bell).
  Haramain: 'M3 20h18M5 20v-5h10v5M5.5 15c0-3 2.2-4.6 4.5-6.5 2.3 1.9 4.5 3.5 4.5 6.5M10 8.5V6.5M18.5 20V8M17.3 8h2.4M18.5 8l0-2.5',
}

/**
 * A name that wraps only between words: "Saud Ash-Shuraim" may break before
 * "Ash-Shuraim", never inside it at the hyphen.
 */
export const Name = ({ text }: { text: string }) => (
  <>
    {t(text).split(' ').map((w, i) => (
      <span key={i}>
        {i ? ' ' : ''}
        {w.includes('-') ? <span style={{ whiteSpace: 'nowrap' }}>{w}</span> : w}
      </span>
    ))}
  </>
)

/** "1 Ramadan", "2 Ramadans". */
export const ramadans = (n: number) => `${n} ${n === 1 ? 'Ramadan' : 'Ramadans'}`
