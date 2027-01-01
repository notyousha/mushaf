import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useDialogFocus } from '../dialogFocus'
import { offered } from '../../mushaf/translations'
import { Switch } from '../Switch'
import { SCRIPTS, setScript, useScript } from '../qf'
import { GLASSES, setGlassHue, useGlassHue } from '../accent'
import { INKS, MEANING_SIZES, PAPERS, SILKS, VERSE_SIZES, inkOn, setReader, useReader, type PaperId } from '../readerPrefs'
import { t } from '../words'
import { haptic } from '../../native/shell'
import { Beta } from '../screens/common'
import { GlassRange } from '../GlassRange'
import { ListenPill } from '../ListenPill'
import { fadeIn, fadeOut } from '../viewFade'
import { Icon, RdGlass } from './Bars'
import { keepLooks, keptLooks, LOOKS, MOST_KEPT, wears, type Look } from '../looks'

type Sub = 'more' | 'marks' | 'screen' | 'script' | 'gap' | 'ink' | 'gloss' | 'source'
const GAPS = [
  { id: 'close', label: 'Close together' },
  { id: 'normal', label: 'Normal' },
  { id: 'wide', label: 'Wide' },
] as const

/**
 * The card's switch. Its glass is moved by the phone's compositor, not drawn anew in each frame: the page behind is rebuilt as it slides,
 * and a drawn lens stood still until that was done. A finger can carry it, with a tick at each name.
 */
function Seg<T extends string>({ label, all, value, set, className = '' }: { label: string; all: readonly { id: T; label: string }[]; value: T; set: (id: T) => void; className?: string }) {
  const [over, setOver] = useState<T | null>(null)
  const from = useRef<number | null>(null)
  const shown = over ?? value
  const drop = (take: boolean) => {
    from.current = null
    if (take && over && over !== value) set(over)
    setOver(null)
  }
  return (
    <div
      className={`rc-seg ${className}`}
      role="tablist"
      aria-label={label}
      style={{ ['--n' as string]: all.length, ['--i' as string]: all.findIndex((x) => x.id === shown) }}
      onPointerDown={(e) => void (from.current = e.isPrimary ? e.clientX : null)}
      onPointerMove={(e) => {
        if (from.current === null || (!over && Math.abs(e.clientX - from.current) < 8)) return
        if (!over) e.currentTarget.setPointerCapture(e.pointerId)
        const r = e.currentTarget.getBoundingClientRect()
        const k = Math.min(all.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * all.length)))
        const id = all[getComputedStyle(e.currentTarget).direction === 'rtl' ? all.length - 1 - k : k].id
        if (id !== shown) haptic('selection')
        setOver(id)
      }}
      onPointerUp={() => drop(true)}
      onPointerCancel={() => drop(false)}
    >
      <i className="rc-thumb" aria-hidden="true" />
      {all.map((x) => (
        <button key={x.id} role="tab" aria-selected={x.id === value} className={x.id === shown ? 'on' : ''} onClick={() => (x.id !== value && haptic('selection'), set(x.id))}>
          {t(x.label)}
        </button>
      ))}
    </div>
  )
}

/** A size to slide on the app's glass slider, with a tick for each step. */
function Size({ label, text, at, of, set, live }: { label: string; text?: string; at: number; of: number; set: (n: number) => void; live: boolean }) {
  return (
    <div className="rc-row">
      <span className="rc-aa" aria-hidden="true">
        A<b>A</b>
      </span>
      <span>{label}</span>
      <div className="rc-slide">
        <GlassRange label={label} text={text ?? t('{n} of {of}', { n: at + 1, of })} value={at} max={of - 1} onChange={(n) => (haptic('selection'), set(n))} live={live} />
      </div>
    </div>
  )
}

/** A row that opens another page of the card, with what is chosen now. */
function Go({ icon, label, now, dot, onClick }: { icon?: ReactNode; label: ReactNode; now?: string; dot?: string; onClick: () => void }) {
  return (
    <button className="rc-row press" onClick={onClick}>
      {icon}
      <span>{label}</span>
      {dot && <i className="rc-dot" style={{ background: dot }} aria-hidden="true" />}
      {now && (
        <span className="rc-now" dir="auto">
          {now}
        </span>
      )}
      {Icon.on}
    </button>
  )
}

/** Switches of the card: the label says it, the knob shows it. */
function Row({ id, icon, label, note, on, set }: { id: string; icon?: ReactNode; label: string; note?: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <div className="rc-row">
      {icon}
      <span>
        <span id={id}>{label}</span>
        {note && <small>{note}</small>}
      </span>
      <Switch on={on} set={set} aria-labelledby={id} />
    </div>
  )
}

/** A line of colours to choose from, the chosen one named at its end. */
function Dots<T extends string>({ label, all, value, set }: { label: string; all: readonly { id: T; label: string; fill: string }[]; value: T; set: (id: T) => void }) {
  return (
    <>
      <div className="rc-named">
        <span>{label}</span>
        <b>{t(all.find((x) => x.id === value)?.label ?? '')}</b>
      </div>
      <div className="rc-dots" role="radiogroup" aria-label={label}>
        {all.map((x) => (
          <button key={x.id} role="radio" aria-checked={x.id === value} aria-label={t(x.label)} style={{ background: x.fill }} onClick={() => set(x.id)} />
        ))}
      </div>
    </>
  )
}

/** One of a list to choose, the chosen one ticked. */
function Choices<T extends string>({ label, all, value, set }: { label: string; all: readonly { id: T; label: string }[]; value: T; set: (id: T) => void }) {
  return (
    <div className="rc-list" role="radiogroup" aria-label={label}>
      {all.map((x) => (
        <button key={x.id} role="radio" aria-checked={x.id === value} className="rc-row press" onClick={() => set(x.id)}>
          <span dir="auto">{x.label}</span>
          {x.id === value && (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.500 10 17.500 19 7" />
            </svg>
          )}
        </button>
      ))}
    </div>
  )
}

/** A look as a small page of itself: its paper, its ink, a word of the Quran in its size; the one for memorising with its words covered. */
function Tile({ label, look, on, word, sheet, wear, drop }: { label: string; look: Partial<Look>; on: boolean; word: string; sheet: (typeof PAPERS)[number]; wear: () => void; drop?: () => void }) {
  const p = PAPERS.find((x) => x.id === look.paper) ?? sheet
  return (
    <div className="rc-tile">
      <button role="radio" aria-checked={on} className="press" onClick={wear}>
        <span className={`rc-mini is-${look.hifz ? 'hifz' : (look.view ?? 'page')}`} style={{ background: p.bg, color: inkOn(p, look.ink ?? 'std') }} aria-hidden="true">
          {look.hifz ? (
            <>
              <i />
              <i />
              <i />
            </>
          ) : (
            <b dir="rtl" lang="ar">
              {word}
            </b>
          )}
          {look.script === 'tajweed' && (
            <em>
              <i />
              <i />
              <i />
            </em>
          )}
        </span>
        {label}
      </button>
      {drop && (
        <button className="rc-drop" aria-label={t('Remove this look')} onClick={drop}>
          {Icon.close}
        </button>
      )}
    </div>
  )
}

/** How long the switch's pill takes to land, in ms. */
const GLIDE = 130

/** How the page looks and what it is for: the reader's one panel, over the bar it opens from. */
export function Card({
  word,
  paper,
  auto,
  setPaper,
  meaning,
  colours,
  setColours,
  hifz,
  setHifz,
  closing,
  onStartOver,
  onClose,
  onGone,
}: {
  /** A word of the Quran to show each paper with, from the page's own text. */
  word: string
  paper: PaperId
  auto: boolean
  setPaper: (p: PaperId | 'auto') => void
  meaning: string
  colours: boolean
  setColours: (on: boolean) => void
  hifz: boolean
  setHifz: (on: boolean) => void
  closing: boolean
  /** Only while something on this page has been recited. */
  onStartOver?: () => void
  onClose: () => void
  onGone: () => void
}) {
  const reader = useReader()
  const script = useScript()
  const glass = useGlassHue()
  const sheet = PAPERS.find((x) => x.id === paper)!
  const [sub, setSub] = useState<Sub | null>(null)
  const box = useRef<HTMLDivElement | null>(null)
  useDialogFocus(box, sub)
  // The pill goes at once and the page behind follows when it has landed: three pages built under it stopped it halfway.
  const [next, setNext] = useState<'page' | 'translation' | 'words' | null>(null)
  const due = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (!next) return
    const go = () => {
      due.current = null
      setReader({ view: next })
      setNext(null)
      fadeIn()
    }
    due.current = go
    fadeOut(GLIDE - 20)
    const id = setTimeout(go, GLIDE)
    return () => clearTimeout(id)
  }, [next])
  // Closed before that: what was chosen still counts.
  useEffect(() => () => due.current?.(), [])
  const chosen = next ?? reader.view
  const view = chosen === 'verses' ? 'page' : chosen
  // The glass on the sliders changes tabs once the pill has landed: made on the tap itself, it held the pill back.
  const landed = reader.view === 'verses' ? 'page' : reader.view
  // On the printed page the first step is the print itself, sized to the screen; past it the ayahs are set large.
  const steps = view === 'page' ? [0, ...VERSE_SIZES] : VERSE_SIZES
  const at = chosen === 'page' ? 0 : Math.max(0, steps.indexOf(reader.verseSize))
  const size = (n: number) => {
    if (view !== 'page') return setReader({ verseSize: steps[n] })
    due.current = null
    setNext(null)
    fadeIn()
    setReader(n ? { view: 'verses', verseSize: steps[n] } : { view: 'page' })
  }
  const shut = (
    <RdGlass round className="rc-x">
      <button onClick={onClose} aria-label={t('Close')}>
        {Icon.close}
      </button>
    </RdGlass>
  )
  const glosses = [
    { id: 'en', label: 'English' },
    { id: 'ur', label: 'اردو' },
    { id: 'off', label: t('Off') },
  ] as const
  const glossNow = glosses.find((x) => x.id === (reader.gloss ? reader.glossLang : 'off'))!.label
  const textSize = (v: typeof view) => <Size live={landed === v} label={t('Text Size')} text={view === 'page' && !at ? t('Printed page') : undefined} at={at} of={steps.length} set={size} />
  const meaningSize = (v: typeof view, label: string) => <Size live={landed === v} label={label} at={Math.max(0, MEANING_SIZES.indexOf(reader.meaningSize))} of={MEANING_SIZES.length} set={(n) => setReader({ meaningSize: MEANING_SIZES[n] })} />
  const [mine, setMine] = useState(keptLooks)
  const now: Look = { view: reader.view, verseSize: reader.verseSize, ink: reader.ink, cursor: reader.cursor, paper: auto ? 'auto' : paper, script, hifz }
  const wear = (x: Partial<Look>) => {
    haptic('selection')
    due.current = null
    setNext(null)
    fadeIn()
    if (x.script) setScript(x.script)
    if (x.paper) setPaper(x.paper)
    setReader({ view: x.view ?? reader.view, verseSize: x.verseSize ?? reader.verseSize, ink: x.ink ?? reader.ink, cursor: x.cursor ?? reader.cursor })
    if (x.hifz !== undefined && x.hifz !== hifz) setHifz(x.hifz)
  }
  const keep = (all: Look[]) => (keepLooks(all), setMine(all))
  const worn = LOOKS.find((x) => wears(now, x.look))
  const own = mine.findIndex((x) => wears(now, x))
  // All three are laid one over the other, so the card keeps its height and the tabs never move from under the finger.
  const pane = (v: typeof view, body: ReactNode) => (
    <div className="rc-pane" data-on={view === v || undefined}>
      {body}
    </div>
  )
  const head = (title: string, back: Sub | null = null) => (
    <div className="rc-head">
      <RdGlass round className="rc-x">
        <button onClick={() => setSub(back)} aria-label={t('Back')}>
          {Icon.back}
        </button>
      </RdGlass>
      <b>{title}</b>
      {shut}
    </div>
  )
  return (
    <div ref={box} className={`rd-card2${closing ? ' closing' : ''}`} role="dialog" aria-label={t('Reading settings')} onAnimationEnd={(e) => closing && e.target === e.currentTarget && onGone()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      {sub === null && (
        <div className="rc-page" key="main">
          <div className="rc-top">
            <Seg
              label={t('View')}
              all={[
                { id: 'page', label: 'Reading' },
                { id: 'translation', label: 'Translation' },
                { id: 'words', label: 'Words' },
              ]}
              value={view}
              set={setNext}
            />
            {shut}
          </div>
          <div className="rc-looks" role="radiogroup" aria-label={t('Looks')}>
            {own < 0 && !worn && mine.length < MOST_KEPT && (
              <div className="rc-tile">
                <button className="press" onClick={() => (haptic('success'), keep([now, ...mine]))}>
                  <span className="rc-mini is-new" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                  {t('Keep this')}
                </button>
              </div>
            )}
            {mine.map((x, i) => (
              <Tile key={`m${mine.length - i}`} label={mine.length > 1 ? t('Mine {n}', { n: mine.length - i }) : t('Mine')} look={x} on={i === own} word={word} sheet={sheet} wear={() => wear(x)} drop={i === own ? () => keep(mine.filter((_, k) => k !== i)) : undefined} />
            ))}
            {LOOKS.map((x) => (
              <Tile key={x.id} label={t(x.label)} look={x.look} on={own < 0 && x === worn} word={word} sheet={sheet} wear={() => wear(x.look)} />
            ))}
          </div>
          {/* The papers on the card itself, in every view: chosen with one tap, the page behind showing each. */}
          <div className="rc-papers" role="radiogroup" aria-label={t('Theme')}>
            <button role="radio" aria-checked={auto} aria-label={t('Match system')} className="press auto" onClick={() => setPaper('auto')}>
              <span>A</span>
            </button>
            {PAPERS.map((p) => (
              <button key={p.id} role="radio" aria-checked={!auto && p.id === paper} aria-label={t(p.label)} className="press" onClick={() => setPaper(p.id)}>
                <span style={{ background: p.bg, color: p.ink }}>A</span>
              </button>
            ))}
          </div>
          <div className="rc-panes">
            {pane(
              'page',
              <div className="rc-list icons">
                {textSize('page')}
                <Row id="rc-taj-1" icon={Icon.palette} label={t('Tajweed colours')} on={script === 'tajweed'} set={(on) => setScript(on ? 'tajweed' : 'kfgqpc')} />
                <Go icon={Icon.ain} label={t('Arabic font')} now={t(SCRIPTS.find((x) => x.id === script)!.label)} onClick={() => setSub('script')} />
              </div>,
            )}
            {pane(
              'translation',
              <div className="rc-list icons">
                {textSize('translation')}
                {meaningSize('translation', t('Translation size'))}
                <Go icon={Icon.page} label={t('Translation')} now={offered(meaning).find((x) => x.id === meaning)?.name} onClick={() => setSub('source')} />
              </div>,
            )}
            {pane(
              'words',
              <div className="rc-list icons">
                {textSize('words')}
                {meaningSize('words', t('Meaning size'))}
                <Go icon={Icon.page} label={t('Show meaning')} now={glossNow} onClick={() => setSub('gloss')} />
              </div>,
            )}
          </div>
          <div className="rc-list icons">
            <Go icon={Icon.sliders} label={t('More settings')} onClick={() => setSub('more')} />
          </div>
          {onStartOver && (
            <button className="rc-over press" onClick={onStartOver}>
              {t('Start this page over')}
            </button>
          )}
        </div>
      )}
      {sub === 'more' && (
        <div className="rc-page in" key="more">
          {head(t('More settings'))}
          <div className="rc-list icons">
            <Go icon={Icon.palette} label={t('Colours')} dot={inkOn(sheet, reader.ink)} onClick={() => setSub('ink')} />
            <Go icon={Icon.gap} label={t('Line spacing')} now={t(GAPS.find((x) => x.id === reader.gap)!.label)} onClick={() => setSub('gap')} />
            <Go icon={Icon.book} label={t('Reading and Screen')} onClick={() => setSub('screen')} />
          </div>
          <h3>{t('Recitation')}</h3>
          <div className="rc-list icons">
            <Go
              icon={Icon.marks}
              label={
                <>
                  {t('Mistakes and Tajweed')} <Beta />
                </>
              }
              onClick={() => setSub('marks')}
            />
            <Row id="rc-hifz" icon={Icon.mind} label={t('Memorisation Mode')} on={hifz} set={setHifz} />
          </div>
        </div>
      )}
      {sub === 'source' && (
        <div className="rc-page in" key="source">
          {head(t('Translation source'))}
          <Choices label={t('Translation')} all={offered(meaning).map((x) => ({ id: x.id, label: x.name }))} value={meaning} set={(id) => setReader({ meaning: id })} />
        </div>
      )}
      {sub === 'ink' && (
        <div className="rc-page in" key="ink">
          {head(t('Colours'), 'more')}
          <div className="rc-look" aria-hidden="true">
            <span dir="rtl" lang="ar">
              {word}
            </span>
          </div>
          <Dots label={t('Ink')} all={INKS.map((x) => ({ id: x.id, label: x.label, fill: inkOn(sheet, x.id) }))} value={reader.ink} set={(ink) => setReader({ ink })} />
          <Dots label={t('Reading cursor colour')} all={GLASSES.map((x) => ({ id: x.id, label: x.label, fill: x.dot || 'linear-gradient(135deg, #fff, #c9ccd4)' }))} value={glass} set={setGlassHue} />
          <Dots label={t('Recording button colour')} all={SILKS} value={reader.silk} set={(silk) => setReader({ silk })} />
          {/* The button as it will look, at the height of a speaking voice; only to be seen, so it opens no microphone. */}
          <div className="rc-try" aria-hidden="true" {...{ inert: '' }}>
            <ListenPill on onToggle={() => {}} flowRef={(el) => el?.style.setProperty('--lvl', '0.7')} />
          </div>
        </div>
      )}
      {sub === 'marks' && (
        <div className="rc-page in" key="marks">
          {head(t('Mistakes and Tajweed'), 'more')}
          <div className="rc-list">
            <Row id="rc-mis" label={t('Show mistakes')} on={colours} set={setColours} />
            <Row id="rc-taj" label={t('Tajweed colours')} on={script === 'tajweed'} set={(on) => setScript(on ? 'tajweed' : 'kfgqpc')} />
          </div>
          <h3>{t('Practice')}</h3>
          <div className="rc-list">
            <a className="rc-row press" href="#/2/mistakes">
              {t('My mistakes')} {Icon.on}
            </a>
            <a className="rc-row press" href="#/2/challenge">
              {t('Exam')} {Icon.on}
            </a>
          </div>
        </div>
      )}
      {sub === 'screen' && (
        <div className="rc-page in" key="screen">
          {head(t('Reading and Screen'), 'more')}
          <h3>{t('While you recite')}</h3>
          <div className="rc-list">
            <Row id="rc-follow" label={t('Follow my recitation')} note={t('Turns the page as you recite.')} on={reader.follow} set={(follow) => setReader({ follow })} />
            <div className="rc-row">
              {t('Reading cursor')}
              <Seg
                className="rc-two"
                label={t('Reading cursor')}
                all={[
                  { id: 'glow', label: 'Glow' },
                  { id: 'glass', label: 'Glass' },
                ]}
                value={reader.cursor}
                set={(cursor) => setReader({ cursor })}
              />
            </div>
            <Row id="rc-focus" label={t('Dim all but the line being read')} on={reader.focus} set={(focus) => setReader({ focus })} />
          </div>
          <h3>{t('Screen')}</h3>
          <div className="rc-list">
            <Row id="rc-awake-2" label={t('Keep screen on')} on={reader.awake} set={(awake) => setReader({ awake })} />
            <Row id="rc-hide" label={t('Hide controls while reading')} on={reader.hide} set={(hide) => setReader({ hide })} />
            <Row id="rc-arabic" label={t('Arabic page headings')} on={reader.arabic} set={(arabic) => setReader({ arabic })} />
          </div>
          <h3>{t('Text')}</h3>
          <div className="rc-list">
            <Row id="rc-band" label={t('Ornate surah names')} on={reader.band} set={(band) => setReader({ band })} />
          </div>
          <p className="rc-note">{t('Quran fonts, page data and word meanings are provided by the Quran Foundation.')}</p>
        </div>
      )}
      {/* What is chosen is what shows: the script on the printed page, the translation under its ayahs. */}
      {sub === 'script' && (
        <div className="rc-page in" key="script">
          {head(t('Arabic font'))}
          <Choices
            label={t('Script')}
            all={SCRIPTS.map((x) => ({ id: x.id, label: t(x.label) }))}
            value={script}
            set={(id) => {
              setScript(id)
              setReader({ view: 'page' })
            }}
          />
        </div>
      )}
      {sub === 'gloss' && (
        <div className="rc-page in" key="gloss">
          {head(t('Show meaning'))}
          <Choices label={t('Show meaning')} all={glosses} value={reader.gloss ? reader.glossLang : 'off'} set={(x) => setReader(x === 'off' ? { gloss: false } : { gloss: true, glossLang: x })} />
        </div>
      )}
      {sub === 'gap' && (
        <div className="rc-page in" key="gap">
          {head(t('Line spacing'), 'more')}
          <Choices label={t('Line spacing')} all={GAPS.map((x) => ({ id: x.id, label: t(x.label) }))} value={reader.gap} set={(gap) => setReader({ gap })} />
        </div>
      )}
    </div>
  )
}
