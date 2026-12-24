import { SizeRange } from '../GlassRange'
import { useMemo, useState } from 'react'
import { haptic, hapticsOn, setHaptics } from '../../native/shell'
import type { Reciter } from '../../catalog/types'
import { TRANSLATIONS } from '../../mushaf/translations'
import { ACCENTS, GLASSES, setAccent, setGlassHue, useAccent, useGlassHue } from '../accent'
import { examsTaken } from '../exam'
import { useFinished } from '../finished'
import { PANELS, showPanel, useHiddenPanels } from '../homePanels'
import { useGlass } from '../glass'
import { activeDays, dayStreak, lastDays, setDailyGoal, usePractice } from '../practice'
import { SCRIPTS, setScript, useScript } from '../qf'
import { PAPERS, PAPER_KEY, VERSE_SIZES, setReader, useReader } from '../readerPrefs'
import { Switch as Knob } from '../Switch'
import { setSounds, soundsOn, wrongSound } from '../sounds'
import { setThemePref, useThemePref } from '../theme'
import { setTilt, useTiltSetting } from '../tilt'
import { LANGS2, setLang, t, useLang } from '../words'
import { setPhotos, usePhotos } from './Find'
import { useCity } from './Haramain'
import { MemoryMap } from './MemoryMap'
import { Back } from './common'
import { Downloads, Group, OfflineReading, Seg } from './settingsParts'
import '../settings.css'

const BY_SA_3 = ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'] as const
const BY_SA_4 = ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'] as const
const BY_4 = ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'] as const
/** The portraits whose licence asks for a credit (docs/rebuild/LICENCES.md, "Portrait sources"). */
const CREDITS = [
  ['Maher Al-Muaiqly', 'الشيخ هيثم الدخين', ...BY_SA_3],
  ['Bandar Baleela', 'محبين يحيى الزعبي', ...BY_SA_3],
  ['Saad Al-Ghamdi', 'الشيخ هيثم الدخين', ...BY_SA_4],
  ['Abdul Muhsin Al-Qasim', 'শেখ শরীফ', ...BY_4],
  ['Ahmad Al-Hudhaify', 'Lectures from Al-Masjid Al-Haram', ...BY_4],
  ['Ahmad Al-Ajmy', 'أحمد زين', ...BY_SA_3],
  ['Nasser Al-Qatami', 'Ayman dhū alghiná', ...BY_SA_4],
  ['Raad Al-Kurdi', 'Raadalkurdy', ...BY_SA_4],
  ['Abdullah Al-Matroud', 'tvquran.com', ...BY_SA_4],
  ['Adel Al-Kalbani', 'I3bdulghani', ...BY_SA_3],
  ["Salah Ba'uthman", 'Salah.t.s', ...BY_SA_4],
] as const

/** A row with an on or off switch. */
function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="st-row st-line">
      <span className="st-label">{label}</span>
      <Knob on={on} set={onChange} aria-label={label} />
    </div>
  )
}

/** The reader's record on this phone: days in a row, the last five weeks, and what has been finished. */
function Record() {
  const prac = usePractice()
  const heard = useFinished()
  const [map, setMap] = useState(false)
  const days = useMemo(activeDays, [prac.finished, prac.today, prac.khatm, heard])
  const streak = dayStreak(days)
  const weeks = lastDays(days, 35)
  const exams = examsTaken()
  return (
    <section className="st-rec" aria-label={t('Your record')}>
      <div className="st-streak">
        <b>{streak.now}</b>
        <span>
          {streak.now === 1 ? t('day in a row') : t('days in a row')}
          <small>{streak.now ? t('Best: {n}', { n: streak.best }) : t('Read, recite or finish a surah to start one')}</small>
        </span>
      </div>
      <div className="st-days" role="img" aria-label={t('{n} of the last 35 days', { n: weeks.filter((d) => d.on).length })}>
        {weeks.map((d) => (
          <i key={d.day} className={d.on ? 'on' : ''} title={d.day} />
        ))}
      </div>
      <dl className="st-nums">
        <div>
          <dt>{t('Pages recited')}</dt>
          <dd>{prac.finished}</dd>
        </div>
        <div>
          <dt>{t('Surahs heard')}</dt>
          <dd>{heard.size}</dd>
        </div>
        <div>
          <dt>{t('Best exam')}</dt>
          <dd>{exams.length ? `${Math.max(...exams.map((e) => e.score))}%` : '0'}</dd>
        </div>
      </dl>
      {prac.finished > 0 && (
        <button className="st-map press" onClick={() => setMap(true)}>
          {t('Memorisation map')}
        </button>
      )}
      {map && <MemoryMap onClose={() => setMap(false)} />}
    </section>
  )
}

export function SettingsPage({ byId }: { byId: Map<string, Reciter> }) {
  const lang = useLang()
  const theme = useThemePref()
  const accent = useAccent()
  const { mode, setMode } = useGlass()
  const photos = usePhotos()
  const tilt = useTiltSetting()
  const { goal } = usePractice()
  const [city, setCity] = useCity()
  const reader = useReader()
  const script = useScript()
  const hidden = useHiddenPanels()
  const glass = useGlassHue()
  const [sounds, setSoundsShown] = useState(soundsOn)
  const [feel, setFeel] = useState(hapticsOn)
  const [paper, setPaper] = useState(() => localStorage.getItem(PAPER_KEY) ?? 'auto')
  const pickPaper = (id: string) => {
    localStorage.setItem(PAPER_KEY, id)
    setPaper(id)
  }
  return (
    <div className="sh-pad st-page">
      <Back />
      <h1>{t('Settings')}</h1>
      <Record />

      <Group title={t('Language')}>
        <label className="st-row st-line">
          <span className="st-label">
            {t('Menus and buttons')}
            {lang !== 'en' && <span className="st-sub">{t('Some screens are still in English')}</span>}
          </span>
          <select className="st-select" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)}>
            {LANGS2.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="st-row st-line">
          <span className="st-label">
            {t('Meaning of the Quran')}
            <span className="st-sub">{t('Shown under each ayah in Large ayahs')}</span>
          </span>
          <select className="st-select" value={reader.meaning} onChange={(e) => setReader({ meaning: e.target.value })}>
            <option value="">{t('Off')}</option>
            {TRANSLATIONS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </Group>

      <Group title={t('Colours')}>
        <Seg label={t('Theme')} value={theme} options={[['auto', t('Automatic')], ['light', t('Light')], ['dark', t('Dark')]] as const} onPick={setThemePref} />
        <div className="st-row">
          <span className="st-label" id="st-accent">
            {t('Accent')}
          </span>
          <div className="st-dots" role="radiogroup" aria-labelledby="st-accent">
            {ACCENTS.map((a) => (
              <button key={a.id} role="radio" aria-checked={accent === a.id} onClick={() => setAccent(a.id)}>
                <i style={{ background: a.dot }} />
                {t(a.label)}
              </button>
            ))}
          </div>
        </div>
        <div className="st-row">
          <span className="st-label" id="st-paper">
            {t('Mushaf page')}
          </span>
          <div className="st-dots seven" role="radiogroup" aria-labelledby="st-paper">
            <button role="radio" aria-checked={paper === 'auto'} onClick={() => pickPaper('auto')}>
              <i style={{ background: 'linear-gradient(115deg, #f7f5f0 50%, #000 50%)' }} />
              {t('Auto')}
            </button>
            {PAPERS.map((x) => (
              <button key={x.id} role="radio" aria-checked={paper === x.id} onClick={() => pickPaper(x.id)}>
                <i style={{ background: x.bg }} />
                {t(x.label)}
              </button>
            ))}
          </div>
        </div>
        <div className="st-row">
          <span className="st-label" id="st-glass">
            {t('Glass colour')}
          </span>
          <div className="st-dots" role="radiogroup" aria-labelledby="st-glass">
            {GLASSES.map((g) => (
              <button key={g.id} role="radio" aria-checked={glass === g.id} onClick={() => setGlassHue(g.id)}>
                <i style={{ background: g.dot || 'linear-gradient(135deg, #fff, #c9ccd4)' }} />
                {t(g.label)}
              </button>
            ))}
          </div>
        </div>
        <Seg label={t('Glass')} value={mode === 'auto' ? 'auto' : 'C'} options={[['auto', t('Automatic')], ['C', t('Solid')]] as const} onPick={(m) => setMode(m)} />
      </Group>

      <Group title={t('On Home')}>
        {PANELS.map((p) => (
          <Switch key={p.id} label={t(p.label)} on={!hidden.has(p.id)} onChange={(on) => showPanel(p.id, on)} />
        ))}
      </Group>

      <Group title={t('Reading')}>
        <Seg label={t('Open the page as')} value={reader.view} options={[['page', t('Printed page')], ['verses', t('Large ayahs')], ['translation', t('Translation')]] as const} onPick={(view) => setReader({ view })} />
        <Seg label={t('Script')} value={script} options={SCRIPTS.map((x) => [x.id, x.label] as const)} onPick={setScript} />
        <div className="st-row">
          <span className="st-label">{t('Size of large ayahs')}</span>
          <SizeRange label={t('Size of large ayahs')} sizes={VERSE_SIZES} value={reader.verseSize} onChange={(verseSize) => setReader({ verseSize })} />
        </div>
        <Switch label={t('Dim all but the line being read')} on={reader.focus} onChange={(focus) => setReader({ focus })} />
      </Group>

      <Group title={t('Practice')}>
        <Seg label={t('Daily goal, pages recited')} value={goal} options={[[0, t('Off')], [1, '1'], [2, '2'], [5, '5']] as const} onPick={setDailyGoal} />
      </Group>

      <Group title={t('Sounds and vibration')}>
        <Switch
          label={t('Opening, button and mistake sounds')}
          on={sounds}
          onChange={(on) => {
            setSounds(on)
            setSoundsShown(on)
            if (on) wrongSound()
          }}
        />
        <Switch
          label={t('Vibration on buttons, sliders and mistakes')}
          on={feel}
          onChange={(on) => {
            setHaptics(on)
            setFeel(on)
            if (on) haptic('medium')
          }}
        />
      </Group>

      <Group title={`${t('Makkah')}, ${t('Madinah')}`}>
        <Seg label={t('Open on')} value={city} options={[['mk', t('Makkah')], ['md', t('Madinah')]] as const} onPick={setCity} />
        <Switch label={t('Scene and cards move with the phone')} on={tilt} onChange={(on) => void setTilt(on)} />
        <Switch label={t('Photos of the reciters')} on={photos} onChange={setPhotos} />
      </Group>

      <Group title={t('Reading offline')}>
        <OfflineReading />
      </Group>

      <Group title={t('Downloads')}>
        <Downloads byId={byId} />
      </Group>

      <Group title={t('About')}>
        <a className="st-row st-line st-go" href={`${import.meta.env.BASE_URL}privacy.html`}>
          <span className="st-label">{t('Privacy')}</span>
          <span aria-hidden="true">›</span>
        </a>
        <a className="st-row st-line st-go" href={import.meta.env.BASE_URL}>
          <span className="st-label">{t('Open the current app')}</span>
          <span aria-hidden="true">›</span>
        </a>
        <details className="st-row st-credits">
          <summary>{t('Photo credits')}</summary>
          <p className="st-note">
            Portraits from Wikimedia Commons, cut out from their backgrounds:{' '}
            {CREDITS.map(([who, by, licence, url], i) => (
              <span key={who}>
                {who}, by {by} (
                <a href={url} target="_blank" rel="noreferrer">
                  {licence}
                </a>
                ){i < CREDITS.length - 1 ? '; ' : '.'}
              </span>
            ))}
          </p>
        </details>
      </Group>
    </div>
  )
}
