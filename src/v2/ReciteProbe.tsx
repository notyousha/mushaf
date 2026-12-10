import { useEffect, useMemo, useRef, useState } from 'react'
import { loadLayout, type Layout } from '../mushaf/data'
import { createRecognizer, type Recognizer } from '../recite/client'
import type { ReciteEvent } from '../recite/events'
import { Glass } from './glass'
import { ReadingPage, type Mark } from './ReadingPage'

type Load = { stage: string; loaded: number; total: number; fromCache: boolean } | null
type Mistake = Extract<ReciteEvent, { type: 'mistake' }>

const MB = (n: number) => (n / 1e6).toFixed(1)
const STAGE: Record<string, string> = { reference: 'Quran reference', model: 'Recognition model', warmup: 'Warming up' }

/**
 * Hidden page, #/lab/recite: the first test of on-device recognition. Recite
 * al-Fatihah; the bubble follows the word the model hears and confirmed
 * mistakes turn red. Everything runs on this phone. The numbers at the end are
 * what decides whether the model is good enough on it.
 */
export function ReciteProbe() {
  const [layout, setLayout] = useState<Layout | null>(null)
  const [phase, setPhase] = useState<'idle' | 'loading' | 'ready' | 'listening' | 'error'>('idle')
  const [load, setLoad] = useState<Load>(null)
  const [error, setError] = useState('')
  const [pos, setPos] = useState<Extract<ReciteEvent, { type: 'position' }> | null>(null)
  const [mistakes, setMistakes] = useState<Record<string, Mistake>>({})
  const [level, setLevel] = useState(-90)
  const [stats, setStats] = useState({ audioMs: 0, computeMs: 0 })
  const [report, setReport] = useState<Record<string, unknown>>({})
  const rec = useRef<Recognizer | null>(null)
  const t = useRef({ loadStart: 0, listenStart: 0, firstLock: 0 })

  useEffect(() => {
    void loadLayout().then(setLayout)
    return () => rec.current?.dispose()
  }, [])

  const onEvent = (e: ReciteEvent) => {
    if (e.type === 'progress') setLoad(e)
    else if (e.type === 'ready') {
      setPhase('ready')
      setReport((r) => ({ ...r, loadMs: e.loadMs, backend: e.backend, fromCache: load?.fromCache }))
    } else if (e.type === 'position') {
      setPos(e)
      if (e.state === 'locked' && !t.current.firstLock) {
        t.current.firstLock = performance.now()
        setReport((r) => ({ ...r, msToFirstLock: Math.round(t.current.firstLock - t.current.listenStart) }))
      }
    } else if (e.type === 'mistake') {
      setMistakes((m) => {
        const next = { ...m }
        if (e.status === 'resolved' || e.status === 'uncertain') delete next[e.id]
        else next[e.id] = e
        return next
      })
    } else if (e.type === 'level') setLevel(e.db)
    else if (e.type === 'stats') setStats({ audioMs: e.audioMs, computeMs: e.computeMs })
    else if (e.type === 'error') {
      setError(`${e.stage}: ${e.message}`)
      setPhase('error')
    }
  }
  const handler = useRef(onEvent)
  handler.current = onEvent

  function prepare() {
    setPhase('loading')
    setError('')
    t.current.loadStart = performance.now()
    rec.current = createRecognizer((e) => handler.current(e))
    rec.current.load()
  }

  async function listen() {
    setPos(null)
    setMistakes({})
    t.current.firstLock = 0
    t.current.listenStart = performance.now()
    try {
      await rec.current!.start({ surah: 1, fromAyah: 1, toAyah: 7 })
      setPhase('listening')
    } catch (err) {
      setError(`mic: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`)
      setPhase('error')
    }
  }

  function stop() {
    rec.current?.stop()
    setPhase('ready')
    setReport((r) => ({
      ...r,
      device: navigator.userAgent,
      installed: matchMedia('(display-mode: standalone)').matches,
      audioSeconds: +(stats.audioMs / 1000).toFixed(1),
      realTimeFactor: stats.audioMs ? +(stats.computeMs / stats.audioMs).toFixed(3) : null,
      lastKey: pos?.key ?? null,
      mistakes: Object.values(mistakes).map((m) => `${m.kind} ${m.key} (${m.status})`),
    }))
  }

  const page = layout?.pages[0] ?? null
  const basmala = useMemo(() => (layout ? layout.pages[0].flatMap((l) => l.w).filter((w) => w[1]?.startsWith('1:1:')).map((w) => w[0]) : []), [layout])
  const marks = useMemo(() => {
    const m: Record<string, Mark> = {}
    for (const x of Object.values(mistakes)) m[x.key] = 'mistake'
    if (pos?.key && (pos.state === 'ambiguous' || pos.state === 'lost') && !m[pos.key]) m[pos.key] = 'unsure'
    // Only when locked in the declared passage: the faint cue under the word it expects next.
    if (pos?.state === 'locked' && pos.expectedKey && pos.expectedKey !== pos.key && !m[pos.expectedKey]) m[pos.expectedKey] = 'next'
    return m
  }, [mistakes, pos])
  const current = pos && pos.state !== 'lost' ? pos.key : null
  const rtf = stats.audioMs ? stats.computeMs / stats.audioMs : 0
  const lvl = Math.min(1, Math.max(0, (level + 60) / 60))

  return (
    <div className="lab-page">
      <a className="lab-back" href="#/lab">Glass Lab</a>
      <h1 className="lab-h1">Recitation test</h1>
      <p className="lab-p">
        Recite al-Fatihah. The model runs on this phone: your voice is never recorded, stored or sent. The first load downloads about 48 MB once.
      </p>

      <Glass radius={24} style={{ padding: 20, marginTop: 20 }}>
        {phase === 'idle' && (
          <button className="lab-btn press" onClick={prepare}>
            Load the model
          </button>
        )}
        {phase === 'loading' && (
          <p className="lab-p">
            {load ? `${STAGE[load.stage] ?? load.stage}: ${load.fromCache ? 'from this phone' : load.total > 1 ? `${MB(load.loaded)} of ${MB(load.total)} MB` : '…'}` : 'Starting…'}
          </p>
        )}
        {(phase === 'ready' || phase === 'listening') && (
          <>
            <div className="mic-meter" role="meter" aria-label="Input level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(lvl * 100)}>
              <div className="mic-fill" style={{ transform: `scaleX(${phase === 'listening' ? lvl : 0})` }} />
            </div>
            <p className="lab-p" style={{ marginTop: 10 }}>
              {phase === 'listening'
                ? `${pos ? pos.state : 'waiting'}${pos?.key ? ` · ${pos.key}` : ''} · speed ${rtf ? (1 / rtf).toFixed(1) + '× real time' : '…'}`
                : 'Ready. Tap Listen, then recite from the basmala.'}
            </p>
            <button className="lab-btn press" onClick={phase === 'listening' ? stop : () => void listen()}>
              {phase === 'listening' ? 'Stop' : 'Listen'}
            </button>
          </>
        )}
        {phase === 'error' && (
          <>
            <p className="lab-p" role="alert">Something failed. {error}</p>
            <button className="lab-btn press" onClick={() => (rec.current ? void listen() : prepare())}>
              Try again
            </button>
          </>
        )}
      </Glass>

      {page && (
        <div className="lab-paper" style={{ marginTop: 20 }}>
          <ReadingPage page={page} basmala={basmala} current={current} marks={marks} quick />
        </div>
      )}

      <p className="lab-p" style={{ marginTop: 16, fontSize: 12 }}>
        Recognition model: Tilawa (tilawa.dev), CC BY 4.0, trained on Tarteel&rsquo;s tlog (CC BY 4.0) and other open recitation sets. Engine MIT.
        Matching text from Tanzil via quran-transcript. Runtime: ONNX Runtime (MIT).
      </p>

      {Object.keys(report).length > 0 && (
        <Glass radius={20} style={{ padding: 16, marginTop: 20 }}>
          <p className="lab-p">Results to send back (select and copy):</p>
          <pre className="lab-pre">{JSON.stringify(report, null, 2)}</pre>
        </Glass>
      )}
    </div>
  )
}
