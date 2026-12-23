import { useEffect } from 'react'
import { t } from './words'
import { lsKey } from '../storage/ns'

/** Reading, reciting, reciting from memory and being tested: one control, in the same place on each. */
export type ReciteMode = 'recite' | 'hifz' | 'challenge'
const KEY = lsKey('v2-recite-mode')

const hrefOf = (m: ReciteMode | 'mushaf', page: number) => (m === 'challenge' ? '#/2/challenge' : `#/2/${m}/${page}`)
/** Where the dock's Recite tab goes: the last mode, at this page. */
export const reciteHref = (page: number) => {
  const m = localStorage.getItem(KEY)
  return hrefOf(m === 'hifz' || m === 'challenge' ? m : 'recite', page)
}

/** Remembers the mode, for the dock's Recite tab. */
export const noteMode = (m: ReciteMode) => localStorage.setItem(KEY, m)

const LABEL = { mushaf: 'Read', recite: 'Recite', hifz: 'Hifz', challenge: 'Exam' } as const

export function ReciteModes({ mode, page }: { mode: ReciteMode; page: number }) {
  useEffect(() => noteMode(mode), [mode])
  return (
    <nav className="rm-seg" aria-label="Mode">
      {(['mushaf', 'recite', 'hifz', 'challenge'] as const).map((m) => (
        <a key={m} className={`press${m === mode ? ' on' : ''}`} href={hrefOf(m, page)} aria-current={m === mode ? 'page' : undefined}>
          {t(LABEL[m])}
        </a>
      ))}
    </nav>
  )
}
