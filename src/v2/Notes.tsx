import { useEffect, useState } from 'react'
import { isNativeShell, nativeSheet } from '../native/shell'
import { BUILD } from '../pwa'
import { lsKey, lsPut } from '../storage/ns'
import { Sheet } from './Sheet'
import { t } from './words'

const SEEN = lsKey('v2-hifz-beta-seen')

/** Once, the first time Hifz is opened: it is still being tested. */
export function HifzBeta() {
  const [open, setOpen] = useState(() => !localStorage.getItem(SEEN))
  const done = () => {
    lsPut(SEEN, '1')
    setOpen(false)
  }
  const title = isNativeShell() ? t('Memorise can make mistakes') : t('Memorise is in beta')
  const lines = [
    t('The words are hidden and the app listens as you recite from memory, on this device.'),
    t('It can miss a mistake, or mark a word you read well. Keep reciting to a teacher too.'),
  ]
  const [native, setNative] = useState(false)
  useEffect(() => {
    if (!open) return
    setNative(nativeSheet({ title, lines, button: t('I understand') }))
    addEventListener('native-sheet', done)
    return () => removeEventListener('native-sheet', done)
  }, [open])
  if (!open || native) return null
  return (
    <Sheet label={title} onClose={done} done={t('I understand')}>
      <h2 className="h-h2">{title}</h2>
      {lines.map((x) => (
        <p key={x} className="h-sub">
          {x}
        </p>
      ))}
    </Sheet>
  )
}

/** The address on the privacy page. */
const MAIL = 'yousha.ahmed55@gmail.com'
const about = () =>
  [
    `App: 2.0 (${BUILD})`,
    `Screen: ${innerWidth} x ${innerHeight}, ${document.documentElement.dataset.v2Theme ?? ''}, ${document.documentElement.dataset.v2Lang ?? ''}`,
    `Device: ${navigator.userAgent}`,
    `Online: ${navigator.onLine ? 'yes' : 'no'}`,
  ].join('\n')

/** A problem told to the maker, from the reader's own mail app: nothing leaves the phone until they press send there. */
export function ReportProblem({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const all = `${text.trim()}\n\n---\n${about()}`
  return (
    <Sheet label={t('Report a problem')} onClose={onClose}>
      <h2 className="h-h2">{t('Report a problem')}</h2>
      <p className="h-sub">{t('Say what went wrong, and on which page or recording.')}</p>
      <textarea className="st-report" rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-label={t('What went wrong')} />
      <details className="st-credits">
        <summary>{t('What is sent with it')}</summary>
        <pre className="st-about" dir="ltr" translate="no">
          {about()}
        </pre>
      </details>
      <div className="st-send">
        <a className="hs-go press" href={`mailto:${MAIL}?subject=${encodeURIComponent("Al Mau'iza: a problem")}&body=${encodeURIComponent(all)}`} aria-disabled={!text.trim()} onClick={(e) => !text.trim() && e.preventDefault()}>
          {t('Send by email')}
        </a>
        <button className="sh-link press" disabled={!text.trim()} onClick={() => void navigator.clipboard?.writeText(`${MAIL}\n\n${all}`).then(() => setCopied(true), () => {})}>
          {copied ? t('Copied') : t('Copy instead')}
        </button>
      </div>
    </Sheet>
  )
}
