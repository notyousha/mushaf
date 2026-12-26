import { createRoot } from 'react-dom/client'
import { Sheet } from './Sheet'
import { t } from './words'

/** Asks before something is removed, in the app's own panel: the browser's `confirm()` puts the site's address over it. */
export function ask(question: string): Promise<boolean> {
  const at = document.querySelector('.v2')!.appendChild(document.createElement('div'))
  const root = createRoot(at)
  return new Promise((answer) => {
    let yes = false
    const gone = () => {
      root.unmount()
      at.remove()
      answer(yes)
    }
    root.render(
      <Sheet label={question} done={t('Cancel')} onClose={gone}>
        <h2 className="h-h2">{question}</h2>
        <button
          className="rd-main press"
          onClick={(e) => {
            yes = true
            // The panel leaves as it does by Cancel, and answers once it is down.
            e.currentTarget.closest<HTMLElement>('.sh-scrim')!.click()
          }}
        >
          {t('Remove')}
        </button>
      </Sheet>,
    )
  })
}
