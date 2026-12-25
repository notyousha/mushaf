import { useEffect, useState } from 'react'
import { SizeRange } from './GlassRange'
import { Sheet } from './Sheet'
import { meta } from './screens/common'
import { TAFSIRS, creditOf, loadTafsir, setTafsir, useTafsir, type Passage } from './tafsir'
import { MEANING_SIZES, setReader, useReader } from './readerPrefs'
import { LANGS2, t, useLang } from './words'

/** What the scholars say of one ayah, with the ayah itself above it; Previous and Next go on through the surah. */
export function TafsirSheet({ s, a: first, textOf, onClose }: { s: number; a: number; textOf: (a: number) => string; onClose: () => void }) {
  const lang = useLang()
  const x = useTafsir(lang)
  const { meaningSize } = useReader()
  const [a, setA] = useState(first)
  const [got, setGot] = useState<Passage | 'failed' | null>(null)
  const [again, setAgain] = useState(0)
  useEffect(() => {
    let live = true
    setGot(null)
    loadTafsir(x, s, a).then(
      (p) => live && setGot(p),
      () => live && setGot('failed'),
    )
    return () => {
      live = false
    }
  }, [x, s, a, again])
  const last = meta(s).ayahs
  const from = got && got !== 'failed' ? got.from : a
  const to = got && got !== 'failed' ? got.to : a
  return (
    <Sheet label={t('Tafsir')} onClose={onClose}>
      <h2 className="h-h2">
        {meta(s).nameEn} {s}:{a}
      </h2>
      <p className="tf-ayah" dir="rtl" lang="ar">
        {textOf(a)}
      </p>
      <select className="tf-pick" aria-label={t('Tafsir')} value={x.id} onChange={(e) => setTafsir(e.target.value)}>
        {LANGS2.map((l) => (
          <optgroup key={l.code} label={l.label}>
            {TAFSIRS.filter((y) => y.lang === l.code).map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="tf-size">
        <SizeRange label={t('Translation and Tafsir Size')} sizes={MEANING_SIZES} value={meaningSize} onChange={(n) => setReader({ meaningSize: n })} />
      </div>
      <div className="tf-text" lang={x.lang} dir={x.lang === 'ar' || x.lang === 'ur' ? 'rtl' : 'ltr'} aria-busy={!got}>
        {!got && <span className="st-skel" role="status" aria-label={t('Checking')} />}
        {got === 'failed' && (
          <p role="alert" lang={lang} dir="auto">
            {t('This tafsir needs the internet the first time.')}{' '}
            <button className="press" onClick={() => setAgain(again + 1)}>
              {t('Try again')}
            </button>
          </p>
        )}
        {got && got !== 'failed' && (
          <>
            {to > from && (
              <p className="tf-span" lang={lang} dir="auto">
                {t('On ayahs {from} to {to}', { from, to })}
              </p>
            )}
            {got.parts.length ? got.parts.map((p, i) => (p.head ? <h3 key={i}>{p.text}</h3> : <p key={i}>{p.text}</p>)) : <p lang={lang} dir="auto">{t('This tafsir says nothing on this ayah.')}</p>}
          </>
        )}
      </div>
      <p className="tf-by" dir="auto">
        {x.name} · {x.by} · {creditOf(x)}
      </p>
      <div className="tf-turn">
        <button className="press" disabled={from <= 1} onClick={() => setA(from - 1)}>
          {t('Previous ayah')}
        </button>
        <button className="press" disabled={to >= last} onClick={() => setA(to + 1)}>
          {t('Next ayah')}
        </button>
      </div>
    </Sheet>
  )
}
