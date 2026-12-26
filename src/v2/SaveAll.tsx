import { useRef, useState } from 'react'
import type { Reciter } from '../catalog/types'
import { ask } from './ask'
import { cancelDownload, pauseDownloads, removeDownload, resumeDownloads, saveAll, startDownload, stopAll, useQueue, useSaved } from './downloads'
import { t } from './words'

export const mb = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`)
/** Juz 'Amma, the part most people keep: surahs 78 to 114. */
const amma = (n: number) => n >= 78

export const ArrowDown = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14" />
  </svg>
)
const Tick = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5.5 12.5 4.3 4.3L18.5 8" />
  </svg>
)

/** A whole recording for listening with no internet: a mushaf, or a Ramadan's Taraweeh. */
export function SaveAll({ reciter }: { reciter: Reciter }) {
  const saved = useSaved(reciter.id)
  const q = useQueue(reciter.id)
  const [short, setShort] = useState<{ need: number; free: number } | null>(null)
  // The most there was to fetch: the bar measures this download, whether a whole mushaf or Juz 'Amma.
  const most = useRef(0)
  const all = reciter.surahs.filter((s) => s.url)
  if (!saved || !all.length) return <section className="sv" aria-hidden="true" />
  const missing = all.filter((s) => !saved.has(s.surah))
  const size = (l: typeof all) => l.reduce((n, s) => n + (s.bytes || 0), 0)
  const save = (only?: (n: number) => boolean) =>
    void saveAll(reciter, only).then((r) => setShort(r.ok ? null : r))

  if (!q.left.length) most.current = 0
  if (q.left.length) {
    most.current = Math.max(most.current, q.bytes)
    const got = most.current ? 1 - q.bytes / most.current : 0
    return (
      <section className="sv" aria-label={t('Offline listening')}>
        <div className="sv-head" role="status">
          <b>{q.paused ? t('Download paused') : navigator.onLine ? t('Downloading') : t('Waiting for the internet')}</b>
          <span>
            {t('{n} of {of} surahs', { n: saved.size, of: all.length })} · {t('{size} to go', { size: mb(q.bytes) })}
          </span>
        </div>
        <span className="sv-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(got * 100)} aria-label={t('Downloading')}>
          <i style={{ transform: `scaleX(${got})` }} />
        </span>
        <div className="sv-acts">
          <button className="sv-btn press" onClick={q.paused ? resumeDownloads : pauseDownloads}>
            {q.paused ? t('Carry on') : t('Pause')}
          </button>
          <button className="sv-quiet press" onClick={() => stopAll(reciter.id)}>
            {t('Stop')}
          </button>
        </div>
        <p className="sv-note">{t('Keep the app open while it downloads. If you close it, it carries on from here next time.')}</p>
      </section>
    )
  }
  if (!missing.length)
    return (
      <section className="sv sv-done" aria-label={t('Offline listening')}>
        <Tick />
        <div className="sv-head" role="status">
          <b>{t('Saved on this device')}</b>
          <span>
            {t('{n} surahs', { n: all.length })} · {mb([...saved.values()].reduce((n, x) => n + x.bytes, 0))}
          </span>
        </div>
        <button
          className="sv-quiet press"
          onClick={async () => {
            if (await ask(t('Remove all {n} surahs from this device?', { n: all.length }))) void Promise.all([...saved.keys()].map((n) => removeDownload(reciter.id, n)))
          }}
        >
          {t('Remove')}
        </button>
      </section>
    )
  const short30 = missing.filter((s) => amma(s.surah))
  return (
    <section className="sv" aria-label={t('Offline listening')}>
      <div className="sv-acts">
        <button className="sv-btn press" onClick={() => save()}>
          <ArrowDown />
          <span>
            {saved.size ? t('Download the other {n}', { n: missing.length }) : t('Download all {n} surahs', { n: all.length })}
            <small>{mb(size(missing))}</small>
          </span>
        </button>
        {short30.length > 0 && short30.length < missing.length && (
          <button className="sv-btn two press" onClick={() => save(amma)}>
            <span>
              {t('Juz ‘Amma')}
              <small>{mb(size(short30))}</small>
            </span>
          </button>
        )}
      </div>
      {short && (
        <p className="sv-note bad" role="alert">
          {t('This needs {need} and the device has {free} free for the app. Save fewer surahs, or make room first.', { need: mb(short.need), free: mb(short.free) })}
        </p>
      )}
      {q.full && !short && (
        <p className="sv-note bad" role="alert">
          {t('The device ran out of space. What was saved is kept.')}
        </p>
      )}
      {q.failed.length > 0 && !q.full && (
        <p className="sv-note bad" role="alert">
          {t('{n} could not be saved. Tap download to try them again.', { n: q.failed.length })}
        </p>
      )}
    </section>
  )
}

/** One surah's own button, at the end of its row. */
export function SaveOne({ reciter, surah, name, saved }: { reciter: Reciter; surah: number; name: string; saved: boolean }) {
  const q = useQueue()
  const key = `${reciter.id}:${surah}`
  const s = reciter.surahs.find((x) => x.surah === surah)
  if (!s?.url) return null
  const going = q.left.includes(key)
  const p = q.progress[key] ?? 0
  return (
    <button
      className={`sv-one press${saved ? ' on' : ''}`}
      aria-label={going ? t('Stop downloading {name}', { name }) : saved ? t('Remove {name} from this device', { name }) : t('Download {name}', { name })}
      onClick={async () => {
        if (going) cancelDownload(reciter.id, surah)
        else if (!saved) startDownload(reciter.id, surah, s.url!, s.bytes)
        else if (await ask(t('Remove {name} from this device?', { name }))) void removeDownload(reciter.id, surah)
      }}
    >
      {going ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <circle cx="12" cy="12" r="9" opacity="0.22" />
          <circle cx="12" cy="12" r="9" pathLength={100} strokeDasharray={`${p * 100} 100`} strokeLinecap="round" transform="rotate(-90 12 12)" />
          <rect x="9" y="9" width="6" height="6" rx="1.2" fill="currentColor" stroke="none" />
        </svg>
      ) : saved ? (
        <Tick />
      ) : (
        <ArrowDown />
      )}
    </button>
  )
}
