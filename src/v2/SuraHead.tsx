import { useEffect, useState } from 'react'
import { meta } from './screens/common'
import { bismillahOf, familyOf, namesFont, paletteOf, type QfWord } from './qf'

/** A surah's opening in the scrolling views: its name as the printed mushaf writes it, and the basmala beneath. */
export function SuraHead({ n, ink, bg, dim }: { n: number; ink: string; bg: string; dim: boolean }) {
  const [bism, setBism] = useState<QfWord[]>([])
  const has = n !== 1 && n !== 9
  useEffect(() => {
    if (!has) return
    let live = true
    void bismillahOf('v4').then(
      (w) => live && setBism(w),
      () => {},
    )
    return () => {
      live = false
    }
  }, [has])
  return (
    <span className="sura-head">
      <span className="sura-name" dir="rtl" role="img" aria-label={`Surah ${meta(n).nameEn}`} style={{ fontFamily: `'${namesFont()}'` }}>
        <i translate="no">surah</i>
        <i translate="no">{String(n).padStart(3, '0')}</i>
      </span>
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
