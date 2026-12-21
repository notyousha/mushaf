import { useEffect, useMemo, useState } from 'react'
import { ReciteModes } from '../ReciteModes'
import divisions from '../../../data/divisions.json'
import { surahPage } from '../../mushaf/divisions'
import { arabicDigits } from '../../catalog/mosques'
import { loadLayout, type Layout } from '../../mushaf/data'
import { Glass } from '../glass'
import { Chevron, MicIcon, meta } from './common'

type Ayah = { s: number; a: number; page: number; text: string }
type Range = 'surah' | 'juz' | 'all'
const JUZ = (divisions as { juz: { n: number; page: number }[] }).juz
const ROUND = 10

/** Every ayah with its words, joined from the printed layout: the only Quran text the app ships. */
function ayahsOf(layout: Layout): Ayah[] {
  const map = new Map<string, Ayah>()
  layout.pages.forEach((lines, i) => {
    for (const l of lines)
      for (const [t, k] of l.w) {
        if (!k) continue
        const [s, a] = k.split(':').map(Number)
        const id = `${s}:${a}`
        const hit = map.get(id)
        if (hit) hit.text += ' ' + t
        else map.set(id, { s, a, page: i + 1, text: t })
      }
  })
  return [...map.values()]
}

const juzOf = (page: number) => [...JUZ].reverse().find((j) => j.page <= page)!

export function Challenge({ surah }: { surah: number }) {
  const [layout, setLayout] = useState<Layout | null>(null)
  const [range, setRange] = useState<Range>('surah')
  const [q, setQ] = useState<Ayah | null>(null)
  const [n, setN] = useState(1)
  const [known, setKnown] = useState(0)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    void loadLayout().then(setLayout)
  }, [])
  const all = useMemo(() => (layout ? ayahsOf(layout) : []), [layout])
  const startPage = all.find((x) => x.s === surah)?.page ?? 1
  const juz = juzOf(startPage)

  const pool = useMemo(() => {
    const lastAyah = new Map<number, number>()
    for (const x of all) lastAyah.set(x.s, Math.max(lastAyah.get(x.s) ?? 0, x.a))
    // From the middle: not the first two or last two ayahs of a surah long enough to have a middle.
    const middle = all.filter((x) => (lastAyah.get(x.s)! < 6 ? true : x.a > 2 && x.a <= lastAyah.get(x.s)! - 2))
    if (range === 'surah') return middle.filter((x) => x.s === surah)
    if (range === 'juz') {
      const end = JUZ.find((j) => j.n === juz.n + 1)?.page ?? 605
      return middle.filter((x) => x.page >= juz.page && x.page < end)
    }
    return middle
  }, [all, range, surah, juz])

  const pick = () => {
    if (!pool.length) return setQ(null)
    let next = pool[Math.floor(Math.random() * pool.length)]
    if (pool.length > 1 && q && next.s === q.s && next.a === q.a) next = pool[(pool.indexOf(next) + 1) % pool.length]
    setQ(next)
    setShown(false)
  }
  useEffect(pick, [pool])

  const rate = (knewIt: boolean) => {
    if (knewIt) setKnown(known + 1)
    if (n >= ROUND) return setN(ROUND + 1)
    setN(n + 1)
    pick()
  }
  const restart = () => {
    setN(1)
    setKnown(0)
    pick()
  }

  const labels: Record<Range, string> = { surah: meta(surah).nameEn, juz: `Juz ${juz?.n ?? 1}`, all: 'Whole Quran' }

  return (
    <div className="ch">
      <div className="ch-head">
        <a className="tm-back" href="#/2">
          <Chevron />
          Home
        </a>
        <ReciteModes mode="challenge" page={surahPage(surah)} />
        <h1>Where does this sit?</h1>
        <div className="ch-chips" role="tablist" aria-label="Range">
          {(['surah', 'juz', 'all'] as Range[]).map((r) => (
            <button key={r} role="tab" aria-selected={range === r} className={`ch-chip press${range === r ? ' on' : ''}`} onClick={() => setRange(r)}>
              {labels[r]}
            </button>
          ))}
        </div>
      </div>

      <Glass radius={30} className="ch-card">
        {n > ROUND ? (
          <>
            <p className="ch-done">
              {known} of {ROUND} known without stumbling.
            </p>
            <button className="ch-again press" onClick={restart}>
              Another round
            </button>
          </>
        ) : (
          q && (
            <>
              <div className="ch-meta">
                <span>
                  Question {n} of {ROUND}
                </span>
                <span>Picked at random from the middle</span>
              </div>
              <p className="ch-ayah" dir="rtl">
                {q.text} <span className="ch-num">{arabicDigits(q.a)}</span>
              </p>
              <div className="ch-rule" />
              {!shown ? (
                <p className="ch-ask">Recite what comes next, then name the surah and ayah.</p>
              ) : (
                <>
                  <p className="ch-ask">
                    {meta(q.s).nameEn}, ayah {q.a}, on page {q.page}. How did you do?
                  </p>
                  <div className="ch-rate">
                    <button className="press" onClick={() => rate(false)}>
                      Stumbled
                    </button>
                    <button className="press" onClick={() => rate(false)}>
                      Hesitated
                    </button>
                    <button className="press on" onClick={() => rate(true)}>
                      Knew it
                    </button>
                  </div>
                </>
              )}
            </>
          )
        )}
      </Glass>

      {n <= ROUND && q && (
        <div className="ch-actions">
          <a className="g g-B ch-recite press" href={`#/2/recite/${q.page}`}>
            <MicIcon size={19} />
            Recite it
          </a>
          <button className="ch-show press" onClick={() => setShown(true)} disabled={shown}>
            Show where
          </button>
        </div>
      )}
    </div>
  )
}
