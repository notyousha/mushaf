import { useState } from 'react'
import { haptic } from '../../native/shell'
import { QfPage } from '../QfPage'
import { PAGES, indoOf, setScript, useScript, type Script } from '../qf'
import { setReader } from '../readerPrefs'

const ALL: { id: Script; name: string; about: string }[] = [
  { id: 'kfgqpc', name: 'Uthmani', about: 'The Madinah mushaf of the King Fahd Complex, as printed in 1441 AH. 604 pages of 15 lines.' },
  { id: 'tajweed', name: 'Tajweed', about: 'The same pages, with the rules of tajweed in colour.' },
  { id: 'indopak', name: 'IndoPak', about: 'The IndoPak script, in the 15-line print many memorise from. 610 pages.' },
  { id: 'indopak16', name: 'IndoPak, 16 lines', about: 'The same script in the 16-line print. 548 pages, and an ayah may run on overleaf.' },
]

/** The mushafs to read from, each shown by its own last page, on the reader's own paper. */
export function Mushafs({ ink, bg, dim }: { ink: string; bg: string; dim: boolean }) {
  const script = useScript()
  return (
    <div className="ms-all" role="radiogroup" aria-label="Choose Mushaf" data-scroll="">
      {ALL.map((m) => (
        <button
          key={m.id}
          role="radio"
          aria-checked={script === m.id}
          className="ms press"
          onClick={() => {
            haptic('selection')
            setScript(m.id)
            // Chosen by its page, so its page is what shows.
            setReader({ view: 'page' })
          }}
        >
          <span className="ms-text">
            {indoOf(m.id) && <i className="ms-try">Experimental</i>}
            <b>{m.name}</b>
            <span>{m.about}</span>
          </span>
          <Sample id={m.id} ink={ink} bg={bg} dim={dim} />
          <svg className="ms-on" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.500 10 17.500 19 7" />
          </svg>
        </button>
      ))}
    </div>
  )
}

function Sample({ id, ink, bg, dim }: { id: Script; ink: string; bg: string; dim: boolean }) {
  const [failed, setFailed] = useState(false)
  const ed = indoOf(id) ?? 'v4'
  return (
    <span className="rd-leaf ms-leaf" style={{ background: bg }} aria-hidden="true">
      {failed ? <small>Needs the internet</small> : <QfPage ed={ed} n={PAGES[ed]} tajweed={id === 'tajweed'} tone={dim ? 'dark' : 'light'} ink={ink} bg={bg} onFail={() => setFailed(true)} />}
    </span>
  )
}
