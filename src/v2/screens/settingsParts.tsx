import { ask } from '../ask'
import { Lens, LensOn } from '../Lens'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { Reciter } from '../../catalog/types'
import { listDownloaded, type SavedEntry } from '../../db/audio'
import { isNativeShell } from '../../native/shell'
import { getQuota } from '../../storage/quota'
import { TRANSLATIONS } from '../../mushaf/translations'
import { pauseDownloads, removeDownload, queued, resumeDownloads, stopAll, useDownloads, useQueue } from '../downloads'
import { usePrintKept } from '../keepPrint'
import { useOfflineReading, useOfflineVoice } from '../offline'
import { mb } from '../SaveAll'
import { t } from '../words'

/** A titled group of rows, as iOS's inset grouped lists. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="st-group">
      <h3 className="st-h">{title}</h3>
      <div className="st-list">{children}</div>
    </section>
  )
}
export function Seg<T extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  // In the iPhone app one key slides, as Apple's does: the lens drawn for browsers flashed white there as it landed.
  const app = isNativeShell()
  const at = { '--at': Math.max(0, options.findIndex(([v]) => v === value)), '--of': options.length } as CSSProperties
  return (
    <div className="st-row">
      <span className="st-label">{label}</span>
      <div className={`sh-seg2${app ? ' seg-app' : ''}`} data-glass-host={app ? undefined : ''} role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {app ? <span className="seg-key" aria-hidden="true" style={at} /> : <Lens value={String(value)} />}
        {options.map(([v, text]) => (
          <button key={String(v)} className={`press${value === v ? ' on' : ''}`} aria-pressed={value === v} onClick={() => onPick(v)}>
            {value === v && !app && <LensOn />}
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** What can be read with no internet, and the one thing left to fetch: the other translations. */
export function OfflineReading() {
  const { state, busy, failed, saveTranslations } = useOfflineReading()
  const voice = useOfflineVoice()
  const print = usePrintKept()
  if (!state)
    return (
      <div className="st-row" role="status" aria-label={t('Checking')}>
        <span className="st-skel" />
      </div>
    )
  const all = state.kept.length >= TRANSLATIONS.length
  return (
    <>
      <div className="st-row st-line">
        <span className="st-label">
          {t('The whole Quran, 604 pages')}
          <span className="st-sub">{state.pages ? t('Ready to read offline') : t('Being saved: keep the app open a moment with internet')}</span>
        </span>
        {state.pages && <span className="st-ok" aria-hidden="true">✓</span>}
      </div>
      {print !== null && (
        <div className="st-row st-line">
          <span className="st-label">
            {t('The King Fahd pages')}
            <span className="st-sub" role="status">
              {print >= 604 ? t('Ready without internet. Open the app online once a week to keep them.') : t('{n} of {of} on this device', { n: print, of: 604 })}
            </span>
          </span>
          {print >= 604 && <span className="st-ok" aria-hidden="true">✓</span>}
        </div>
      )}
      <div className="st-row st-line">
        <span className="st-label">
          {t('Translations and tafsir')}
          <span className="st-sub" role="status">
            {failed ? t('Could not save them. Check the internet and try again.') : t('{n} of {of} on this device', { n: state.kept.length, of: TRANSLATIONS.length })}
          </span>
        </span>
        {all ? (
          <span className="st-ok" aria-hidden="true">✓</span>
        ) : (
          <button className="st-remove st-do press" disabled={busy} onClick={() => void saveTranslations()}>
            {busy ? t('Saving') : t('Save all')}
          </button>
        )}
      </div>
      <div className="st-row st-line st-voice">
        <span className="st-label">
          {t('Voice following, for Recite and Memorise')}
          <span className="st-sub" role="status">
            {voice.got !== null
              ? t('Downloading voice following: {n}%', { n: Math.round(voice.got * 100) })
              : voice.failed
                ? t('Could not save them. Check the internet and try again.')
                : voice.ready
                  ? t('Ready without internet')
                  : voice.ready === null
                    ? t('Checking')
                    : t('Not on this device yet: a 48 MB download, once')}
          </span>
        </span>
        {voice.ready ? (
          <span className="st-ok" aria-hidden="true">✓</span>
        ) : (
          <button className="st-remove st-do press" disabled={voice.ready === null} onClick={voice.got !== null ? voice.stop : voice.save}>
            {voice.got !== null ? t('Stop') : t('Save')}
          </button>
        )}
      </div>
      <div className="st-row">
        <span className="st-note">{t('The printed pages need the internet. Without it, the same page opens as Large ayahs.')}</span>
      </div>
    </>
  )
}

/** What is still coming down, one row a recording. */
function Waiting({ byId }: { byId: Map<string, Reciter> }) {
  const q = useQueue()
  if (!q.left.length) return null
  const by = new Map<string, number>()
  for (const k of q.left) {
    const id = k.slice(0, k.lastIndexOf(':'))
    by.set(id, (by.get(id) ?? 0) + 1)
  }
  return (
    <>
      <div className="st-row st-line">
        <span className="st-label">
          {q.paused ? t('Download paused') : t('Downloading')}
          <span className="st-sub">{t('{size} to go', { size: mb(q.bytes) })}</span>
        </span>
        <button className="st-remove st-do press" onClick={q.paused ? resumeDownloads : pauseDownloads}>
          {q.paused ? t('Carry on') : t('Pause')}
        </button>
      </div>
      {[...by].map(([id, n]) => (
        <div key={id} className="st-row st-line">
          <span className="st-label">
            {byId.get(id)?.nameEn ?? id}
            <span className="st-sub">{t('{n} surahs waiting', { n })}</span>
          </span>
          <button className="st-remove st-do press" onClick={() => stopAll(id)}>
            {t('Stop')}
          </button>
        </div>
      ))}
    </>
  )
}

/** Saved recitations on this device: a storage meter, then each reciter with what he takes and a way to remove it. */
export function Downloads({ byId }: { byId: Map<string, Reciter> }) {
  const gen = useDownloads()
  const [list, setList] = useState<SavedEntry[] | null>(null)
  /** Downloads that stopped part way: their space counts too. */
  const [half, setHalf] = useState<SavedEntry[]>([])
  const [free, setFree] = useState(0)
  const [err, setErr] = useState('')
  const [again, setAgain] = useState(0)
  useEffect(() => {
    let on = true
    setErr('')
    Promise.all([listDownloaded(), getQuota()]).then(
      ([l, q]) => {
        if (!on) return
        setList(l.filter((x) => !x.partial))
        setHalf(l.filter((x) => x.partial && !queued(x.reciterId, x.surah)))
        setFree(q.free)
      },
      () => on && setErr("Could not read this device's storage."),
    )
    return () => {
      on = false
    }
  }, [gen, again])
  if (err)
    return (
      <div className="st-row">
        <span className="st-note" role="alert">
          {err}{' '}
          <button className="fd-clear press" onClick={() => setAgain((n) => n + 1)}>
            Try again
          </button>
        </span>
      </div>
    )
  if (!list)
    return (
      <div className="st-row" role="status" aria-label="Checking downloads">
        <span className="st-skel" />
        <span className="st-skel short" />
      </div>
    )
  const by = new Map<string, SavedEntry[]>()
  for (const e of list) by.set(e.reciterId, [...(by.get(e.reciterId) ?? []), e])
  const used = list.reduce((n, e) => n + e.bytes, 0)
  return (
    <>
      <div className="st-row">
        <span className="st-label">
          {list.length ? `${mb(used)} in ${list.length} ${list.length === 1 ? 'surah' : 'surahs'}` : 'Nothing saved yet'}
          {free > 0 && <span className="st-sub">{mb(free)} free</span>}
        </span>
        <span className="st-meter" role="meter" aria-label="Space used by saved recitations" aria-valuenow={used} aria-valuemin={0} aria-valuemax={used + free}>
          <i style={{ width: `${used + free ? Math.max(used ? 1.5 : 0, (used / (used + free)) * 100) : 0}%` }} />
        </span>
        {!list.length && <span className="st-note">{t('Open a reciter or a Ramadan and tap Download to keep it for listening with no internet.')}</span>}
      </div>
      <Waiting byId={byId} />
      {[...by].map(([id, es]) => (
        <div key={id} className="st-row st-line">
          <span className="st-label">
            {byId.get(id)?.nameEn ?? id}
            <span className="st-sub">
              {es.length} {es.length === 1 ? 'surah' : 'surahs'} · {mb(es.reduce((n, e) => n + e.bytes, 0))}
            </span>
          </span>
          <button
            className="st-remove press"
            onClick={async () => {
              if (await ask(`Remove ${es.length} saved ${es.length === 1 ? 'surah' : 'surahs'} by ${byId.get(id)?.nameEn ?? id}?`)) void Promise.all(es.map((e) => removeDownload(id, e.surah)))
            }}
          >
            Remove
          </button>
        </div>
      ))}
      {half.length > 0 && (
        <div className="st-row st-line">
          <span className="st-label">
            Unfinished downloads
            <span className="st-sub">
              {half.length} {half.length === 1 ? 'surah' : 'surahs'} · {mb(half.reduce((n, e) => n + e.bytes, 0))}
            </span>
          </span>
          <button className="st-remove press" onClick={() => void Promise.all(half.map((e) => removeDownload(e.reciterId, e.surah)))}>
            Remove
          </button>
        </div>
      )}
    </>
  )
}
