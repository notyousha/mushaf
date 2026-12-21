import { useEffect } from 'react'
import { lsKey } from '../storage/ns'

/** Recite, Hifz and the Challenge are one tab with three modes; the tab reopens the last one used. */
export type ReciteMode = 'recite' | 'hifz' | 'challenge'
const KEY = lsKey('v2-recite-mode')

const hrefOf = (m: ReciteMode, page: number) => (m === 'challenge' ? '#/2/challenge' : `#/2/${m}/${page}`)
/** Where the dock's Recite tab goes: the last mode, at this page. */
export const reciteHref = (page: number) => {
  const m = localStorage.getItem(KEY)
  return hrefOf(m === 'hifz' || m === 'challenge' ? m : 'recite', page)
}

const LABEL: Record<ReciteMode, string> = { recite: 'Recite', hifz: 'Hifz', challenge: 'Challenge' }

export function ReciteModes({ mode, page }: { mode: ReciteMode; page: number }) {
  useEffect(() => localStorage.setItem(KEY, mode), [mode])
  return (
    <nav className="rm-seg" aria-label="Recite mode">
      {(['recite', 'hifz', 'challenge'] as const).map((m) => (
        <a key={m} className={`press${m === mode ? ' on' : ''}`} href={hrefOf(m, page)} aria-current={m === mode ? 'page' : undefined}>
          {LABEL[m]}
        </a>
      ))}
    </nav>
  )
}
