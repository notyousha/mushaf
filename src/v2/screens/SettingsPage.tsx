import { lsPut } from '../../storage/ns'
import { SizeRange } from '../GlassRange'
import { useEffect, useState } from 'react'
import { loadLayout } from '../../mushaf/data'
import { useTheme } from '../theme'
import { Verses, versesOf, type VerseAyah } from '../Verses'
import { haptic, hapticsOn, isNativeShell, setHaptics } from '../../native/shell'
import type { Reciter } from '../../catalog/types'
import { offered } from '../../mushaf/translations'
import { GLASSES, setGlassHue, useGlassHue } from '../accent'
import { ReportProblem } from '../Notes'
import { setWelcome } from '../welcome'
import { PANELS, showPanel, useHiddenPanels } from '../homePanels'
import { useGlass } from '../glass'
import { dropAllVoice, keepsVoice, setKeepsVoice } from '../myVoice'
import { setDailyGoal, usePractice } from '../practice'
import { SCRIPTS, setScript, useScript } from '../qf'
import { MEANING_SIZES, PAPERS, PAPER_KEY, VERSE_SIZES, inkOn, paperNow, setReader, useReader } from '../readerPrefs'
import { Switch as Knob } from '../Switch'
import { setSounds, soundsOn, wrongSound } from '../sounds'
import { setThemePref, useThemePref } from '../theme'
import { setTilt, useTiltSetting } from '../tilt'
import { LANGS2, setLang, t, useLang } from '../words'
import { setPhotos, usePhotos } from './Find'
import { useCity } from './Haramain'
import { inAndroidApp, reminderAt, setReminder } from '../../native/android'
import { canRemind, remindIphone } from '../../native/iphone'
import { Back } from './common'
import { Downloads, Group, OfflineReading, Seg } from './settingsParts'
import '../reader.css'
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

/** Each opens from a row of the first page, which says what is chosen there now. */
const SECTIONS = { look: 'Appearance', reading: 'Reading', practice: 'Practice', sound: 'Sounds and vibration', offline: 'Downloads' } as const
type Section = keyof typeof SECTIONS
const ICONS: Record<Section, string> = {
  look: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v16M12 8h3.6M12 12h4M12 16h3.6',
  reading: 'M12 7c-2-1.5-4.600-2-8-2v13c3.400 0 6 .5 8 2 2-1.500 4.600-2 8-2V5c-3.400 0-6 .5-8 2zM12 7v13',
  practice: 'M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3',
  sound: 'M5 10v4h3l4 3.500V6.500L8 10zM15.500 9.500a3.500 3.500 0 0 1 0 5M18 7a7 7 0 0 1 0 10',
  offline: 'M12 4v10m-4-3.800 4 4 4-4M5 19h14',
}

/** Two ayahs of al-Ikhlas as the Mushaf would show them now: paper, ink, script, cursor and size change here as they are chosen. */
function Sample({ paperId }: { paperId: string }) {
  const [ayahs, setAyahs] = useState<VerseAyah[]>([])
  const paper = paperNow(useTheme() === 'dark')
  const { ink, verseSize } = useReader()
  useEffect(() => {
    let live = true
    void loadLayout().then((l) => live && setAyahs(versesOf(l.pages[603]).filter((x) => x.s === 112 && x.a <= 2)), () => {})
    return () => {
      live = false
    }
  }, [])
  return (
    <div className="st-sample sq" data-paper={paperId} aria-hidden="true" style={{ background: paper.bg, ['--paper' as string]: paper.bg, ['--paper-ink' as string]: inkOn(paper, ink) }}>
      <Verses ayahs={ayahs} size={verseSize} current="112:1:1" />
    </div>
  )
}
const VIEWS = { page: 'Printed page', verses: 'Large ayahs', translation: 'Translation', words: 'Words' } as const

export function SettingsPage({ byId, at: asked }: { byId: Map<string, Reciter>; at?: string }) {
  const at = asked && Object.hasOwn(SECTIONS, asked) ? (asked as Section) : undefined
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
  const [voices, setVoices] = useState(keepsVoice)
  const [emptied, setEmptied] = useState<boolean | null>(null)
  const [feel, setFeel] = useState(hapticsOn)
  const [paper, setPaper] = useState(() => localStorage.getItem(PAPER_KEY) ?? 'auto')
  const pickPaper = (id: string) => {
    lsPut(PAPER_KEY, id)
    setPaper(id)
  }
  const chosen: Partial<Record<Section, string>> = {
    look: t(theme === 'auto' ? 'Automatic' : theme === 'light' ? 'Light' : 'Dark'),
    reading: t(VIEWS[reader.view]),
  }
  return (
    <div className="sh-pad st-page">
      <Back to={at ? '#/2/settings' : '#/2/me'} />
      <h1>{t(at ? SECTIONS[at] : 'Settings')}</h1>
      {(at === 'look' || at === 'reading') && <Sample paperId={paper} />}

      {!at && (<>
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
            {offered(reader.meaning).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </Group>

      <Group>
        {(Object.keys(SECTIONS) as Section[]).map((k) => (
          <a key={k} className="st-row st-line st-go press" href={`#/2/settings/${k}`}>
            <span className="st-label st-with">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={ICONS[k]} />
              </svg>
              {t(SECTIONS[k])}
            </span>
            <span className="st-now">
              {chosen[k]} <span aria-hidden="true">›</span>
            </span>
          </a>
        ))}
      </Group>
      </>)}

      {at === 'look' && (<>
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
        <Seg label={t('Reading cursor')} value={reader.cursor} options={[['glass', t('Glass')], ['glow', t('Glow')]] as const} onPick={(cursor) => setReader({ cursor })} />
        {/* In the iPhone app the glass is Apple's, and so is the choice: Settings, Accessibility, Reduce Transparency. */}
        {!isNativeShell() && <Seg label={t('Glass')} value={mode === 'auto' ? 'auto' : 'C'} options={[['auto', t('Automatic')], ['C', t('Solid')]] as const} onPick={(m) => setMode(m)} />}
      </Group>

      <Group title={t('On Home')}>
        {PANELS.map((p) => (
          <Switch key={p.id} label={t(p.label)} on={!hidden.has(p.id)} onChange={(on) => showPanel(p.id, on)} />
        ))}
      </Group>

      <Group title={`${t('Makkah')}, ${t('Madinah')}`}>
        <Seg label={t('Open on')} value={city} options={[['mk', t('Makkah')], ['md', t('Madinah')]] as const} onPick={setCity} />
        <Switch label={t('Scene and cards move with the device')} on={tilt} onChange={(on) => void setTilt(on)} />
        <Switch label={t('Photos of the reciters')} on={photos} onChange={setPhotos} />
      </Group>
      </>)}

      {at === 'reading' && (
      <Group>
        <Seg label={t('Open the page as')} value={reader.view} options={[['page', t('Printed page')], ['verses', t('Large ayahs')], ['translation', t('Translation')]] as const} onPick={(view) => setReader({ view })} />
        <label className="st-row st-line">
          <span className="st-label">{t('Script')}</span>
          <select className="st-select" value={script} onChange={(e) => setScript(e.target.value as typeof script)}>
            {SCRIPTS.map((x) => (
              <option key={x.id} value={x.id}>
                {t(x.label)}
              </option>
            ))}
          </select>
        </label>
        <div className="st-row">
          <span className="st-label">{t('Size of large ayahs')}</span>
          <SizeRange label={t('Size of large ayahs')} sizes={VERSE_SIZES} value={reader.verseSize} onChange={(verseSize) => setReader({ verseSize })} />
        </div>
        <div className="st-row">
          <span className="st-label">{t('Translation and tafsir size')}</span>
          <SizeRange label={t('Translation and tafsir size')} sizes={MEANING_SIZES} value={reader.meaningSize} onChange={(meaningSize) => setReader({ meaningSize })} />
        </div>
        <Switch label={t('Dim all but the line being read')} on={reader.focus} onChange={(focus) => setReader({ focus })} />
      </Group>

      )}

      {at === 'practice' && (<>
      <Group>
        <Seg label={t('Daily goal, pages recited')} value={goal} options={[[0, t('Off')], [1, '1'], [2, '2'], [5, '5']] as const} onPick={setDailyGoal} />
        <Switch
          label={t('Keep recordings of my mistakes')}
          on={voices}
          onChange={(on) => {
            setKeepsVoice(on)
            setVoices(on)
          }}
        />
        <button className="st-row st-line st-go" onClick={() => void dropAllVoice().then(setEmptied)}>
          <span className="st-label">{t('Delete my recordings')}</span>
        </button>
        <p className="st-row st-note" role="status">
          {emptied === null ? t('They stay on this device, so that you can hear a mistake again.') : emptied ? t('Your recordings are deleted.') : t('They could not be deleted. Try again.')}
        </p>
      </Group>

      {(inAndroidApp || canRemind()) && <Reminder />}
      </>)}

      {at === 'sound' && (
      <Group>
        <Switch
          label={t('Button and mistake sounds')}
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

      )}

      {at === 'offline' && (<>
      <Group title={t('Reading offline')}>
        <OfflineReading />
      </Group>

      <Group title={t('Downloads')}>
        <Downloads byId={byId} />
      </Group>

      </>)}

      {!at && (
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
        <details className="st-row st-line st-credits">
          <summary>{t('Recording credits')}</summary>
          <p className="st-note">
            Recordings of the prayers are from the Haramain Platform of the Presidency of Religious Affairs (haramain.prh.gov.sa). Live video is from the Saudi Broadcasting Authority (SBA). Voices are recognised with the CAM++ model of WeSpeaker, trained on VoxCeleb (CC BY 4.0).
          </p>
        </details>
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
      )}
    </div>
  )
}
/** In the Android and iPhone apps only: the phone's own notification, once a day. */
function Reminder() {
  const [at, setAt] = useState(reminderAt)
  const two = (n: number) => String(n).padStart(2, '0')
  const [time, setTime] = useState(at === null ? '20:00' : `${two(Math.floor(at / 60))}:${two(at % 60)}`)
  const minute = () => {
    const [h, m] = time.split(':').map(Number)
    return h * 60 + m
  }
  const [refused, setRefused] = useState(false)
  const put = async (to: number | null) => {
    if (!canRemind()) {
      setAt(to)
      return setReminder(to)
    }
    const allowed = await remindIphone(to)
    setRefused(!allowed)
    setAt(allowed ? to : null)
  }
  return (
    <Group title={t('Daily reminder')}>
      <div className="st-row st-line">
        <span className="st-label">{t('A notification at this time every day')}</span>
        <input className="st-select" type="time" required value={time} onChange={(e) => e.target.value && setTime(e.target.value)} aria-label={t('Time of the reminder')} />
      </div>
      <div className="st-row st-line">
        <button className="sh-link press" onClick={() => void put(minute())} disabled={at === minute()}>
          {at === minute() ? t('Reminder set') : t('Set the reminder')}
        </button>
        {at !== null && (
          <button className="sh-link press" onClick={() => void put(null)}>
            {t('Turn it off')}
          </button>
        )}
      </div>
      {refused && (
        <p className="st-note" role="status">
          {t("Notifications are off for Al Mau'iza. Turn them on in the phone's settings.")}
        </p>
      )}
    </Group>
  )
}
