import { useEffect, useState } from 'react'
import { STRICT_MB, deleteStrict, setStrict, strictStored, useStrict } from './strictMode'
import { Switch } from './Switch'
import { t } from './words'

/**
 * The notice the model's licence asks for (public/recite/strict/LICENSE.txt, 2.1), in its makers' own words: before the
 * first use, and always to be found again. Arabic always, and English too where the menus are in English.
 */
export function StrictNotice() {
  const ar = document.documentElement.dataset.v2Lang === 'ar'
  return (
    <div className="sm-notice" translate="no">
      {!ar && (
        <p dir="ltr" lang="en">
          This Quranic Teacher is an artificial-intelligence model that may make mistakes. It is intended for assistance only and must not be relied upon. It is not a replacement for a proficient, authorized teacher, because the Quran is only received through oral transmission (mushafahah).
        </p>
      )}
      <p dir="rtl" lang="ar">
        هذا المعلّم القرآني نموذج ذكاء اصطناعي قد يخطئ؛ فهو للإعانة فقط ولا يُعتمد عليه، وليس بديلاً عن معلّمٍ مُتقِنٍ مُجاز؛ لأنّ القرآن لا يُؤخذ إلا بالمشافهة.
      </p>
      <p>
        Quran Muaalem, © 2025 obadx.{' '}
        <a href={`${import.meta.env.BASE_URL}recite/strict/LICENSE.txt`} target="_blank" rel="noreferrer">
          {t('Licence')}
        </a>
      </p>
    </div>
  )
}

/** Strict mode's switch, with what it is, what it costs and its notice. Nothing is downloaded before the second press. */
export function StrictRow() {
  const s = useStrict()
  const [asking, setAsking] = useState(false)
  const [stored, setStored] = useState(false)
  useEffect(() => {
    let live = true
    void strictStored().then((x) => live && setStored(x))
    return () => {
      live = false
    }
  }, [s.phase, s.on])
  const turn = () => (s.on ? setStrict(false) : stored ? setStrict(true) : setAsking((x) => !x))
  return (
    <div className="sm">
      <div className="rc-row">
        <span>
          <span id="sm-label">{t('Strict mode')}</span>
          <small>{t('Listens for single letters too, and marks what it doubts in orange as a possible mistake. It can be wrong, and misses many.')}</small>
        </span>
        <Switch on={s.on} set={turn} aria-labelledby="sm-label" />
      </div>
      {asking && !s.on && (
        <div className="sm-more">
          <StrictNotice />
          <p>{t('It needs a {n} MB download, once. Your voice stays on this device.', { n: STRICT_MB })}</p>
          <button
            className="sm-go press"
            onClick={() => {
              setAsking(false)
              setStrict(true)
            }}
          >
            {t('Download and turn on')}
          </button>
        </div>
      )}
      {s.on && s.phase === 'loading' && (
        <div className="sm-more" role="status">
          <progress value={s.progress} max={1} aria-label={t('Strict mode')} />
          <p>{s.progress < 1 ? t('Getting ready, {n}%', { n: Math.round(s.progress * 100) }) : t('Starting…')}</p>
        </div>
      )}
      {s.on && s.phase === 'error' && (
        <div className="sm-more" role="alert">
          <p>{t(s.error)}</p>
          <button className="sm-go press" onClick={() => setStrict(true)}>
            {t('Try again')}
          </button>
        </div>
      )}
      {(s.on || stored) && (
        <details className="sm-more">
          <summary>{t('About Strict mode')}</summary>
          <StrictNotice />
          {stored && (
            <button className="sm-go press" onClick={() => void deleteStrict().then(() => setStored(false))}>
              {t('Turn off and delete the download')}
            </button>
          )}
        </details>
      )}
    </div>
  )
}
