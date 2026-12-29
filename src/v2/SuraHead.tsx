import { useEffect, useState } from 'react'
import { meta } from './screens/common'
import { bismillahOf, familyOf, namesFont, paletteOf, type QfWord } from './qf'

/** The surah's name in the print's own drawing; where that font cannot come (no internet), in ordinary Arabic letters. */
export function SuraName({ n, className }: { n: number; className?: string }) {
  const [plain, setPlain] = useState(false)
  useEffect(() => {
    let live = true
    const look = () =>
      void document.fonts?.load(`40px '${namesFont()}'`, 'surah').then(
        (f) => live && setPlain(!f.length),
        () => live && setPlain(true),
      )
    look()
    addEventListener('online', look)
    return () => {
      live = false
      removeEventListener('online', look)
    }
  }, [])
  return (
    <span className={className} dir="rtl" role="img" aria-label={`Surah ${meta(n).nameEn}`} style={{ fontFamily: plain ? "'Amiri', serif" : `'${namesFont()}'` }}>
      {/* The font's own drawings: the word surah, and this one's name. */}
      <i translate="no">{plain ? 'سورة' : 'surah'}</i>
      <i translate="no">{plain ? meta(n).name : String(n).padStart(3, '0')}</i>
    </span>
  )
}

/** The basmala once it has come: a heading drawn again has its full height at once, so the scroll does not hop. */
let had: QfWord[] = []

/** A surah's opening in the scrolling views: its name as the printed mushaf writes it, and the basmala beneath. */
export function SuraHead({ n, ink, bg, dim }: { n: number; ink: string; bg: string; dim: boolean }) {
  const [bism, setBism] = useState(had)
  const has = n !== 1 && n !== 9
  useEffect(() => {
    if (!has) return
    let live = true
    void bismillahOf('v4').then(
      (w) => ((had = w), live && setBism(w)),
      () => {},
    )
    return () => {
      live = false
    }
  }, [has])
  return (
    <span className="sura-head">
      <SuraName n={n} className="sura-name" />
      {has && (
        <span className="sura-bism" dir="rtl" lang="ar" role="img" aria-label="Basmala" style={{ fontFamily: `'${familyOf('v4', 1)}'`, fontPalette: paletteOf(1, false, dim ? 'dark' : 'light', ink, bg) }}>
          {bism.map((w, i) => (
            <i key={i}>{w.g}</i>
          ))}
        </span>
      )}
    </span>
  )
}
