import { pagesOfJuz } from '../../mushaf/divisions'
import { pageMemory, strengthOf } from '../practice'
import { Sheet } from '../Sheet'

/**
 * Every page of the Mushaf as a square, juz by juz: gold where it was last recited without a slip,
 * fading over about three weeks; faint where it was recited with slips. Tap one to recite it in Hifz.
 */
export function MemoryMap({ onClose }: { onClose: () => void }) {
  const mem = pageMemory()
  const now = Date.now()
  const held = Object.values(mem).filter((m) => m.clean).length
  return (
    <Sheet label="Memorisation map" onClose={onClose}>
      <h2 className="h-h2">Memorisation map</h2>
      <p className="h-sub">
        {held} of 604 pages recited without a slip. Gold fades as a page goes unrecited; tap one to recite it.
      </p>
      <div className="mm-grid">
        {Array.from({ length: 30 }, (_, j) => {
          const [from, to] = pagesOfJuz(j + 1)
          return (
            <div key={j} className="mm-row" role="group" aria-label={`Juz ${j + 1}`}>
              <span className="mm-juz">{j + 1}</span>
              <span className="mm-cells">
                {Array.from({ length: to - from + 1 }, (_, i) => {
                  const p = from + i
                  const m = mem[p]
                  const s = strengthOf(m, now)
                  return (
                    <a
                      key={p}
                      href={`#/2/hifz/${p}`}
                      onClick={onClose}
                      className={`mm-cell${m && !m.clean ? ' slip' : ''}`}
                      style={m?.clean ? { opacity: 0.25 + 0.75 * s } : undefined}
                      data-on={m?.clean ? '' : undefined}
                      aria-label={`Page ${p}${m ? (m.clean ? ', held' : ', recited with slips') : ''}`}
                    />
                  )
                })}
              </span>
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}
