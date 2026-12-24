import { lsPut } from '../../storage/ns'
import { SizeRange } from '../GlassRange'
import { useRef, useState } from 'react'
import { haptic, hapticsOn, setHaptics } from '../../native/shell'
import type { Reciter } from '../../catalog/types'
import { TRANSLATIONS } from '../../mushaf/translations'
import { GLASSES, setGlassHue, useGlassHue } from '../accent'
import { restoreBackup, saveBackup } from '../me'
import { ReportProblem } from '../Notes'
import { setWelcome } from '../welcome'
import { PANELS, showPanel, useHiddenPanels } from '../homePanels'
import { useGlass } from '../glass'
import { setDailyGoal, usePractice } from '../practice'
import { SCRIPTS, setScript, useScript } from '../qf'
import { PAPERS, PAPER_KEY, VERSE_SIZES, setReader, useReader } from '../readerPrefs'
import { Switch as Knob } from '../Switch'
import { setSounds, soundsOn, wrongSound } from '../sounds'
import { setThemePref, useThemePref } from '../theme'
import { setTilt, useTiltSetting } from '../tilt'
import { LANGS2, setLang, t, useLang } from '../words'
import { setPhotos, usePhotos } from './Find'
import { useCity } from './Haramain'
import { inAndroidApp, reminderAt, setReminder } from '../../native/android'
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
  ['Raad Muhammad Al-Kurdi', 'Raadalkurdy', ...BY_SA_4],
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

export function SettingsPage({ byId }: { byId: Map<string, Reciter> }) {
  const lang = useLang()
  const theme = useThemePref()
  const { mode, setMode } = useGlass()
  const photos = usePhotos()
  const [report, setReport] = useState(false)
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
    lsPut(PAPER_KEY, id)
    setPaper(id)
  }
  return (
    <div className="sh-pad st-page">
      <Back />
      <h1>{t('Settings')}</h1>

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
            {t('Reading cursor colour')}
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

      {inAndroidApp && <Reminder />}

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

      <YourData />

      <Group title={t('About')}>
        <button className="st-row st-line st-go" onClick={() => setWelcome(true)}>
          <span className="st-label">{t('See the welcome again')}</span>
          <span aria-hidden="true">›</span>
        </button>
        <button className="st-row st-line st-go" onClick={() => setReport(true)}>
          <span className="st-label">{t('Report a problem')}</span>
          <span aria-hidden="true">›</span>
        </button>
        {report && <ReportProblem onClose={() => setReport(false)} />}
        <a className="st-row st-line st-go" href={`${import.meta.env.BASE_URL}privacy.html`}>
          <span className="st-label">{t('Privacy')}</span>
          <span aria-hidden="true">›</span>
        </a>
        <a className="st-row st-line st-go" href={import.meta.env.BASE_URL}>
          <span className="st-label">{t('Open the current app')}</span>
          <span aria-hidden="true">›</span>
        </a>
        <p className="st-row st-note">
          Recordings of the prayers are from <a href="https://haramain.info/">Haramain Recordings</a> (haramain.info) and its YouTube channel; the audio streams from Quran.com's QuranicAudio. Live video is from the Saudi Broadcasting Authority (SBA).
        </p>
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

/** The reader's own copy of their progress, and the way in for a file saved by an earlier version. */
function YourData() {
  const [note, setNote] = useState('')
  const file = useRef<HTMLInputElement | null>(null)
  return (
    <Group title={t('Your data')}>
      <p className="st-row st-note">{t('Your pages, bookmarks, exams and settings are kept on this device. Bringing in a copy adds to what is here and removes nothing.')}</p>
      <div className="st-row st-line">
        <button
          className="sh-link press"
          onClick={() =>
            void saveBackup().then(
              (ok) => ok && setNote(t('Copy saved. Keep the file somewhere safe.')),
              () => setNote(t('The copy could not be made. Try again.')),
            )
          }
        >
          {t('Save a copy')}
        </button>
        <button className="sh-link press" onClick={() => file.current?.click()}>
          {t('Bring in a copy')}
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f)
              void restoreBackup(f).then(
                () => location.reload(),
                () => setNote(t("That file is not a copy from Al Mau'iza. Nothing was changed.")),
              )
          }}
        />
      </div>
      <p className="st-row st-note" role="status">
        {note}
      </p>
    </Group>
  )
}

/** In the Android app only: its own notification, once a day. */
function Reminder() {
  const [at, setAt] = useState(reminderAt)
  const two = (n: number) => String(n).padStart(2, '0')
  const [time, setTime] = useState(at === null ? '20:00' : `${two(Math.floor(at / 60))}:${two(at % 60)}`)
  const minute = () => {
    const [h, m] = time.split(':').map(Number)
    return h * 60 + m
  }
  const put = (to: number | null) => {
    setAt(to)
    setReminder(to)
  }
  return (
    <Group title={t('Daily reminder')}>
      <div className="st-row st-line">
        <span className="st-label">{t('A notification at this time every day')}</span>
        <input className="st-select" type="time" required value={time} onChange={(e) => e.target.value && setTime(e.target.value)} aria-label={t('Time of the reminder')} />
      </div>
      <div className="st-row st-line">
        <button className="sh-link press" onClick={() => put(minute())} disabled={at === minute()}>
          {at === minute() ? t('Reminder set') : t('Set the reminder')}
        </button>
        {at !== null && (
          <button className="sh-link press" onClick={() => put(null)}>
            {t('Turn it off')}
          </button>
        )}
      </div>
    </Group>
  )
}
