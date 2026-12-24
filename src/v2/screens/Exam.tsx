import { useEffect, useMemo, useRef, useState } from 'react'
import divisions from '../../../data/divisions.json'
import surahMeta from '../../../data/surahs.json'
import { surahPage } from '../../mushaf/divisions'
import { loadLayout, type Layout } from '../../mushaf/data'
import { haptic } from '../../native/shell'
import { draw, examsTaken, markOf, recordExam, totalOf, type Question, type Result } from '../exam'
import { ListenPill } from '../ListenPill'
import { goBack } from '../nav'
import { finishedPages, markToday, recordRight, recordSlip } from '../practice'
import { ReciteModes } from '../ReciteModes'
import { useReader } from '../readerPrefs'
import { t } from '../words'
import { wrongSound } from '../sounds'
import { useRecitation } from '../useRecitation'
import { Verses, versesOf, type VerseAyah } from '../Verses'
import type { Mark } from '../ReadingPage'
import { passedOver, voiceMarks } from '../voiceMarks'
import { Beta, meta } from './common'
import '../reader.css'
import '../exam.css'

type Range = 'surah' | 'juz' | 'mine' | 'all'
const JUZ = (divisions as { juz: { n: number; page: number }[] }).juz
const SURAHS = surahMeta as { surah: number }[]
const COUNTS = [3, 5, 10, 20]
const FOLLOWS = [1, 3, 5]

/** Every ayah in order, with the page it begins on. */
function allOf(layout: Layout): (VerseAyah & { page: number })[] {
  const pageOf = new Map<string, number>()
  layout.pages.forEach((lines, i) => lines.forEach((l) => l.w.forEach(([, k]) => k && !pageOf.has(k) && pageOf.set(k, i + 1))))
  return versesOf(layout.pages.flat()).map((x) => ({ ...x, page: pageOf.get(x.w[0][1]) ?? 1 }))
}

/**
 * An examiner: it reads out where to begin, and the reader carries on from memory, here. Words appear as they are
 * recited, the microphone marks them, and the next question follows, to a result at the end. Without the microphone
 * the reader uncovers the answer and marks it.
 */
export function Exam({ surah }: { surah: number }) {
  const [layout, setLayout] = useState<Layout | null>(null)
  useEffect(() => void loadLayout().then(setLayout), [])
  const all = useMemo(() => (layout ? allOf(layout) : []), [layout])
  const reader = useReader()

  const [range, setRange] = useState<Range>('surah')
  const [which, setWhich] = useState(surah)
  const [juz, setJuz] = useState(() => [...JUZ].reverse().find((j) => j.page <= surahPage(surah))?.n ?? 1)
  const [count, setCount] = useState(5)
  const [follow, setFollow] = useState(3)
  const mine = useMemo(() => new Set(finishedPages()), [])
  const pool = useMemo(() => {
    if (range === 'surah') return all.filter((x) => x.s === which)
    if (range === 'mine') return all.filter((x) => mine.has(x.page))
    if (range === 'all') return all
    const from = JUZ[juz - 1].page
    const to = JUZ[juz]?.page ?? 605
    return all.filter((x) => x.page >= from && x.page < to)
  }, [all, range, which, juz, mine])

  const [questions, setQuestions] = useState<Question[]>([])
  const [results, setResults] = useState<Result[]>([])
  const [n, setN] = useState(0)
  /** Reciting, or looking at how it went. */
  const [marked, setMarked] = useState<Result | null>(null)
  const [helped, setHelped] = useState<Set<string>>(() => new Set())
  const [open, setOpen] = useState(false)
  const q = questions[n] as Question | undefined
  const over = questions.length > 0 && !q

  const voice = useRecitation(true, undefined, (ref, words, vowels) => void (words.length || vowels.length || recordRight(ref)))
  const listening = voice.phase === 'listening'
  const answer = useMemo(() => q?.answer.flatMap((x) => x.w.map((w) => w[1])) ?? [], [q])
  const marks = useMemo(() => {
    if (!q) return {}
    const m = voiceMarks('hifz', voice.mistakes, listening ? voice.pos : null, voice.heard, answer, false)
    // Only the answer is marked: the opening ayah may be repeated or not.
    const own = new Set(answer)
    return Object.fromEntries(Object.entries(m).filter(([k]) => own.has(k)))
  }, [q, answer, voice.mistakes, voice.pos, voice.heard, listening])
  const slips = answer.filter((k) => marks[k] === 'mistake' || marks[k] === 'harakat')
  const shown = useMemo(() => new Set([...voice.heard, ...slips, ...helped]), [voice.heard, slips.join(), helped])

  const sounded = useRef(0)
  useEffect(() => {
    if (!listening || slips.length <= sounded.current) return void (sounded.current = slips.length)
    const t = setTimeout(() => {
      sounded.current = slips.length
      wrongSound()
      haptic('warning')
    }, 250)
    return () => clearTimeout(t)
  }, [listening, slips.length])

  const listen = (x: Question) => void voice.toggle({ surah: x.ask.s, fromAyah: x.ask.a, toAyah: x.answer[x.answer.length - 1].a })
  const settle = (r: Result) => {
    if (listening && q) listen(q)
    setMarked(r)
    setOpen(true)
    markToday()
    haptic(r.score >= 90 ? 'success' : 'warning')
    for (const x of q?.answer ?? []) {
      const of = (kind: Mark) => x.w.flatMap(([, k]) => (marks[k] === kind ? [Number(k.split(':')[2])] : []))
      const [words, vowels] = [of('mistake'), of('harakat')]
      if (words.length || vowels.length) recordSlip(`${x.s}:${x.a}`, q!.page, words, vowels)
    }
  }
  const finish = () => q && !marked && settle(markOf(q, voice.heard, marks, helped, passedOver(answer, voice.heard)))
  // The last word was heard: a moment for its marks to settle, then the score.
  const ended = !!q && !marked && answer.length > 0 && voice.heard.has(answer[answer.length - 1])
  const finishRef = useRef(finish)
  finishRef.current = finish
  useEffect(() => {
    if (!ended) return
    const t = setTimeout(() => finishRef.current(), 1600)
    return () => clearTimeout(t)
  }, [ended])

  const clear = () => {
    voice.resetHeard()
    setHelped(new Set())
    setMarked(null)
    setOpen(false)
  }
  const begin = () => {
    clear()
    setResults([])
    setN(0)
    setQuestions(draw(pool, count, follow))
  }
  const next = () => {
    if (!marked) return
    const rs = [...results, marked]
    setResults(rs)
    clear()
    setN(n + 1)
    const x = questions[n + 1]
    if (!x) recordExam({ at: Date.now(), range: label, count: rs.length, score: totalOf(rs) })
    // The tap opens the microphone for the next question, as iPhones only allow it from a tap.
    else if (voice.phase === 'ready' && !marked.self) listen(x)
  }
  const label = range === 'surah' ? meta(which).nameEn : range === 'juz' ? `Juz ${juz}` : range === 'mine' ? t('Pages I have recited') : t('Whole Quran')
  const possible = useMemo(() => pool.filter((x, i) => pool[i + 1]?.s === x.s && pool[i + 1].a === x.a + 1).length, [pool])
  const past = examsTaken()
  const say = (r: Result) =>
    [r.missed && `${r.missed} missed or wrong`, r.tashkeel && `${r.tashkeel} tashkeel`, r.helped && `${r.helped} shown`, r.unclear && `${r.unclear} not heard clearly`].filter(Boolean).join(', ') || (r.self ? 'By your own mark' : t('Every word right'))

  return (
    <div className="ex">
      <header className="rd-top">
        <a
          className="rd-ico press"
          href="#/2"
          aria-label={questions.length ? 'Leave the exam' : 'Back'}
          onClick={(e) => {
            if (!questions.length) return goBack(e)
            e.preventDefault()
            if (listening && q) listen(q)
            setQuestions([])
            clear()
          }}
        >
          <svg className="chev-back" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 5.5 8 12l6.5 6.5" />
          </svg>
        </a>
        {q ? (
          <div className="ex-steps" role="progressbar" aria-label="Questions" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={n + (marked ? 1 : 0)}>
            {questions.map((_, i) => {
              const r = results[i] ?? (i === n ? marked : null)
              return <i key={i} className={r ? (r.score >= 90 ? 'good' : r.score >= 60 ? 'fair' : 'poor') : i === n ? 'now' : ''} />
            })}
          </div>
        ) : (
          <ReciteModes mode="challenge" page={surahPage(which)} />
        )}
        <span className="ex-n">{q ? `${n + 1}/${questions.length}` : ''}</span>
      </header>

      {!questions.length && (
        <div className="ex-body">
          <h1>
            {t('Exam')} <Beta />
          </h1>
          <p className="ex-lead">{t('You are given an ayah at random. Recite on from it, here, and each answer is marked.')}</p>
          <h2 id="ex-from">{t('Take questions from')}</h2>
          <div className="ex-opts" role="radiogroup" aria-labelledby="ex-from">
            {(
              [
                ['surah', 'One surah'],
                ['juz', 'One juz'],
                ['mine', 'Pages I have recited'],
                ['all', 'Whole Quran'],
              ] as const
            ).map(([id, text]) => (
              <button key={id} role="radio" aria-checked={range === id} disabled={id === 'mine' && !mine.size} className={range === id ? 'on' : ''} onClick={() => setRange(id)}>
                {t(text)}
              </button>
            ))}
          </div>
          {range === 'surah' && (
            <select className="ex-select" value={which} onChange={(e) => setWhich(Number(e.target.value))} aria-label="Surah">
              {SURAHS.map((x) => (
                <option key={x.surah} value={x.surah}>
                  {x.surah}. {meta(x.surah).nameEn}
                </option>
              ))}
            </select>
          )}
          {range === 'juz' && (
            <select className="ex-select" value={juz} onChange={(e) => setJuz(Number(e.target.value))} aria-label="Juz">
              {JUZ.map((j) => (
                <option key={j.n} value={j.n}>
                  Juz {j.n}
                </option>
              ))}
            </select>
          )}
          <h2 id="ex-count">{t('Questions')}</h2>
          <div className="ex-opts four" role="radiogroup" aria-labelledby="ex-count">
            {COUNTS.map((c) => (
              <button key={c} role="radio" aria-checked={count === c} className={count === c ? 'on' : ''} onClick={() => setCount(c)}>
                {c}
              </button>
            ))}
          </div>
          <h2 id="ex-follow">{t('Ayahs to recite for each')}</h2>
          <div className="ex-opts three" role="radiogroup" aria-labelledby="ex-follow">
            {FOLLOWS.map((c) => (
              <button key={c} role="radio" aria-checked={follow === c} className={follow === c ? 'on' : ''} onClick={() => setFollow(c)}>
                {c}
              </button>
            ))}
          </div>
          <button className="rd-main press" onClick={begin} disabled={!possible}>
            {possible && possible < count ? `Start, ${possible} ${possible === 1 ? 'question' : 'questions'}` : t('Start')}
          </button>
          {past.length > 0 && (
            <p className="ex-past">
              {t('Last exam: {n}% on {range}. Best: {best}%.', { n: past[0].score, range: past[0].range, best: Math.max(...past.map((x) => x.score)) })}
            </p>
          )}
        </div>
      )}

      {q && (
        <>
          <div className="ex-page rd-page">
            <p className="ex-cue">
              {meta(q.ask.s).nameEn}, ayah {q.ask.a}. {t('Recite on from here.')}
            </p>
            <Verses ayahs={[q.ask]} size={reader.verseSize} />
            <Verses key={n} ayahs={q.answer} size={reader.verseSize} marks={marks} shown={open ? null : shown} current={listening ? (voice.pos?.key ?? null) : null} />
          </div>
          <footer className="rd-foot">
            {marked ? (
              <div className="ex-score" role="status">
                <b>{marked.score}%</b>
                <span>{say(marked)}</span>
                <button className="rd-main press" onClick={next} autoFocus>
                  {n + 1 < questions.length ? t('Next question') : t('See your result')}
                </button>
              </div>
            ) : open ? (
              <div className="ex-score">
                <span>{t('How did it go?')}</span>
                <div className="ex-self">
                  {(
                    [
                      ['Could not', 0],
                      ['Stumbled', 50],
                      ['Knew it', 100],
                    ] as const
                  ).map(([text, score]) => (
                    <button key={text} className="press" onClick={() => settle({ ref: `${q.ask.s}:${q.ask.a}`, page: q.page, words: answer.length, missed: 0, tashkeel: 0, helped: 0, score, self: true })}>
                      {t(text)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="rd-info">
                  {voice.error ? (
                    <p className="warn" role="alert">
                      {voice.error}
                    </p>
                  ) : voice.phase === 'idle' && voice.stored === false ? (
                    <p role="status">{t('Tap the microphone to get voice following, a 48 MB download, once. Your voice stays on this phone.')}</p>
                  ) : voice.phase === 'loading' ? (
                    <p role="status">{voice.cached || !voice.progress ? t('Getting voice following ready…') : t('Downloading voice following: {n}%', { n: Math.round(voice.progress * 100) })}</p>
                  ) : (
                    <p role="status">{listening ? t('Listening. Your score comes when you finish the last ayah.') : t('Tap the microphone and recite.')}</p>
                  )}
                </div>
                <div className="rd-ctl">
                  <div>
                    <button
                      className="ex-word press"
                      onClick={() => {
                        const k = answer.find((x) => !shown.has(x))
                        if (k) setHelped((h) => new Set(h).add(k))
                      }}
                    >
                      {t('Show a word')}
                    </button>
                  </div>
                  <ListenPill on={listening} busy={voice.phase === 'loading'} onToggle={() => listen(q)} flowRef={(el) => (voice.levelEl.current = el)} />
                  <div>
                    {voice.heard.size || slips.length ? (
                      <button className="ex-word press" onClick={finish}>
                        {t('Finish')}
                      </button>
                    ) : (
                      <button
                        className="ex-word press"
                        onClick={() => {
                          if (listening) listen(q)
                          setOpen(true)
                        }}
                      >
                        {t('Show answer')}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </footer>
        </>
      )}

      {over && (
        <div className="ex-body ex-end">
          <p className="ex-total">
            {totalOf(results)}
            <small>%</small>
          </p>
          <p className="ex-lead">
            {label}, {results.length} {results.length === 1 ? 'question' : 'questions'}
          </p>
          <ol className="ex-list">
            {results.map((r) => (
              <li key={r.ref}>
                <a className="press" href={`#/2/hifz/${r.page}`}>
                  <span>
                    <b>
                      {meta(Number(r.ref.split(':')[0])).nameEn} {r.ref}
                    </b>
                    {say(r)}
                  </span>
                  <strong>{r.score}%</strong>
                </a>
              </li>
            ))}
          </ol>
          <button className="rd-main press" onClick={begin}>
            {t('Another exam')}
          </button>
          <button className="ex-word press" onClick={() => setQuestions([])}>
            {t('Change the questions')}
          </button>
        </div>
      )}
    </div>
  )
}
