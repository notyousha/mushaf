import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useDialogFocus } from '../dialogFocus'
import { TRANSLATIONS } from '../../mushaf/translations'
import { GlassRange, SizeRange } from '../GlassRange'
import { Lens, LensOn } from '../Lens'
import { Switch } from '../Switch'
import { SCRIPTS, setScript, useScript } from '../qf'
import { GLASSES, setGlassHue, useGlassHue } from '../accent'
import { EDGED, INKS, MEANING_SIZES, PAPERS, VERSE_SIZES, inkOn, setReader, useReader, type PaperId } from '../readerPrefs'
import { t } from '../words'
import { Beta } from '../screens/common'
import { Icon, RdGlass } from './Bars'

type Sub = 'theme' | 'marks' | 'screen' | 'script' | 'meaning'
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

/** How long the switch's pill takes to land, in ms. */
const GLIDE = 360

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
    }
    due.current = go
    const id = setTimeout(go, GLIDE)
    return () => clearTimeout(id)
  }, [next])
  // Closed before that: what was chosen still counts.
  useEffect(() => () => due.current?.(), [])
  const chosen = next ?? reader.view
  const view = chosen === 'verses' ? 'page' : chosen
  // On the printed page the first step is the print itself, sized to the screen; past it the ayahs are set large.
  const steps = view === 'page' ? [0, ...VERSE_SIZES] : VERSE_SIZES
  const at = chosen === 'page' ? 0 : Math.max(0, steps.indexOf(reader.verseSize))
  const size = (n: number) => {
    if (view !== 'page') return setReader({ verseSize: steps[n] })
    due.current = null
    setNext(null)
    setReader(n ? { view: 'verses', verseSize: steps[n] } : { view: 'page' })
  }
  const swatch = (id: PaperId | 'more', body: ReactNode, label: string) => {
    const p = PAPERS.find((x) => x.id === id)
    return (
      <button className="rc-theme press" aria-pressed={id !== 'more' && paper === id} aria-label={label} style={p && { background: p.bg, color: p.ink }} onClick={() => (id === 'more' ? setSub('theme') : setPaper(id))}>
        {body}
      </button>
    )
  }
  const head = (title: string, back: Sub | null = null) => (
    <div className="rc-head">
      <RdGlass round className="rc-x">
        <button onClick={() => setSub(back)} aria-label={t('Back')}>
          {Icon.back}
        </button>
      </RdGlass>
      <b>{title}</b>
      <RdGlass round className="rc-x">
        <button onClick={onClose} aria-label={t('Close')}>
          {Icon.close}
        </button>
      </RdGlass>
    </div>
  )
  return (
    <div ref={box} className={`rd-card2${closing ? ' closing' : ''}`} role="dialog" aria-label={t('Reading settings')} onAnimationEnd={(e) => closing && e.target === e.currentTarget && onGone()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      {sub === null && (
        <div className="rc-page" key="main">
          <div className="rc-top">
            <div className="rc-seg" data-glass-host="" role="tablist" aria-label={t('View')}>
              <Lens value={view} />
              {(['page', 'translation', 'words'] as const).map((v) => (
                <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setNext(v)}>
                  {view === v && <LensOn />}
                  {t(v === 'page' ? 'Reading' : v === 'translation' ? 'Translation' : 'Words')}
                </button>
              ))}
            </div>
            <RdGlass round className="rc-x">
              <button onClick={onClose} aria-label={t('Close')}>
                {Icon.close}
              </button>
            </RdGlass>
          </div>
          <h3>{t('Theme')}</h3>
          <div className="rc-themes" role="group" aria-label={t('Page colour')}>
            {swatch('cream', <span dir="rtl" lang="ar">{word}</span>, t('Cream'))}
            {swatch('black', <span dir="rtl" lang="ar">{word}</span>, t('Black'))}
            {swatch('more', <i aria-hidden="true">+</i>, t('More colours'))}
          </div>
          <h3>{t('Text Size')}</h3>
          <div className="rc-size">
            <GlassRange
              label={t('Text Size')}
              text={view === 'page' && !at ? t('Printed page') : t('{n} of {of}', { n: at + 1, of: steps.length })}
              value={at}
              max={steps.length - 1}
              onChange={size}
              before={<span aria-hidden="true">ع</span>}
              after={<span className="big" aria-hidden="true">ع</span>}
            />
          </div>
          {/* In every view: coming and going with it, it moved the switch from under the finger. */}
          <h3>{t('Translation and Tafsir Size')}</h3>
          <div className="rc-size">
            <SizeRange label={t('Translation and Tafsir Size')} sizes={MEANING_SIZES} value={reader.meaningSize} onChange={(meaningSize) => setReader({ meaningSize })} />
          </div>
          <div className="rc-list icons">
            <button className="rc-row press" onClick={() => setSub('marks')}>
              {Icon.marks}{' '}
              <span>
                {t('Mistakes and Tajweed')} <Beta />
              </span>{' '}
              {Icon.on}
            </button>
            <button className="rc-row press" onClick={() => setSub('screen')}>
              {Icon.book} <span>{t('Reading and Screen')}</span> {Icon.on}
            </button>
            <Row id="rc-hifz" icon={Icon.mind} label={t('Memorisation Mode')} on={hifz} set={setHifz} />
            {hifz && (
              <a className="rc-row press" href="#/2/challenge">
                {Icon.score} <span>{t('Exam')}</span> {Icon.on}
              </a>
            )}
          </div>
          {onStartOver && (
            <button className="rc-over press" onClick={onStartOver}>
              {t('Start this page over')}
            </button>
          )}
        </div>
      )}
      {sub === 'theme' && (
        <div className="rc-page in" key="theme">
          {head(t('Custom theme'))}
          <div className="rc-look" aria-hidden="true">
            <span dir="rtl" lang="ar">
              {word}
            </span>
          </div>
          <Dots label={t('Paper')} all={PAPERS.map((p) => ({ id: p.id, label: p.label, fill: p.bg }))} value={paper} set={setPaper} />
          <Dots label={t('Ink')} all={INKS.map((x) => ({ id: x.id, label: x.label, fill: inkOn(sheet, x.id) }))} value={reader.ink} set={(ink) => setReader({ ink })} />
          <Dots label={t('Reading cursor colour')} all={GLASSES.map((x) => ({ id: x.id, label: x.label, fill: x.dot || 'linear-gradient(135deg, #fff, #c9ccd4)' }))} value={glass} set={setGlassHue} />
          <div className="rc-list">
            <label className={`rc-row${EDGED.includes(paper) ? '' : ' off'}`}>
              {t('Page edges')}
              <select value={reader.edges} disabled={!EDGED.includes(paper)} onChange={(e) => setReader({ edges: e.target.value as typeof reader.edges })}>
                <option value="tint">{t('Tinted')}</option>
                <option value="plain">{t('Plain')}</option>
              </select>
            </label>
            <Row id="rc-auto" label={t('Follow light and dark')} on={auto} set={(on) => setPaper(on ? 'auto' : paper)} />
          </div>
        </div>
      )}
      {sub === 'marks' && (
        <div className="rc-page in" key="marks">
          {head(t('Mistakes and Tajweed'))}
          <div className="rc-list">
            <Row id="rc-taj" label={t('Tajweed colours')} on={script === 'tajweed'} set={(on) => setScript(on ? 'tajweed' : 'kfgqpc')} />
            <a className="rc-row press" href="#/2/mistakes">
              {t('My mistakes')} {Icon.on}
            </a>
            <Row id="rc-mis" label={t('Colour mistakes on the page')} on={colours} set={setColours} />
          </div>
          <div className="rc-list">
            <a className="rc-row press" href="#/2/challenge">
              {t('Exam')} {Icon.on}
            </a>
          </div>
        </div>
      )}
      {sub === 'screen' && (
        <div className="rc-page in" key="screen">
          {head(t('Reading and Screen'))}
          <h3>{t('While you recite')}</h3>
          <div className="rc-list">
            <Row id="rc-follow" label={t('Follow my recitation')} note={t('Turns the page as you recite.')} on={reader.follow} set={(follow) => setReader({ follow })} />
            <div className="rc-row">
              {t('Reading cursor')}
              <div className="rc-seg rc-two" data-glass-host="" role="tablist" aria-label={t('Reading cursor')}>
                <Lens value={reader.cursor} />
                {(['glow', 'glass'] as const).map((c) => (
                  <button key={c} role="tab" aria-selected={reader.cursor === c} className={reader.cursor === c ? 'on' : ''} onClick={() => setReader({ cursor: c })}>
                    {reader.cursor === c && <LensOn />}
                    {t(c === 'glow' ? 'Glow' : 'Glass')}
                  </button>
                ))}
              </div>
            </div>
            <Row id="rc-focus" label={t('Dim all but the line being read')} on={reader.focus} set={(focus) => setReader({ focus })} />
          </div>
          <h3>{t('Screen')}</h3>
          <div className="rc-list">
            <Row id="rc-hide" label={t('Hide controls while reading')} on={reader.hide} set={(hide) => setReader({ hide })} />
            <Row id="rc-awake" label={t('Keep screen on')} on={reader.awake} set={(awake) => setReader({ awake })} />
            <Row id="rc-arabic" label={t('Arabic page headings')} on={reader.arabic} set={(arabic) => setReader({ arabic })} />
          </div>
          <h3>{t('Text')}</h3>
          <div className="rc-list">
            <button className="rc-row press" onClick={() => setSub('script')}>
              <span>{t('Script')}</span>
              <span className="rc-now">{t(SCRIPTS.find((x) => x.id === script)!.label)}</span> {Icon.on}
            </button>
            <button className="rc-row press" onClick={() => setSub('meaning')}>
              <span>{t('Translation')}</span>
              <span className="rc-now" dir="auto">
                {TRANSLATIONS.find((x) => x.id === meaning)?.name}
              </span>{' '}
              {Icon.on}
            </button>
            <Row id="rc-band" label={t('Ornate surah names')} on={reader.band} set={(band) => setReader({ band })} />
          </div>
          <p className="rc-note">{t('Quran fonts, page data and word meanings are provided by the Quran Foundation.')}</p>
        </div>
      )}
      {/* What is chosen is what shows: the script on the printed page, the translation under its ayahs. */}
      {sub === 'script' && (
        <div className="rc-page in" key="script">
          {head(t('Script'), 'screen')}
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
      {sub === 'meaning' && (
        <div className="rc-page in" key="meaning">
          {head(t('Translation'), 'screen')}
          <Choices label={t('Translation')} all={TRANSLATIONS.map((x) => ({ id: x.id, label: x.name }))} value={meaning} set={(id) => setReader({ meaning: id, view: 'translation' })} />
        </div>
      )}
    </div>
  )
}
