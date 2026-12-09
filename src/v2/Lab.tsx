import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadLayout, type Line } from '../mushaf/data'
import { Glass, GlassProvider, supportedTier, useGlass, type TierMode } from './glass'
import { MicProbe } from './MicProbe'
import { ReadingPage, type Mark } from './ReadingPage'
import { useFrameMeter } from './useFrameMeter'
import './tokens.css'
import './glass.css'
import './lab.css'

/**
 * Glass Lab, #/lab. A hidden page for judging the material and motion on a
 * real phone before any screen is built on them. Nothing here is a feature:
 * timers that step through words are labelled as demos.
 */
export default function LabRoot() {
  const [route, setRoute] = useState(location.hash)
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    const on = () => setRoute(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return (
    <GlassProvider reduceTransparency={reduce}>
      <div className="v2 lab">{route.startsWith('#/lab/mic') ? <MicProbe /> : <Lab reduce={reduce} setReduce={setReduce} />}</div>
    </GlassProvider>
  )
}

const TABS = ['Home', 'Mushaf', 'Recite', 'Hifz', 'Library'] as const
const ICONS: Record<(typeof TABS)[number], string> = {
  Home: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z',
  Mushaf: 'M4 5.5c2.5-1.2 5.3-1.2 8 .5 2.7-1.7 5.5-1.7 8-.5V19c-2.5-1.2-5.3-1.2-8 .5-2.7-1.7-5.5-1.7-8-.5zM12 6v13.5',
  Recite: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  Hifz: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
  Library: 'M5 4v16M10 4v16M15 4.5l4 15',
}

// Example marks, to judge the colours only. Recognition is not built.
const EXAMPLE_MARKS: Record<string, Mark> = { '113:4:3': 'mistake', '113:3:4': 'mistake', '113:5:3': 'unsure', '114:4:4': 'tajweed' }

function Lab({ reduce, setReduce }: { reduce: boolean; setReduce: (b: boolean) => void }) {
  const { tier, mode, setMode, stepDown } = useGlass()
  const onSlow = useCallback(() => mode === 'auto' && stepDown(), [mode, stepDown])
  const stats = useFrameMeter(onSlow)
  const [data, setData] = useState<{ page: Line[]; basmala: string[] } | null>(null)
  const [cur, setCur] = useState<string | null>('114:1:1')
  const [follow, setFollow] = useState(false)
  const [marksOn, setMarksOn] = useState(true)
  const [revealed, setRevealed] = useState(0)
  const [revealing, setRevealing] = useState(false)
  const [listening, setListening] = useState(true)
  const [sheet, setSheet] = useState(false)

  useEffect(() => {
    void loadLayout().then((l) => {
      const basmala = l.pages[0].flatMap((ln) => ln.w).filter((w) => w[1]?.startsWith('1:1:')).map((w) => w[0])
      setData({ page: l.pages[603], basmala })
    })
  }, [])

  const order = useMemo(() => (data ? data.page.flatMap((l) => l.w).flatMap((w) => (w[1] ? [w[1]] : [])) : []), [data])

  useEffect(() => {
    if (!follow || !order.length) return
    const id = setInterval(() => setCur((k) => order[(order.indexOf(k ?? '') + 1) % order.length]), 650)
    return () => clearInterval(id)
  }, [follow, order])

  useEffect(() => {
    if (!revealing) return
    const id = setInterval(() => setRevealed((n) => (n >= order.length ? n : n + 1)), 480)
    return () => clearInterval(id)
  }, [revealing, order.length])

  const shown = useMemo(() => new Set(order.slice(0, revealed)), [order, revealed])

  return (
    <div className="lab-page">
      <header className="lab-head">
        <span className="lab-eyebrow">GLASS LAB</span>
        <h1 className="lab-h1">Rest solid, move liquid</h1>
        <p className="lab-p">
          A test page for the new material and motion. Detected: tier {supportedTier()}
          {supportedTier() === 'B' ? ' (this browser cannot refract, so it gets blur and rim)' : ''}.
        </p>
        <div className="lab-row" role="group" aria-label="Glass tier">
          {(['auto', 'A', 'B', 'C'] as TierMode[]).map((m) => (
            <button key={m} className={`lab-chip press${mode === m ? ' on' : ''}`} onClick={() => setMode(m)}>
              {m === 'auto' ? `Auto (${tier})` : `Tier ${m}`}
            </button>
          ))}
          <button className={`lab-chip press${reduce ? ' on' : ''}`} onClick={() => setReduce(!reduce)}>
            Reduce transparency
          </button>
        </div>
        <p className="lab-meter" aria-live="off">
          {stats ? `${stats.fps} fps · median ${stats.p50.toFixed(1)} ms · 95th ${stats.p95.toFixed(1)} ms` : 'Measuring frames…'}
        </p>
      </header>

      <section className="lab-card">
        <h2 className="lab-h2">Reading with the text visible</h2>
        <p className="lab-p">Tap any word and the bubble moves to it. The bubble is sized from the word's own ink.</p>
        <div className="lab-row">
          <button className={`lab-chip press${follow ? ' on' : ''}`} onClick={() => setFollow(!follow)}>
            {follow ? 'Stop demo' : 'Demo: step through words'}
          </button>
          <button className={`lab-chip press${marksOn ? ' on' : ''}`} onClick={() => setMarksOn(!marksOn)}>
            Example marks
          </button>
        </div>
        <div className="lab-paper">
          {data ? (
            <ReadingPage page={data.page} basmala={data.basmala} current={cur} marks={marksOn ? EXAMPLE_MARKS : {}} onWord={setCur} />
          ) : (
            <p className="lab-p">Loading page 604…</p>
          )}
        </div>
        {marksOn && (
          <p className="lab-key">
            <span className="k-mistake">Mistake</span> · <span className="k-tajweed">Tajweed</span> · <span className="k-unsure">Unsure</span>
            <span className="lab-key-note"> Example colours only; recognition is not built yet.</span>
          </p>
        )}
      </section>

      <section className="lab-card">
        <h2 className="lab-h2">Hidden mode</h2>
        <p className="lab-p">Only the rules and ayah markers show. Each word fades in as it is recited.</p>
        <div className="lab-row">
          <button className="lab-chip press" onClick={() => setRevealed((n) => Math.min(order.length, n + 1))}>
            Next word
          </button>
          <button className={`lab-chip press${revealing ? ' on' : ''}`} onClick={() => setRevealing(!revealing)}>
            {revealing ? 'Stop demo' : 'Demo: reveal on a timer'}
          </button>
          <button className="lab-chip press" onClick={() => setRevealed(0)}>
            Start over
          </button>
        </div>
        <div className="lab-night">{data && <ReadingPage page={data.page} basmala={data.basmala} shown={shown} />}</div>
      </section>

      <section className="lab-card">
        <h2 className="lab-h2">Listening pill</h2>
        <p className="lab-p">Look and motion only. The microphone is checked on the Microphone test page.</p>
        <div className="lab-pill-stage">
          <button className={`listen-pill press${listening ? '' : ' off'}`} onClick={() => setListening(!listening)} aria-label={listening ? 'Pause the animation' : 'Play the animation'}>
            <span className="flow" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="stop">{listening ? <span className="stop-sq" /> : <span className="play-tri" />}</span>
          </button>
        </div>
      </section>

      <section className="lab-card">
        <h2 className="lab-h2">Sheet</h2>
        <button className="lab-btn press" onClick={() => setSheet(true)}>
          Open a sheet
        </button>
        <a className="lab-btn lab-btn-2 press" href="#/lab/mic">
          Microphone test
        </a>
      </section>

      <div className="lab-swatches" aria-hidden="true">
        <i style={{ background: '#C24A3A' }} />
        <i style={{ background: '#D8A23F' }} />
        <i style={{ background: '#3F8F6E' }} />
        <i style={{ background: '#3C6FB0' }} />
        <i style={{ background: '#7A54B0' }} />
      </div>

      <Dock />

      <div className={`lab-scrim${sheet ? ' on' : ''}`} onClick={() => setSheet(false)} />
      <Glass radius={34} className={`lab-sheet${sheet ? ' on' : ''}`} aria-hidden={!sheet}>
        <div className="lab-grabber" />
        <h2 className="lab-h2">A sheet</h2>
        <p className="lab-p">It rises on the sheet spring and can be dismissed by tapping outside.</p>
        <button className="lab-btn press" onClick={() => setSheet(false)}>
          Close
        </button>
      </Glass>
    </div>
  )
}

function Dock() {
  const [tab, setTab] = useState(0)
  const [moving, setMoving] = useState(false)
  useEffect(() => {
    if (!moving) return
    const id = setTimeout(() => setMoving(false), 450)
    return () => clearTimeout(id)
  }, [moving, tab])
  return (
    <Glass radius={33} className="lab-dock" role="tablist" aria-label="Dock demo">
      <div className={`dock-lens${moving ? ' moving' : ''}`} style={{ transform: `translateX(${tab * 100}%)` }} />
      {TABS.map((t, i) => (
        <button
          key={t}
          role="tab"
          aria-selected={tab === i}
          className={`dock-tab${tab === i ? ' on' : ''}`}
          onClick={() => {
            if (i === tab) return
            setTab(i)
            setMoving(true)
          }}
        >
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={ICONS[t]} />
          </svg>
          <span>{t}</span>
        </button>
      ))}
    </Glass>
  )
}
